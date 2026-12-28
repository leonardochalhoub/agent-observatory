"""Versão cortada (aceite-sem-repetir): só os casos de 2→1, conteúdo mudado e prova ausente.

F58 laco-sem-repetir + liquidacao-sem-repetir: o laço não repete o eval que já rodou no mesmo código, e na dúvida roda.

Liquidação: o open-issue-pr.sh lê o verde do descritor 9 e roda o eval só se o conteúdo do disco não é o dele.

Largada: vale o vermelho guardado na assinatura. Liquidação: o aceite do laço vale o verde da tentativa. O aceite em
checkout limpo roda sempre. Hermético: portões, loop-kernel.sh e motor claude.sh deste checkout, com uma CLI de mentira,
em repositório descartável; CVG_NASCIMENTOS e TMPDIR próprios; nenhum modelo é chamado. O eval conta cada rodada num
arquivo fora do repositório.
"""
import os, re, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ambiente_de_teste import com_supervisor  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
KERNEL = RAIZ / ".agents/skills/task-loop/scripts/loop-kernel.sh"
TS = RAIZ / "ferramentas/task-spec/3.8.0"
NA_LARGADA = "reaproveitado da assinatura"
NA_LIQUIDACAO = "reaproveitado da tentativa 1"
OIP = RAIZ / ".agents/skills/task-loop/scripts/open-issue-pr.sh"
ACERTA = "Path('ola.txt').write_text('ola\\n')"

# a CLI de mentira anota quantas vezes o eval já tinha rodado quando ela nasceu e o brief que recebeu
CLI = '''#!/usr/bin/env python3
import os, sys
from pathlib import Path
out = Path(os.environ["STUB_OUT"]); a = sys.argv[1:]
conta = Path(os.environ["CONTA"])
(out / "na-largada").write_text(str(len(conta.read_text().split()) if conta.exists() else 0))
(out / "brief.md").write_text(a[a.index("-p") + 1])
exec(os.environ.get("STUB_ACAO", ""))
print('{"session_id":"x","result":"ok","type":"result","usage":{"input_tokens":1,"output_tokens":1}}')
'''
# o taskspec de verdade, com um passo do caso antes do accept: é onde o código muda "depois da tentativa"
ENVOLTO = '''#!/usr/bin/env bash
if [ "$1" = accept ]; then SPEC="${@: -1}"; eval "${ANTES_DO_ACCEPT:-}"; fi
exec %s "$@"
''' % (TS / "bin/taskspec")

