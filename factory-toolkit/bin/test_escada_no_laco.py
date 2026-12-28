"""F89 parte 8, escada-no-laco: o laço sobe o esforço uma tentativa de cada vez, no mesmo modelo, até max.

R-21 e A-21, com a ordem do dono de 24/12 às 20h35 (WORKER em Haiku 5.5 começa em high, sobe a xhigh e max). Só o executor
claude sobe; codex e os outros ficam como estão. A parada por repetição (circuit_breaker_no_progress), o orçamento de
tentativas e o contrato não mudam.

Hermético: loop-kernel.sh e claude.sh deste checkout, com uma CLI de mentira, em repositório descartável; CVG_NASCIMENTOS,
TMPDIR, FABRICA_DESEMPENHO_DIR e FABRICA_VAGAS_DIR próprios; nenhum modelo é chamado; nada fala com o GitHub.
"""
import json, os, re, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ambiente_de_teste import com_supervisor  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
KERNEL = RAIZ / ".agents/skills/task-loop/scripts/loop-kernel.sh"
TS = RAIZ / "ferramentas/task-spec/3.8.0"

# A CLI de mentira serve ao claude e ao codex. Conta a tentativa, guarda o brief e o modelo e o esforço pedidos, e roda o
# passo dela (STUB_ROTEIRO, uma linha de python por tentativa). O que ela imprime vai para o log da tentativa.
CLI = '''#!/usr/bin/env python3
import json, os, sys
from pathlib import Path
out = Path(os.environ["STUB_OUT"]); a = sys.argv[1:]
n = int((out / "n").read_text()) + 1 if (out / "n").exists() else 1
(out / "n").write_text(str(n))
(Path(f"mudanca-{n}.txt")).write_text(f"{n}\\n")  # o WORKER de mentira muda um arquivo novo por tentativa
def depois(flag):
    return a[a.index(flag) + 1] if flag in a else ""
esforco = depois("--effort") or next((x.split("=", 1)[1] for x in a if x.startswith("model_reasoning_effort=")), "")
(out / f"brief-{n}.md").write_text(a[a.index("-p") + 1] if "-p" in a else a[-1])
with (out / "chamadas.txt").open("a") as f:
    f.write(f"{n} {depois('--model') or '-'} {esforco or '-'}\\n")
roteiro = json.loads(os.environ.get("STUB_ROTEIRO", "[]"))
exec(roteiro[n - 1] if n <= len(roteiro) else "")
print('{"session_id":"x","result":"ok","type":"result","usage":{"input_tokens":1,"output_tokens":1}}')
'''
# o taskspec de verdade, por um envoltório que só troca o caminho dele
ENVOLTO = '#!/usr/bin/env bash\nexec %s "$@"\n' % (TS / "bin/taskspec")

ERRO = "Path('ola.txt').write_text('erro\\n'); print('nota-um: escrevi erro')"
OUTRA = "Path('ola.txt').write_text('outra\\n'); print('nota-dois: escrevi outra')"
ACERTA = "Path('ola.txt').write_text('ola\\n'); print('nota-tres: escrevi ola')"
NADA = "print('nota: nada mudou')"

SPEC = '''
# Prova

## Goal

Criar ola.txt com a linha ola. O laço sobe o esforço a cada falha de código e para quando a mesma falha se repete.

## Behavior

- **B-1** — GIVEN o eval fica vermelho WHEN o laço começa a tentativa seguinte THEN ela sai um nível acima, no mesmo modelo
- **B-2** — GIVEN a tentativa anterior escreveu uma nota WHEN a seguinte começa THEN o brief traz essa nota
- **B-3** — GIVEN a tentativa 1 criou marca.txt WHEN a tentativa 2 começa THEN marca.txt ainda existe, na mesma pasta
- **B-4** — GIVEN a mesma falha se repete WHEN o circuit breaker dispara THEN o laço para em STALLED

## Success Criteria

```bash
# eval-1: a linha ola está no arquivo
eval_1() {
  grep -qsx ola ola.txt
}

# eval-2: nenhuma linha diz erro
eval_2() {
  ! grep -qs erro ola.txt
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: ola.txt tem a linha ola
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 2
  - id: eval_2
    description: nenhuma linha de ola.txt diz erro
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-4]
    terminal: true
    expected_duration_sec: 2
retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash]
  timeout_minutes: 10
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Rollback Plan

(none — this task is append-only or additive with no destructive changes)

## Observability Hooks

(none — no runtime observability required)

## Anti-Patterns

- **Não mexer fora** — fora do contrato. Pare.

## Do-Not-Touch

- (none)

## Open Questions

(none — this task is fully specified)
'''


def sh(cwd, *cmd, env=None):
    r = subprocess.run(cmd, cwd=cwd, text=True, capture_output=True, env=env, timeout=120)
    assert r.returncode == 0, f"{cmd}: {r.stdout}{r.stderr}"
    return r.stdout.strip()


