"""Parte 1 de aceite-reusa-eval1: `taskspec accept` com a linha `telas <spec> <árvore> <N>` no descritor 9 roda só o eval_1
(tipos e unidade) quando a spec e a árvore são as dela; na dúvida roda tudo. Hermético: CLI de mentira, taskspec deste
checkout, repositório descartável, CVG_NASCIMENTOS e TMPDIR próprios; nenhum modelo é chamado.
"""
import os, re, shutil, subprocess, sys, tempfile, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from ambiente_de_teste import com_supervisor  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
FOLHA = RAIZ / "bin/folha.py"
TS = RAIZ / "ferramentas/task-spec/3.8.0"
REUSO = "telas reaproveitadas da tentativa 1"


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
# eval-1: tipos e unidade
eval_1() {
  echo x >> "${CONTA:-/dev/null}"
  grep -qs ola ola.txt
}
# eval-2: telas (navegador)
eval_2() {
  echo x >> "${CONTA_TELAS:-/dev/null}"
  grep -qs ola ola.txt
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: tipos e unidade
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 2
  - id: eval_2
    description: telas
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: false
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
eval_2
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
    """Um projeto com spec assinada e ligada (eval_1 e eval_2), montado uma vez e copiado para cada teste."""

    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.tmp.cleanup)
        cls.base = Path(cls.tmp.name, "base")
        cls.base.mkdir()
        env = {k: v for k, v in os.environ.items() if not k.startswith(("CVG_", "TASKSPEC_"))}
        env |= {"CVG_HOME": str(RAIZ / ".agents"), "CVG_PROJECT_ROOT": str(cls.base), "TMPDIR": cls.tmp.name,
                "PATH": f"{TS / 'bin'}:{env['PATH']}", "CVG_TASKSPEC_BIN": str(TS / "bin/taskspec"),
                "CONTA": str(Path(cls.tmp.name, "conta-base")), "CONTA_TELAS": str(Path(cls.tmp.name, "telas-base")),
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
        sh(cls.base, "cvg", "tasks", "gate", "--stamp", cls.spec, env={**cls.env, "USER": "supervisor:Olivia"})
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
        d = Path(tempfile.mkdtemp(dir=self.tmp.name))
        self.d, self.out, tmp = d / "repo", d / "out", d / "tmp"
        shutil.copytree(self.base, self.d, symlinks=True)
        self.out.mkdir()
        tmp.mkdir()
        for nome, texto in (("claude", CLI), ("taskspec", ENVOLTO)):
            (self.out / nome).write_text(texto)
            (self.out / nome).chmod(0o755)
        self.conta, self.telas = self.out / "conta", self.out / "telas"
        self.amb = {**self.env, "CVG_PROJECT_ROOT": str(self.d), "TMPDIR": str(tmp), "CONTA": str(self.conta), "CONTA_TELAS": str(self.telas),
                    "STUB_OUT": str(self.out), "CVG_CLAUDE_CMD": str(self.out / "claude"), "CVG_TASKSPEC_BIN": str(self.out / "taskspec")}

    def git(self, *a):
        return sh(self.d, "git", *a, env=self.amb)

    def commit_codigo(self, texto="ola\n", msg="código"):
        (self.d / "ola.txt").write_text(texto)
        self.commita(self.d, msg, self.amb)

    def prova(self, spec=None, arvore=None):
        """A prova que a tentativa deixaria: `verde <spec> <árvore> 1` na pasta da folha, no git comum (.git/folha)."""
        spec = spec or self.git("hash-object", self.spec)
        arvore = arvore or self.git("rev-parse", "HEAD^{tree}")
        pasta = self.d / ".git" / "folha"
        pasta.mkdir(parents=True, exist_ok=True)
        (pasta / "ola.prova").write_text(f"verde {spec} {arvore} 1\n")

    def aceite(self, base, *extra):
        """_aceite em checkout limpo; devolve (rodadas de eval_1, rodadas de eval_2, rc, saída)."""
        sh(self.d, sys.executable, str(FOLHA), "inicio", self.spec, env=self.amb)  # o relógio da folha: sem ele o aceite recusa
        antes1, antes2 = self.vezes(self.conta), self.vezes(self.telas)
        cmd = [sys.executable, str(FOLHA), "_aceite", self.spec, "--base", base, *extra]
        r = subprocess.run(cmd, cwd=self.d, env=self.amb, text=True, capture_output=True, timeout=300)
        return self.vezes(self.conta) - antes1, self.vezes(self.telas) - antes2, r.returncode, r.stdout + r.stderr

    @staticmethod
    def vezes(arq):
        return len(arq.read_text().split()) if arq.exists() else 0


class AceiteDireto(Base):
    """O taskspec accept direto, com o handoff do próprio taskspec. A linha `telas` no descritor 9 vale só para esta spec e
    esta árvore; com ela, o accept roda o eval_1 e não o eval_2."""

    def accept(self, linha=None):
        """(rodadas de eval_1, rodadas de eval_2, rc, saída)."""
        antes1, antes2 = self.vezes(self.conta), self.vezes(self.telas)
        h = self.out / "handoff.json"
        amb = {**self.amb, "TASKSPEC_BACKLOG_DIR": str(Path(self.d, self.spec).parent), "TASKSPEC_WORKSPACE_ROOT": str(self.d),
               "TASKSPEC_ACCEPTANCE_DIR": str(self.out / "recibos")}
        sh(self.d, "taskspec", "handoff", self.spec, "--backend", "claude", "--out", str(h), env=amb)
        cmd = ["taskspec", "accept", "--stamp", "--handoff", str(h), self.spec]
        if linha is None:  # descritor 9 fechado
            cmd = ["bash", "-c", "exec 9<&-; exec \"$@\"", "-", *cmd]
        else:
            cmd = ["bash", "-c", 'exec 9<<<"$1"; shift; exec "$@"', "-", linha, *cmd]
        r = subprocess.run(cmd, cwd=self.d, env=amb, text=True, capture_output=True, timeout=300)
        return self.vezes(self.conta) - antes1, self.vezes(self.telas) - antes2, r.returncode, r.stdout + r.stderr

    def test_linha_telas_da_mesma_arvore_roda_so_o_eval_1(self):
        self.commit_codigo()
        spec, arvore = self.git("hash-object", self.spec), self.git("rev-parse", "HEAD^{tree}")
        um, dois, rc, saida = self.accept(f"telas {spec} {arvore} 1")
        self.assertEqual(rc, 0, saida)
        self.assertEqual((um, dois), (1, 0), saida)

    def test_sem_linha_telas_roda_tudo(self):
        self.commit_codigo()
        um, dois, rc, saida = self.accept(None)
        self.assertEqual(rc, 0, saida)
        self.assertEqual((um, dois), (1, 1), saida)

    def test_arvore_ou_spec_diferente_roda_tudo(self):
        self.commit_codigo()
        spec, arvore = self.git("hash-object", self.spec), self.git("rev-parse", "HEAD^{tree}")
        for nome, linha in (("arvore", f"telas {spec} {'0' * 40} 1"), ("spec", f"telas {'0' * 40} {arvore} 1")):
            with self.subTest(nome):
                self.novo()
                self.commit_codigo()
                um, dois, rc, saida = self.accept(linha)
                self.assertEqual(rc, 0, saida)
                self.assertEqual((um, dois), (1, 1), saida)


if __name__ == "__main__":
    unittest.main()