SPEC = '''
# Prova

## Goal

Criar ola.txt.

## Behavior

- **B-1** — GIVEN o repo WHEN a tarefa termina THEN ola.txt contém ola

## Success Criteria

```bash
# task-spec:allow-existence-only
# eval-1: resultado
eval_1() {
  echo x >> "${CONTA:-/dev/null}"
  if [ -n "${MEXE:-}" ] && [ -f ola.txt ] && ! grep -qs mexido ola.txt; then echo mexido >> ola.txt; fi
  grep -qs ola ola.txt
}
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
eval_1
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
        env = {k: v for k, v in os.environ.items() if not k.startswith(("CVG_", "TASKSPEC_"))}
        env |= {"CVG_HOME": str(RAIZ / ".agents"), "CVG_PROJECT_ROOT": str(cls.base), "TMPDIR": cls.tmp.name,
                "PATH": f"{TS / 'bin'}:{env['PATH']}", "CVG_TASKSPEC_BIN": str(TS / "bin/taskspec"),
                "CONTA": str(Path(cls.tmp.name, "conta-base")),
                "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
        cls.env = com_supervisor(env, Path(cls.tmp.name, "nascimentos.jsonl"))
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
        """Cópia nova do projeto, com contador, saída e TMPDIR próprios."""
        d = Path(tempfile.mkdtemp(dir=self.tmp.name))
        self.d, self.out, tmp = d / "repo", d / "out", d / "tmp"
        shutil.copytree(self.base, self.d, symlinks=True)
        self.out.mkdir()
        tmp.mkdir()
        for nome, texto in (("claude", CLI), ("taskspec", ENVOLTO)):
            (self.out / nome).write_text(texto)
            (self.out / nome).chmod(0o755)
        self.conta = self.out / "conta"
        self.amb = {**self.env, "CVG_PROJECT_ROOT": str(self.d), "TMPDIR": str(tmp), "CONTA": str(self.conta), "STUB_OUT": str(self.out),
                    "CVG_CLAUDE_CMD": str(self.out / "claude"), "CVG_TASKSPEC_BIN": str(self.out / "taskspec")}

    def git(self, *a):
        return sh(self.d, "git", *a, env=self.amb)

    def vezes(self):
        return len(self.conta.read_text().split()) if self.conta.exists() else 0

    def laco(self, *extra, acao="", isolamento="worktree", **mais):
        cmd = ["bash", str(KERNEL), "--issue", self.spec, "--agent", "claude", "--max-iterations", "1", "--isolation", isolamento, *extra]
        r = subprocess.run(cmd, cwd=self.d, env={**self.amb, "STUB_ACAO": acao, **mais}, text=True, capture_output=True, timeout=120)
        return r.stdout + r.stderr


class Largada(Base):
    """Antes da 1ª tentativa: o vermelho da assinatura vale só na mesma spec e no mesmo código."""

    def guarda(self):
        arqs = list(self.d.glob(".git/taskspec-guard/loop-*"))
        self.assertEqual(len(arqs), 1, "a assinatura não guardou o resultado para a largada do laço")
        return arqs[0]

    def rodou(self, *extra, **mais):
        """(vezes que o laço rodou o eval antes de o motor nascer, saída)."""
        antes = self.vezes()
        saida = self.laco(*extra, **mais)
        nasceu = self.out / "na-largada"
        self.assertTrue(nasceu.exists() or "--no-agent" in extra, saida)
        return (int(nasceu.read_text()) if nasceu.exists() else self.vezes()) - antes, saida

    def roda_de_verdade(self, *extra, **mais):
        vezes, saida = self.rodou(*extra, **mais)
        self.assertEqual(vezes, 1, saida)
        self.assertNotIn(NA_LARGADA, saida)

    def test_mesma_spec_e_mesmo_codigo_reaproveitam_o_vermelho(self):
        for isolamento in ("worktree",):
            with self.subTest(isolamento):
                self.novo()
                vezes, saida = self.rodou(isolamento=isolamento)
                self.assertEqual(vezes, 0, saida)
                self.assertEqual(len([x for x in saida.splitlines() if NA_LARGADA in x]), 1, saida)
                self.assertIn(".git/taskspec-guard", saida)
                self.assertIn("[fail] eval_1", (self.out / "brief.md").read_text())


class Tentativa(Base):
    """Laço com a tentativa verde. Contagem do eval de começo a fim: a tentativa roda 1; a liquidação reaproveita o
    verde dela quando o conteúdo é o mesmo (0 a mais); o aceite roda o eval só se não há prova que sirva."""

    def depois(self, antes_do_accept="", **mais):
        saida = self.laco(acao=ACERTA, ANTES_DO_ACCEPT=antes_do_accept, **mais)
        self.assertIn("GREEN at iteration 1", saida)
        return self.vezes() - int((self.out / "na-largada").read_text()), saida

    def roda(self, vezes, reuso, antes_do_accept="", **mais):
        n, saida = self.depois(antes_do_accept, **mais)
        self.assertEqual(n, vezes, saida)
        self.assertEqual(NA_LIQUIDACAO in saida, reuso, saida)
        return saida


class Liquidacao(Tentativa):
    """Depois da tentativa verde, com o conteúdo do disco igual ao dela: a liquidação reaproveita (1 rodada no total)."""

    def test_mesmo_conteudo_reaproveita_a_tentativa(self):
        for nome, antes in (("direto", ""),):
            with self.subTest(nome):
                self.novo()
                saida = self.roda(1, True, antes)
                self.assertIn("TASK_LOOP=LOCAL_SETTLED", saida)

    def test_mudou_depois_da_checagem_so_o_aceite_roda(self):
        # a liquidação confere o disco antes de rodar; o que muda depois dela é julgado pelo aceite (commit e árvore)
        for nome, antes in (("codigo commitado", "echo mais >> ola.txt; git commit -qam mais"),):
            with self.subTest(nome):
                self.novo()
                self.roda(2, True, antes)


class SemProva(Tentativa):
    """O aceite do laço sem prova que sirva roda o eval (a liquidação já reaproveitou: 2 rodadas)."""

    def test_registro_ausente_ou_corrompido(self):
        for nome, antes in (("fechado", "exec 9<&-"),):
            with self.subTest(nome):
                self.novo()
                self.roda(2, True, antes)


class Liquidador(Base):
    """O open-issue-pr.sh direto, com o disco no commit: roda o eval só se o verde do descritor 9 é deste conteúdo."""

    def novo(self):
        super().novo()  # o eval passa só com o ola.txt pronto, commitado: o disco é o HEAD
        (self.d / "ola.txt").write_text("ola\n")
        self.commita(self.d, "pronto", self.amb)

    def liquida(self, prova=None):
        antes = self.vezes()
        cmd = ["bash", str(OIP), "--issue", self.spec, "--agent", "claude", "--dry-run"]
        if prova is not None:
            cmd = ["bash", "-c", 'exec 9<<<"$1"; shift; exec "$@"', "-", prova, *cmd]
        r = subprocess.run(cmd, cwd=self.d, env=self.amb, text=True, capture_output=True, timeout=120)
        return self.vezes() - antes, r.stdout + r.stderr

    def prova(self, arvore=None):
        return f"verde {self.git('hash-object', self.spec)} {arvore or self.git('rev-parse', 'HEAD^{tree}')} 1"

    def test_verde_do_mesmo_conteudo_reaproveita(self):
        n, saida = self.liquida(self.prova())
        self.assertEqual(n, 0, saida)
        self.assertIn(NA_LIQUIDACAO, saida)

    def test_sem_prova_que_sirva_roda(self):
        for nome, prova in (("ausente", None), ("outra árvore", self.prova("0" * 40)),
                            ("vermelho", self.prova().replace("verde", "vermelho", 1)), ("lixo", "lixo")):
            with self.subTest(nome):
                self.novo()
                n, saida = self.liquida(prova)
                self.assertEqual(n, 1, saida)
                self.assertNotIn(NA_LIQUIDACAO, saida)

    def test_conteudo_mudou_depois_do_verde_roda_de_novo(self):
        prova = self.prova()
        (self.d / "ola.txt").write_text("ola\nmais\n")
        n, saida = self.liquida(prova)
        self.assertEqual(n, 1, saida)
        self.assertNotIn(NA_LIQUIDACAO, saida)


if __name__ == "__main__":
    unittest.main()
