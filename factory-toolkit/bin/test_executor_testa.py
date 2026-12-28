"""F24 executor-roda-o-teste: o executor roda o eval_1 da própria folha, e só ele; o brief seguinte traz o que falhou.

Hermético: loop-kernel.sh e engines/claude.sh deste checkout, com uma CLI de mentira (CVG_CLAUDE_CMD) num repositório
temporário com spec assinada e ligada; nenhum modelo é chamado.
"""
import json, os, re, shutil, signal, subprocess, sys, tempfile, time, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ambiente_de_teste import com_supervisor  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
LACO = RAIZ / ".agents/skills/task-loop/scripts"
KERNEL, AJUDA = LACO / "loop-kernel.sh", LACO / "teste-do-executor.sh"
CUSTO = RAIZ / ".agents/skills/task-to-runtime-contract/scripts/cost-profile.py"
FRASE = "rode exatamente este comando"

# a CLI de mentira: anota os argumentos, roda o comando liberado antes e depois da ação do caso e responde como a de verdade
CLI = '''#!/usr/bin/env python3
import json, os, re, subprocess, sys, time
from pathlib import Path
out = Path(os.environ["STUB_OUT"]); a = sys.argv[1:]; n = len(list(out.glob("args-*.json"))) + 1
(out / f"args-{n}.json").write_text(json.dumps(a)); (out / f"brief-{n}.md").write_text(a[a.index("-p") + 1] if "-p" in a else a[-1])
liberados = []
for i, x in enumerate(a):
    if x == "--allowedTools":
        for y in a[i + 1:]:
            if y.startswith("--"): break
            liberados.append(y)
cmd = next((m.group(1) for y in liberados if (m := re.fullmatch(r"Bash\\((.*)\\)", y))), None)
conta = lambda e: len((out / e).read_text().split()) if (out / e).exists() else 0
def roda(quando):
    if not cmd: return
    antes = [conta("eval_1"), conta("eval_2")]
    r = subprocess.run(cmd, shell=True, text=True, capture_output=True)
    (out / f"rodada-{n}-{quando}.json").write_text(json.dumps({"rc": r.returncode, "saida": r.stdout + r.stderr, "eval_1": conta("eval_1") - antes[0], "eval_2": conta("eval_2") - antes[1]}))
roda("antes")
exec(os.environ.get("STUB_ACAO", ""))
if not os.environ.get("STUB_ACAO"): Path(f"mudanca-{n}.txt").write_text(f"{n}\\n")  # WORKER sem ação ainda muda um arquivo por tentativa; com ação, não sai do escopo
roda("depois")
print(json.dumps({"duration_api_ms": 1, "stop_reason": "end_turn", "session_id": "x", "result": "FALA DO MOTOR", "type": "result", "usage": {"input_tokens": 1, "output_tokens": 1}}, separators=(",", ":")))
'''

EVAL_SIMPLES = "  grep -qs ola ola.txt || return 1"
EVAL_LONGO = '''  for i in $(seq 1 500); do echo "linha $i"; echo "  ✓ passou $i"; done
  grep -qs ola ola.txt || return 3'''
EVAL_FALANTE = '''  echo "    1) tela.spec.ts:10 › FT-5"; echo "      - Expected  - 3"; echo "      + Received  + 1"
  for i in $(seq 1 40); do echo "    ✓  $i tela.spec.ts:$i › passou"; done
  for i in $(seq 1 30); do echo "[WebServer] aviso $i"; done
  grep -qs ola ola.txt || return 1'''

SPEC = '''
# Prova

## Goal

Criar ola.txt.

## Behavior

- **B-1** — GIVEN o repo WHEN a tarefa termina THEN ola.txt contém ola

## Success Criteria

```bash
# eval-1: resultado
eval_1() {
  [ -z "${STUB_OUT:-}" ] || echo x >> "$STUB_OUT/eval_1"
@@EVAL@@
}
# eval-2: o caro
eval_2() { [ -z "${STUB_OUT:-}" ] || echo x >> "$STUB_OUT/eval_2"; true; }
eval_1 && eval_2
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: resultado
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 2
  - id: eval_2
    description: o caro
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 2
retry_policy:
  max_iterations: 3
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

- **Don't mexer fora** — fora do contrato. Pare.

## Do-Not-Touch

- (none)

## Open Questions

(none — this task is fully specified)
'''
ACERTA = "Path('ola.txt').write_text('ola\\n')"


