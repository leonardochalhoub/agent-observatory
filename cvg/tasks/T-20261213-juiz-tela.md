---
id: T-20261213-juiz-tela
title: "Juiz na tela do grafo"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: []
supersedes: (none)
touches_paths:
  - src/components/Graph.tsx
  - src/server/metrics.ts
  - tests/e2e/juiz-tela.spec.ts
creates_paths:
  - tests/e2e/juiz-tela.spec.ts
source_note: "TASKPLAN folha 9."
created: 2026-12-14T00:26:00Z
signed_off: true
accepted: true
evidence_refs: []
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
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T00:26:09Z
signed_off_sig: hmac-sha256-v3:705d1b9b:aa518b333c8671299a29b919eaf78153f3fc8e968838380caa3d7f377558b23f
accepted_by: leochalhoub
accepted_at: 2026-12-14T00:29:32Z
accepted_tier: 1
accepted_attempt_id: 935e7170-a535-498f-b755-b134b40b599b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:aa518b333c8671299a29b919eaf78153f3fc8e968838380caa3d7f377558b23f
acceptance_record_digest: sha256:1faab2b2787d53e3de59dfc6c422372ba1900cd109f157277d088e1ad77a364d
---

# "Juiz na tela do grafo"

> **Why:** o dono quer ver na tela o que o juiz decidiu e quanto pesou.

---

## Goal

O nó do juiz mostra o julgamento e os juízes aparecem em linha própria no total. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

A API já entrega `judgment`, `startedAt`, `endedAt` por nó; `layoutGraph` já põe juiz só ligado ao supervisor, e o cabeçalho já não o conta como worker. Julgue só este diff.

---

## Behavior

- **B-1** — O nó do juiz mostra veredito, passes, início, duração (fim menos início da execução) e tipo; campo ausente aparece como "não registrado". O nó mais alto não cobre o supervisor.
- **B-2** — A tela mostra o total da execução (todos, juízes incluídos) e, só se houve juiz, uma linha separada "Juízes (M)" com o custo só dos juízes, vinda da API; custo ausente é "não registrado", parcial é marcado.

---

## Success Criteria

```bash
# eval_1: B-1 B-2
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx playwright test tests/e2e/juiz-tela.spec.ts tests/e2e/grafo-tela.spec.ts --max-failures=2 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de juiz-tela
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 90

retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
    - tests
  required_tools: [git, bash, node]
  timeout_minutes: 15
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

Descartar as mudanças nos caminhos declarados; não há dado migrado.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por tentativa.

---

## Anti-Patterns

- **Não mude os testes já escritos; corrija o código**.
- **Não grave nem leia dados reais em fixtures** — só sintético.

---

## Do-Not-Touch

- factory/, tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
