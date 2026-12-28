"""F20 caminho-negado: o bind recusa, antes do loop, a spec cujo caminho concreto de touches_paths/creates_paths cai no Do-Not-Touch.

Hermético: o bind roda deste checkout, num repositório temporário com spec assinado; nenhum modelo é chamado.
"""
import os, re, subprocess, tempfile, unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent

CORPO = '''# Prova

## Goal

Mudar o arquivo.

## Behavior

- **B-1** — GIVEN o repo WHEN a tarefa termina THEN o arquivo muda

## Success Criteria

```bash
# eval-1: resultado
eval_1() {
  grep -q x x.txt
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

%s

## Open Questions

(none — this task is fully specified)
'''


def sh(cwd, *cmd, env, ok=True):
    r = subprocess.run(cmd, cwd=cwd, text=True, capture_output=True, env=env)
    assert not ok or r.returncode == 0, f"{cmd}: {r.stdout}{r.stderr}"
    return r


class Negado(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        tmp_root = cls.tmp.name
        cls.env = {**{k: v for k, v in os.environ.items() if not k.startswith(("CVG_", "TASKSPEC_"))}, "CVG_HOME": str(RAIZ / ".agents"), "CVG_PROJECT_ROOT": tmp_root, "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t",
                   "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
        cls.d = Path(cls.tmp.name)
        sh(cls.d, "git", "init", "-q", "-b", "main", env=cls.env)
        sh(cls.d, "cvg", "init", env=cls.env)
        sh(cls.d, "taskspec", "setup", "signing", env=cls.env)
        for f in ("src/lib/temperature.ts", "src/ok.ts", "src/components/X.tsx", "src/components/Y.tsx", "src/app/page.ts"):
            Path(cls.d, f).parent.mkdir(parents=True, exist_ok=True)
            Path(cls.d, f).write_text("export {}\n")
        sh(cls.d, "git", "add", "-A", env=cls.env), sh(cls.d, "git", "commit", "-qm", "init", env=cls.env)

    @classmethod
    def tearDownClass(cls):
        cls.tmp.cleanup()

    def spec(self, slug, touches, creates, negados):
        sh(self.d, "cvg", "tasks", "new", slug, "S", env=self.env)
        arq = next(self.d.glob(f"cvg/tasks/T-*-{slug}.md"))
        fm = re.sub(r"  #.*", "", arq.read_text().split("\n---\n", 1)[0])
        fm = fm.replace('title: "{{TODO: one-line title in imperative voice}}"', 'title: "Prova"\ntitulo: "Prova"')
        fm = fm.replace("  - {{TODO: path/to/file}}", "\n".join(f"  - {p}" for p in touches))
        fm = fm.replace("creates_paths: []", "creates_paths:\n" + "\n".join(f"  - {p}" for p in creates) if creates else "creates_paths: []")
        fm = fm.replace("profile: standard", "profile: lite").replace("{{TODO_PRIORITY}}", "P2").replace("{{TODO_SEVERITY}}", "feature").replace("{{TODO_DUE_DATE}}", "(none)")
        arq.write_text(fm + "\n---\n" + CORPO % "\n".join(f"- `{p}`" for p in negados))
        rel = str(arq.relative_to(self.d))
        sh(self.d, "cvg", "tasks", "gate", "--stamp", rel, env=self.env)
        sh(self.d, "git", "add", "-A", env=self.env), sh(self.d, "git", "commit", "-qm", slug, env=self.env)
        return rel

    def bind(self, rel):
        return sh(self.d, "cvg", "bind", "--task", rel, env=self.env, ok=False)  # CVG_HOME aponta para o motor deste checkout

    def test_o_caso_de_22_12_e_recusado_com_o_caminho_e_a_proibicao(self):
        rel = self.spec("negado-a", ["src/lib/temperature.ts"], [], ["src/lib/*"])
        r = self.bind(rel)
        self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("src/lib/temperature.ts", r.stdout + r.stderr)
        self.assertIn("src/lib/*", r.stdout + r.stderr)
        self.assertFalse(list(self.d.glob("cvg/execution/*negado-a/execution-profile.yaml")), "o contrato não pode ser gravado")

    def test_caminho_criado_tambem_e_conferido(self):
        rel = self.spec("negado-b", ["src/ok.ts"], ["src/lib/novo.ts"], ["src/lib/*"])
        r = self.bind(rel)
        self.assertNotEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("src/lib/novo.ts", r.stdout + r.stderr)

    def test_proibicao_mais_estreita_dentro_de_curinga_liberado_segue_aceita(self):
        rel = self.spec("estreita", ["src/components/**"], [], ["src/components/X.tsx"])
        r = self.bind(rel)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def test_spec_sem_choque_segue_aceita(self):
        rel = self.spec("sem-choque", ["src/app/page.ts"], [], ["src/lib/*"])
        r = self.bind(rel)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)


if __name__ == "__main__":
    unittest.main()