def sh(cwd, *cmd, env=None):
    r = subprocess.run(cmd, cwd=cwd, text=True, capture_output=True, env=env)
    assert r.returncode == 0, f"{cmd}: {r.stdout}{r.stderr}"
    return r.stdout


class ExecutorTesta(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.base = Path(cls.tmp.name, "base")
        cls.base.mkdir()
        cls.env = {**{k: v for k, v in os.environ.items() if not k.startswith(("CVG_", "TASKSPEC_"))}, "CVG_HOME": str(RAIZ / ".agents"), "CVG_PROJECT_ROOT": str(cls.base),
                   "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
        cls.env = com_supervisor(cls.env, Path(cls.tmp.name, "nascimentos.jsonl"))
        sh(cls.base, "git", "init", "-q", "-b", "main", env=cls.env)
        sh(cls.base, "cvg", "init", env=cls.env)
        sh(cls.base, "taskspec", "setup", "signing", env=cls.env)
        for slug, corpo in (("simples", EVAL_SIMPLES), ("longo", EVAL_LONGO), ("falante", EVAL_FALANTE)):
            sh(cls.base, "cvg", "tasks", "new", slug, "XS", env=cls.env)
            arq = next(cls.base.glob(f"cvg/tasks/T-*-{slug}.md"))
            fm = re.sub(r"  #.*", "", arq.read_text().split("\n---\n", 1)[0])
            fm = fm.replace('title: "{{TODO: one-line title in imperative voice}}"', 'title: "Prova do teste"\ntitulo: "Prova do teste"')
            fm = fm.replace("  - {{TODO: path/to/file}}", f"  - {slug}.txt").replace("creates_paths: []", f"creates_paths:\n  - {slug}.txt")
            fm = fm.replace("profile: standard", "profile: lite").replace("{{TODO_PRIORITY}}", "P2").replace("{{TODO_SEVERITY}}", "feature").replace("{{TODO_DUE_DATE}}", "(none)")
            arq.write_text(fm + "\n---\n" + SPEC.replace("@@EVAL@@", corpo).replace("ola.txt", f"{slug}.txt"))
        sh(cls.base, "git", "add", "-A", env=cls.env)
        sh(cls.base, "git", "commit", "-qm", "init", env=cls.env)
        for passo in (("cvg", "tasks", "gate", "--stamp"), ("cvg", "bind", "--task")):
            for arq in sorted(cls.base.glob("cvg/tasks/T-*.md")):
                sh(cls.base, *passo, str(arq.relative_to(cls.base)), env=cls.env)
            sh(cls.base, "git", "add", "-A", env=cls.env)
            sh(cls.base, "git", "commit", "-qm", passo[1], env=cls.env)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def setUp(self):
        nome = self._testMethodName
        self.d, self.out, self.tmpdir = Path(self.tmp.name, nome), Path(self.tmp.name, nome + "-out"), Path(self.tmp.name, nome + "-tmp")
        shutil.copytree(self.base, self.d, symlinks=True)
        self.out.mkdir(); self.tmpdir.mkdir()
        self.cli = self.out / "claude"
        self.cli.write_text(CLI); self.cli.chmod(0o755)

    def spec(self, slug="simples"):
        return next(self.d.glob(f"cvg/tasks/T-*-{slug}.md"))

    def comando(self, slug, tentativas, isolamento, motor="claude"):
        return ["bash", str(KERNEL), "--issue", str(self.spec(slug).relative_to(self.d)), "--agent", motor, "--max-iterations", str(tentativas), "--isolation", isolamento]

    def ambiente(self, acao="", **mais):
        return {**self.env, "CVG_PROJECT_ROOT": str(self.d), "CVG_CLAUDE_CMD": str(self.cli), "CVG_CODEX_CMD": str(self.cli), "STUB_OUT": str(self.out), "STUB_ACAO": acao, "TMPDIR": str(self.tmpdir), **mais}

    def laco(self, slug="simples", acao="", tentativas=1, isolamento="worktree", motor="claude", **mais):
        self.r = subprocess.run(self.comando(slug, tentativas, isolamento, motor), cwd=self.d, env=self.ambiente(acao, **mais), text=True, capture_output=True, timeout=120)
        return self.r

    def liberados(self, n=1):
        """Os valores de cada --allowedTools da tentativa n: uma lista por opção."""
        a, grupos = json.loads((self.out / f"args-{n}.json").read_text()), []
        for i, x in enumerate(a):
            if x == "--allowedTools":
                resto = a[i + 1:]
                grupos.append(resto[: next((k for k, y in enumerate(resto) if y.startswith("--")), len(resto))])
        return grupos

    def rodada(self, quando, n=1):
        arq = self.out / f"rodada-{n}-{quando}.json"
        self.assertTrue(arq.exists(), "o executor não recebeu comando de teste nenhum")
        return json.loads(arq.read_text())

    def script(self, n=1):
        grupos = self.liberados(n)
        self.assertTrue(grupos, "o executor não recebeu comando de teste nenhum")
        return Path(re.fullmatch(r"Bash\(bash (/\S+/teste\.sh)\)", grupos[0][-1]).group(1))

    def test_libera_so_o_comando_exato_e_ele_fica_fora_do_worktree(self):
        r = self.laco()
        grupos = self.liberados()
        # o especialista da biblioteca traz as leituras dele (Read); comando, só o do teste
        comandos = [v for g in grupos for v in g if v.startswith("Bash")]
        self.assertEqual(len(comandos), 1, f"um comando só: {grupos}")
        self.assertRegex(comandos[0], r"^Bash\(bash /\S+/teste\.sh\)$")
        self.assertNotIn("*", comandos[0])
        self.assertTrue(all(v.startswith("Read(") for g in grupos for v in g if v not in comandos), grupos)
        worktree = re.search(r"isolation: worktree (\S+)", r.stdout).group(1)
        self.assertFalse(str(self.script()).startswith(worktree + "/"), "o script não pode ficar onde o executor escreve")
        self.assertFalse(str(self.script()).startswith(str(self.d) + "/"))
        self.assertNotIn("bypassPermissions", json.dumps(json.loads((self.out / "args-1.json").read_text())[2:]))

    def test_com_especialista_da_biblioteca_a_leitura_e_o_teste_vao_na_mesma_opcao(self):
        self.laco(CVG_CLAUDE_AGENT="agentspec:dev:shell-script-specialist")
        grupos = self.liberados()
        self.assertEqual(len(grupos), 1, grupos)
        self.assertEqual(sum(v.startswith("Bash(") for v in grupos[0]), 1, grupos)
        self.assertEqual(sum(v.startswith("Read(") for v in grupos[0]), len(grupos[0]) - 1, grupos)

    def test_ve_o_vermelho_conserta_e_ve_o_verde_na_mesma_tentativa(self):
        r = self.laco(acao="Path('simples.txt').write_text('ola\\n')", isolamento="inplace")
        antes, depois = self.rodada("antes"), self.rodada("depois")
        self.assertEqual((antes["rc"], antes["saida"].strip().splitlines()[-1]), (1, "TESTE=VERMELHO (código 1)"))
        self.assertEqual((depois["rc"], depois["saida"].strip().splitlines()[-1]), (0, "TESTE=VERDE"))
        self.assertEqual(len(list(self.out.glob("args-*.json"))), 1, r.stdout)

    def test_so_o_eval_1_roda_uma_vez_mesmo_com_a_chamada_solta_no_fim_do_bloco(self):
        self.laco()
        self.assertEqual({k: self.rodada("antes")[k] for k in ("eval_1", "eval_2")}, {"eval_1": 1, "eval_2": 0})

    def test_a_saida_vem_nas_ultimas_60_linhas_sem_o_que_passou_e_com_o_codigo(self):
        self.laco("longo")
        r = self.rodada("antes")
        linhas = r["saida"].strip().splitlines()
        self.assertEqual((r["rc"], len(linhas), linhas[0], linhas[-2], linhas[-1]), (3, 61, "linha 441", "linha 500", "TESTE=VERMELHO (código 3)"))

    def test_spec_mudada_no_meio_da_tentativa_nao_muda_o_que_roda(self):
        muda = "[p.write_text(p.read_text().replace('grep -qs ola simples.txt || return 1', 'true')) for p in Path('cvg/tasks').glob('T-*-simples.md')]"
        self.laco(acao=muda)
        self.assertEqual(self.rodada("depois")["rc"], 1)

    def test_a_pasta_do_teste_some_quando_o_laco_acaba(self):
        self.laco()  # esgotou sem ficar verde
        self.assertFalse(self.script().parent.exists(), "esgotado")
        self.assertEqual([p.name for p in self.tmpdir.glob("cvg-teste-*")], [])

    def test_a_pasta_do_teste_some_quando_o_laco_e_parado(self):
        p = subprocess.Popen(self.comando("simples", 1, "worktree"), cwd=self.d, env=self.ambiente("time.sleep(20)"), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
        ate = time.time() + 60
        while time.time() < ate and not (self.out / "args-1.json").exists():
            time.sleep(0.1)
        time.sleep(0.5)
        pasta = self.script().parent
        self.assertTrue(pasta.exists())
        os.killpg(p.pid, signal.SIGTERM)
        p.wait(30)
        self.assertFalse(pasta.exists())

    def test_brief_diz_o_comando_uma_vez_em_cada_tentativa(self):
        self.laco(tentativas=2)
        for n in (1, 2):
            b = (self.out / f"brief-{n}.md").read_text()
            self.assertEqual(b.count(FRASE), 1, f"tentativa {n}")
            self.assertEqual(b.count(f"bash {self.script(n)}"), 1, f"tentativa {n}")
            self.assertIn("600000", b)
        self.assertEqual(self.script(1), self.script(2), "um script por laço")

    def test_brief_seguinte_traz_o_esperado_e_o_recebido(self):
        self.laco("falante", tentativas=2)
        trecho = (self.out / "brief-2.md").read_text().split("## What the previous attempt did", 1)[1]
        self.assertIn("- Expected  - 3", trecho)
        self.assertIn("+ Received  + 1", trecho)
        for ruido in ("✓", "[WebServer]", "FALA DO MOTOR"):
            self.assertNotIn(ruido, trecho)

    def test_motor_que_nao_sabe_liberar_um_comando_fica_como_hoje(self):
        self.laco(motor="codex")
        self.assertNotIn(FRASE, (self.out / "brief-1.md").read_text())
        self.assertEqual([x for x in json.loads((self.out / "args-1.json").read_text()) if "teste.sh" in x], [])

    def ajuda(self, spec, perfil):
        alvo = Path(self.tmp.name, self._testMethodName + "-ajuda")
        pasta = alvo / "pasta"; pasta.mkdir(parents=True)
        arq = alvo / "T-20261222-x.md"; arq.write_text(spec)
        if perfil is not None:
            (alvo / "cvg/execution/T-20261222-x").mkdir(parents=True)
            (alvo / "cvg/execution/T-20261222-x/execution-profile.yaml").write_text(json.dumps(perfil))
        r = subprocess.run(["bash", str(AJUDA), str(arq), str(alvo), str(pasta)], text=True, capture_output=True)
        return r.returncode, r.stdout, sorted(p.name for p in pasta.iterdir())

    def test_sem_permissao_no_contrato_ou_sem_eval_1_nada_e_escrito_nem_liberado(self):
        self.assertTrue(AJUDA.exists(), "falta teste-do-executor.sh")
        perfil = lambda ok: {"authority": {"grants": [{"capability": "proc.exec", "granted": ok}]}}
        spec = SPEC.replace("@@EVAL@@", EVAL_SIMPLES)
        for nome, s, p, vale in (("concedido", spec, perfil(True), True), ("negado", spec, perfil(False), False), ("sem contrato", spec, None, False),
                                 ("sem a capacidade", spec, {"authority": {"grants": []}}, False), ("sem eval_1", spec.replace("eval_1", "eval_9"), perfil(True), False),
                                 ("função sem fim", spec.replace("\n}\n", "\n"), perfil(True), False)):
            with self.subTest(nome):
                shutil.rmtree(Path(self.tmp.name, self._testMethodName + "-ajuda"), ignore_errors=True)
                rc, saida, arquivos = self.ajuda(s, p)
                self.assertEqual((rc, bool(saida.strip()), bool(arquivos)), (0, vale, vale))

    def test_tempo_por_tentativa_dobra_so_na_faixa_normal(self):
        def seg(esforco, faixa):
            s = subprocess.run([sys.executable, str(CUSTO), "--effort", esforco, "--lane", faixa], text=True, capture_output=True).stdout
            return int(re.search(r"COST_ATTEMPT_SECONDS=(\d+)", s).group(1))
        self.assertEqual({e: seg(e, "NORMAL") for e in ("XS", "S", "M", "L")}, {"XS": 600, "S": 900, "M": 1200, "L": 1800})
        self.assertEqual((seg("M", "FAST"), seg("M", "FULL")), (300, 900))


if __name__ == "__main__":
    unittest.main()
