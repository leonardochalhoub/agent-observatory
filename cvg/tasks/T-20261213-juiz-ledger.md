---
id: T-20261213-juiz-ledger
title: "Juiz lido do ledger"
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
  - src/server/adapters/fabrica.ts
  - src/server/adapters/types.ts
  - src/server/db.ts
  - src/server/ingest.ts
  - src/server/metrics.ts
  - tests/unit/juiz-ledger.spec.ts
creates_paths:
  - tests/unit/juiz-ledger.spec.ts
source_note: "factory/TASKPLAN.md folha 7"
created: 2026-12-13T22:30:00Z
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
evidence_refs: []
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-13T23:33:24Z
signed_off_sig: hmac-sha256-v3:705d1b9b:82b6af599f49a20006514851aef7ee724bca5cadbbb45fceac015eeced8eb9c9
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-14T00:18:59Z
accepted_tier: 1
accepted_attempt_id: 2205125c-06da-4fd5-8337-a4cef8363ed0
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:82b6af599f49a20006514851aef7ee724bca5cadbbb45fceac015eeced8eb9c9
acceptance_record_digest: sha256:9078ad5d7d5fb6dfcf040ec4fce8d918aa19dd95f9b172fc2cb120a24c2cca11
---

# "Juiz lido do ledger"

> **Why:** o painel não mostra veredito nem tempo do juiz e marca linha encerrada como inativa.

---

## Goal

Os dados do julgamento saem do ledger pela API. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Só a camada de dados (ingestão e métricas). Não há tela de execução ainda; `null` é o "não registrado" que a tela exibirá (convenção atual). Tokens e modelo do juiz são da folha juiz-sessoes; nó de juiz sem julgamento é da folha juiz-tela.

---

## Behavior

- **B-1** — (a) A execução do juiz da Fábrica traz `judgment` com `verdict` (campo `verify`), `passes`, `judgeType` (`judge_type`) e `judgeTemperature` (`judge_temperature`, 0 vale) da linha do ledger; ausente é `null`, nunca padrão. As demais execuções têm `judgment` nulo. (b) Fim é `ts`; início é `started_at`, senão `ts` menos `wall_s` ou `duration_s`, senão `null`. (c) Execução da Fábrica nunca tem status `idle` (sem resultado explícito é `unknown`). (d) Agente de papel `judge` não conta como filho (`hasChildren`, `subtree`, grupos), mesmo ligado por `spawn`, e continua no total da execução.

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && npx tsc --noEmit && npx vitest run tests/unit/juiz-ledger.spec.ts )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: teste do juiz-ledger e typecheck
    runnable: bash
    check_type: deterministic
    verifies: [B-1]
    terminal: true
    expected_duration_sec: 60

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

Remover os caminhos declarados; não há dado migrado.

---

## Observability Hooks

Uma linha em `factory/runs.jsonl` por tentativa.

---

## Anti-Patterns

- **Não edite telas** (a tela é da folha juiz-tela).
- **Não grave nem leia dados reais**; só sintético.

---

## Do-Not-Touch

- tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
