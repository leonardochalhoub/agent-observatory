"""F30 validador-nao-recusa-pedido-bom: `... | grep -q` com pipefail lê acerto como falta quando o texto é grande ou a máquina está cheia.

Hermético: roda os portões e o loop-kernel.sh deste checkout; nenhum modelo é chamado.
"""
import hashlib, os, re, stat, subprocess, tempfile, unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
TS = RAIZ / "ferramentas/task-spec/3.8.0"
VALIDADOR = TS / "src/gate/validate-task-spec.sh"
LACO = RAIZ / ".agents/skills/task-loop/scripts"
PORTOES = [VALIDADOR, TS / "src/gate/safe-to-delegate.sh", TS / "src/gate/run-task-spec.sh", LACO / "loop-kernel.sh", LACO / "run-issue-eval.sh", LACO / "open-issue-pr.sh"]
ORIGEM = RAIZ / "ferramentas/ORIGEM.md"
CANO = re.compile(r"(?<!\|)\|(?!\|)[ \t]*(?:\\\n[ \t]*)?grep -[A-Za-z]*q|^[ \t]*\|[ \t]*grep -[A-Za-z]*q", re.M)

PEDIDO = '''---
id: T-20261222-pedido
title: "Prova do validador"
status: ready
format_version: 3
profile: lite
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - pedido.txt
creates_paths:
  - pedido.txt
source_note: "(none)"
created: 2026-12-22T00:00:00Z
tags: []
owner: (none)
priority: P2
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
---

# Prova

## Goal

Criar pedido.txt.

## Behavior

- **B-1** — GIVEN o repo WHEN a tarefa termina THEN pedido.txt contém ola

## Success Criteria

```bash
# eval-1: resultado
eval_1() {
  grep -q ola pedido.txt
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
@@GRANDE@@```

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
GRANDE = "".join(f"    # linha {i:06d}\n" for i in range(16000))  # ~300 KB


class Validador(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.d = Path(self.tmp.name)
        (self.d / "tasks").mkdir()

    def valida(self, texto):
        arq = self.d / "tasks/T-20261222-pedido.md"
        arq.write_text(texto)
        env = {k: v for k, v in os.environ.items() if not k.startswith(("CVG_", "TASKSPEC_"))}
        r = subprocess.run(["bash", str(VALIDADOR), str(arq)], cwd=self.d, env=env, text=True, capture_output=True, timeout=60)
        return r.returncode, r.stdout + r.stderr

    def test_nenhum_portao_pergunta_por_cano(self):
        for arq in PORTOES:
            with self.subTest(arq.name):
                t = arq.read_text()
                self.assertIn("pipefail", t)
                self.assertEqual([t.count("\n", 0, m.start()) + 1 for m in CANO.finditer(t)], [], "linhas com `| grep -q`")

    def test_pedido_certo_passa_mesmo_com_300_KB_de_comentario(self):
        self.assertEqual(self.valida(PEDIDO.replace("@@GRANDE@@", ""))[0], 0)
        self.assertGreater(len(GRANDE), 290_000)
        saidas = [self.valida(PEDIDO.replace("@@GRANDE@@", GRANDE)) for _ in range(5)]
        self.assertEqual([rc for rc, _ in saidas], [0] * 5, saidas[0][1][-400:])

    def test_pedido_errado_continua_recusado_com_a_mesma_mensagem(self):
        for grande in ("", GRANDE):
            for tira, poe, mensagem in (("  version: 2\n", "", "agent_contract version: 2 is required"), ("  version: 2\n", "  version: 1\n", "agent_contract version: 2 is required"),
                                        ("  required_tools: [git, bash]\n", "", "required_tools is required (v2)"), ("  emit: [pass, fail, retry_with_reason, parked_with_context]\n", "  emit: [talvez]\n", "emit")):
                with self.subTest(mensagem, poe=poe, grande=bool(grande)):
                    self.assertEqual(PEDIDO.count(tira), 1)
                    rc, saida = self.valida(PEDIDO.replace(tira, poe).replace("@@GRANDE@@", grande))
                    self.assertNotEqual(rc, 0)
                    self.assertIn(mensagem, saida)

    def test_laco_reconhece_o_handoff_seguido_de_muito_texto(self):
        falso = self.d / "taskspec"
        falso.write_text(f'#!/usr/bin/env bash\nbash "{TS}/bin/taskspec" "$@"; rc=$?\n[ "$1" = handoff ] && for i in $(seq 16000); do echo "    # linha $i ......"; done\nexit $rc\n')
        falso.chmod(falso.stat().st_mode | stat.S_IXUSR)
        repo = self.d / "repo"
        repo.mkdir()
        env = {**{k: v for k, v in os.environ.items() if not k.startswith(("CVG_", "TASKSPEC_"))}, "CVG_HOME": str(RAIZ / ".agents"), "CVG_PROJECT_ROOT": str(repo), "CVG_NASCIMENTOS": str(self.d / "nascimentos.jsonl"),
               "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t", "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"}
        def sh(*cmd):
            r = subprocess.run(cmd, cwd=repo, text=True, capture_output=True, env=env)
            self.assertEqual(r.returncode, 0, f"{cmd}: {r.stdout}{r.stderr}")
        sh("git", "init", "-q", "-b", "main"); sh("cvg", "init"); sh("taskspec", "setup", "signing")
        spec = repo / "cvg/tasks/T-20261222-pedido.md"
        spec.write_text(PEDIDO.replace("@@GRANDE@@", ""))
        sh("git", "add", "-A"); sh("git", "commit", "-qm", "spec")
        sh("cvg", "tasks", "gate", "--stamp", "cvg/tasks/T-20261222-pedido.md"); sh("git", "add", "-A"); sh("git", "commit", "-qm", "assina")
        sh("cvg", "bind", "--task", "cvg/tasks/T-20261222-pedido.md"); sh("git", "add", "-A"); sh("git", "commit", "-qm", "liga")
        r = subprocess.run(["bash", str(LACO / "loop-kernel.sh"), "--issue", "cvg/tasks/T-20261222-pedido.md", "--agent", "claude", "--no-agent", "--isolation", "inplace"], cwd=repo,
                           env={**env, "CVG_TASKSPEC_BIN": str(falso)}, text=True, capture_output=True, timeout=120)
        self.assertNotIn("could not issue the dispatch handoff", r.stdout + r.stderr)
        self.assertIn("TASK_LOOP=BLOCKED", r.stdout)

    def test_origem_diz_o_que_mudou_e_o_sha_confere(self):
        t = ORIGEM.read_text()
        self.assertNotIn("Nada aqui foi editado", t)
        for nome in ("validate-task-spec.sh", "safe-to-delegate.sh", "run-task-spec.sh"):
            self.assertIn(nome, t)
        lista = "".join(f"{hashlib.sha256(p.read_bytes()).hexdigest()}  ./{p.relative_to(TS)}\n" for p in sorted((p for p in TS.rglob("*") if p.is_file() and "__pycache__" not in p.parts), key=lambda p: "./" + str(p.relative_to(TS))))
        soma = hashlib.sha256(lista.encode()).hexdigest()
        self.assertIn(f"{soma}  task-spec/3.8.0", t, "sha256 da pasta em ORIGEM.md")


if __name__ == "__main__":
    unittest.main()