class Base(unittest.TestCase):
    """Um projeto com spec assinada e ligada, montado uma vez e copiado para cada teste."""

    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()  # só o que o teste cria: some inteiro no fim
        cls.addClassCleanup(cls.tmp.cleanup)
        cls.base = Path(cls.tmp.name, "base")
        cls.base.mkdir()
        env = {k: v for k, v in os.environ.items() if not k.startswith(("CVG_", "TASKSPEC_", "FABRICA_"))}
        env |= {"CVG_HOME": str(RAIZ / ".agents"), "CVG_PROJECT_ROOT": str(cls.base), "TMPDIR": cls.tmp.name,
                "PATH": f"{TS / 'bin'}:{env['PATH']}", "CVG_TASKSPEC_BIN": str(TS / "bin/taskspec"),
                "FABRICA_DESEMPENHO_DIR": str(Path(cls.tmp.name, "desempenho")), "FABRICA_VAGAS_DIR": str(Path(cls.tmp.name, "vagas")),
                "FABRICA_AGORA_DIR": str(Path(cls.tmp.name, "agora")),
                "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
        cls.env = com_supervisor(env, Path(cls.tmp.name, "nascimentos.jsonl"))
        cls.registro = Path(cls.tmp.name, "nascimentos.jsonl")
        for cmd in (("git", "init", "-q", "-b", "main"), ("cvg", "init"), ("taskspec", "setup", "signing"), ("cvg", "tasks", "new", "ola", "XS")):
            sh(cls.base, *cmd, env=cls.env)
        arq = next(cls.base.glob("cvg/tasks/T-*-ola.md"))
        cls.spec = str(arq.relative_to(cls.base))
        fm = re.sub(r"  #.*", "", arq.read_text().split("\n---\n", 1)[0])
        fm = fm.replace('title: "{{TODO: one-line title in imperative voice}}"', 'title: "Prova"\ntitulo: "Prova"')
        fm = fm.replace("  - {{TODO: path/to/file}}", "  - ola.txt").replace("creates_paths: []", "creates_paths:\n  - ola.txt")
        fm = fm.replace("profile: standard", "profile: lite").replace("{{TODO_PRIORITY}}", "P2").replace("{{TODO_SEVERITY}}", "feature").replace("{{TODO_DUE_DATE}}", "(none)")
        arq.write_text(fm + "\n---\n" + SPEC)
        cls.commita(cls.base, "spec", cls.env)
        sh(cls.base, "cvg", "tasks", "gate", "--stamp", cls.spec, env=cls.env)
        cls.commita(cls.base, "assina", cls.env)
        sh(cls.base, "cvg", "bind", "--task", cls.spec, env=cls.env)
        cls.commita(cls.base, "contrato", cls.env)

    @staticmethod
    def commita(cwd, msg, env):
        sh(cwd, "git", "add", "-A", env=env)
        sh(cwd, "git", "commit", "-qm", msg, env=env)

    def setUp(self):
        self.novo()

    def novo(self):
        """Cópia nova do projeto, com contador, registro, saída e TMPDIR próprios."""
        d = Path(tempfile.mkdtemp(dir=self.tmp.name))
        self.d, self.out, tmp = d / "repo", d / "out", d / "tmp"
        shutil.copytree(self.base, self.d, symlinks=True)
        self.out.mkdir()
        tmp.mkdir()
        for nome, texto in (("claude", CLI), ("taskspec", ENVOLTO)):
            (self.out / nome).write_text(texto)
            (self.out / nome).chmod(0o755)
        shutil.copy(self.registro, self.out / "nascimentos.jsonl")
        self.amb = {**self.env, "CVG_PROJECT_ROOT": str(self.d), "TMPDIR": str(tmp), "STUB_OUT": str(self.out),
                    "CVG_CLAUDE_CMD": str(self.out / "claude"), "CVG_CODEX_CMD": str(self.out / "claude"),
                    "CVG_TASKSPEC_BIN": str(self.out / "taskspec"), "CVG_NASCIMENTOS": str(self.out / "nascimentos.jsonl"),
                    "FABRICA_DESEMPENHO_DIR": str(d / "desempenho"), "FABRICA_VAGAS_DIR": str(d / "vagas"),
                    "FABRICA_AGORA_DIR": str(d / "agora")}

    def laco(self, *extra, roteiro=(), motor="claude", isolamento="worktree"):
        """O cvg loop de verdade: devolve a saída. O roteiro vale para as tentativas deste laço, na ordem delas.
        O --resume só retoma na mesma pasta: no worktree, a da primeira chamada fica guardada e a nova começa do zero."""
        cmd = ["bash", str(KERNEL), "--issue", self.spec, "--agent", motor, "--isolation", isolamento, *extra]
        env = {**self.amb, "STUB_ROTEIRO": json.dumps(list(roteiro))}
        r = subprocess.run(cmd, cwd=self.d, env=env, text=True, capture_output=True, timeout=150)
        return r.stdout + r.stderr

    def tentativas(self):
        """(modelo, esforço) de cada chamada à CLI, na ordem em que ela foi chamada."""
        p = self.out / "chamadas.txt"
        if not p.exists():
            return []
        return [tuple(l.split()[1:3]) for l in p.read_text().splitlines()]

    def brief(self, n):
        return (self.out / f"brief-{n}.md").read_text()

    def registrado(self):
        """(ciclo, esforço) de cada tentativa do claude no registro de nascimentos."""
        linhas = [json.loads(l) for l in (self.out / "nascimentos.jsonl").read_text().splitlines() if l.strip()]
        return [(l.get("ciclo"), l.get("esforco")) for l in linhas if l.get("papel") == "executor" and l.get("motor") == "claude"]

    def assertTentativas(self, esperado, saida):
        obtido = self.tentativas()
        self.assertEqual(obtido, esperado, f"(modelo, esforço) por tentativa: {obtido} em vez de {esperado}\n{saida[-1200:]}")


class Escada(Base):
    """B-1 a B-4: a tentativa i sai com o esforço pedido, subido i − 1 níveis na ordem low, medium, high, xhigh, max, parando
    em max. O laço segue como é: mesma pasta, brief com a nota da anterior, parada por repetição igual."""

    def test_b1_falha_de_codigo_sobe_um_nivel_no_mesmo_modelo_e_o_registro_diz_cada_um(self):
        saida = self.laco("--model", "haiku", "--effort", "high", "--max-iterations", "3", roteiro=[ERRO, OUTRA, ACERTA])
        self.assertIn("GREEN at iteration 3", saida)
        self.assertTentativas([("haiku", "high"), ("haiku", "xhigh"), ("haiku", "max")], saida)
        self.assertEqual(self.registrado(), [(1, "high"), (2, "xhigh"), (3, "max")], saida)

    def test_b2_a_tentativa_seguinte_ve_a_nota_e_o_arquivo_da_anterior(self):
        roteiro = [
            "Path('ola.txt').write_text('erro\\n'); Path('marca.txt').write_text('primeira'); print('nota-um: escrevi erro e marca')",
            "print('nota-dois: marca ' + ('existe' if Path('marca.txt').exists() else 'sumiu')); Path('ola.txt').write_text('outra\\n')",
            ACERTA,
        ]
        saida = self.laco("--model", "haiku", "--effort", "high", "--max-iterations", "3", roteiro=roteiro)
        self.assertIn("GREEN at iteration 3", saida)
        self.assertIn("nota-um: escrevi erro e marca", self.brief(2), saida)
        self.assertIn("nota-dois: marca existe", self.brief(3), saida)

    def test_b3_mesma_falha_repetida_para_em_stalled_e_sobe_ate_max(self):
        saida = self.laco("--model", "haiku", "--effort", "high", "--max-iterations", "5", roteiro=[NADA] * 5)
        self.assertIn("STALLED", saida)
        self.assertTentativas([("haiku", "high"), ("haiku", "xhigh"), ("haiku", "max"), ("haiku", "max")], saida)

    def test_b1_max_pedido_fica_em_max(self):
        saida = self.laco("--model", "haiku", "--effort", "max", "--max-iterations", "3", roteiro=[ERRO, OUTRA, ACERTA])
        self.assertIn("GREEN at iteration 3", saida)
        self.assertTentativas([("haiku", "max")] * 3, saida)

    def test_b4_resume_conta_a_partir_das_tentativas_ja_feitas(self):
        self.laco("--model", "haiku", "--effort", "high", "--max-iterations", "1", roteiro=[ERRO, ACERTA], isolamento="in-place")
        saida = self.laco("--model", "haiku", "--effort", "high", "--max-iterations", "3", "--resume", roteiro=[ERRO, ACERTA], isolamento="in-place")
        self.assertIn("GREEN at iteration 2", saida)
        self.assertTentativas([("haiku", "high"), ("haiku", "xhigh")], saida)

    def test_b5_sem_effort_a_escada_parte_da_faixa(self):
        # sem --effort, o pedido é o da faixa do contrato (XS: NORMAL, medium) e a escada sobe dele, como hoje o modelo da faixa
        saida = self.laco("--model", "haiku", "--max-iterations", "3", roteiro=[ERRO, OUTRA, ACERTA])
        self.assertTentativas([("haiku", "medium"), ("haiku", "high"), ("haiku", "xhigh")], saida)

    def test_b5_esforco_desconhecido_recusa_antes_da_primeira_tentativa(self):
        saida = self.laco("--model", "haiku", "--effort", "ultra", roteiro=[ACERTA])
        self.assertIn("TASK_LOOP=USAGE_ERROR", saida)
        self.assertEqual(self.tentativas(), [], saida)

    def test_b6_codex_nao_sobe_o_esforco(self):
        saida = self.laco("--model", "haiku", "--effort", "high", "--max-iterations", "3", roteiro=[ERRO, OUTRA, ACERTA], motor="codex")
        self.assertIn("GREEN at iteration 3", saida)
        self.assertTentativas([("gpt-5.4-mini", "high")] * 3, saida)


if __name__ == "__main__":
    unittest.main(verbosity=2)
