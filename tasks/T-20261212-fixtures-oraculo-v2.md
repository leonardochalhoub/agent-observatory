---
id: T-20261212-fixtures-oraculo-v2
title: "Fechar os achados do juiz nas fixtures e no oráculo (substitui fixtures-oraculo, esgotada)"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: [T-20261212-harness]
supersedes: (none)
touches_paths:
  - tests/fixtures/
  - tests/oracle/
creates_paths: []
source_note: "Ordem 3. Aprovado pelo dono em 2026-12-12."
created: 2026-12-12T17:37:58Z
tags: [v1]
owner: owner
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: claude
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-12T17:37:59Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:f6c6466dbe7d4da082b9c883e2e055618a1de99964aa81d221b2a921c1f1fe6a
---

# "Fechar os achados do juiz nas fixtures e no oráculo (substitui fixtures-oraculo, esgotada)"

> **Why:** parte da v1 do agent-observatory, construída em fábrica com gates fora do executor.

---

## Goal

Fechar os achados do juiz nas fixtures e no oráculo (substitui fixtures-oraculo, esgotada). Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Leia antes: `.claude/sdd/features/CONTRACT_AGENT_OBSERVATORY.md`, `.claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md`, `.claude/sdd/features/EVALS_AGENT_OBSERVATORY.md`. O CONTRACT manda nas interfaces. Não leia nem escreva fora deste repo, salvo leitura de formato indicada no pedido. Nada de rede além do `npm`.

---

## Behavior

- **B-1** — GIVEN as fixtures da tentativa anterior WHEN os achados restantes são corrigidos THEN o gate do oráculo, agora com essas checagens, passa. F-BIG é gerado só com --big, por decisão do supervisor
- **B-2** — GIVEN um destino com arquivos alheios, um rollout sem acumulado e o expected.json WHEN o gate roda THEN nada alheio é apagado, não há chamada espúria e o Codex tem valores por chamada

---

## Success Criteria

```bash
# eval_1: B-1, B-2
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && python factory/gates/oracle.py && python factory/gates/oracle2.py )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de fixtures-oraculo-v2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 300

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 60
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
  backend_metadata:
    model: sonnet
    effort: low
```

---

## Exit Check

```bash
eval_1
```

---

## Rollback Plan

Descartar as mudanças nos caminhos declarados (`git checkout`/remoção); não há dado migrado.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por tentativa.

---

## Anti-Patterns

- **Não mude testes, gates, fixtures ou specs fora do seu escopo** — o gate perderia o sentido. Se um teste estiver errado, pare e explique.
- **Não grave nem leia dados reais em fixtures** — só sintético.
- **Não faça commit, push nem remoto** — o supervisor commita só o que for aceito.

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
