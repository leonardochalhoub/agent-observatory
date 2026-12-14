---
id: T-20261213-ligacao-workers
title: "Workers e juízes no grafo de quem chamou"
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
  - src/server/derive.ts
  - src/server/metrics.ts
  - src/components/Runs.tsx
  - src/components/Graph.tsx
  - tests/unit/dispatch.spec.ts
creates_paths:
  - tests/unit/dispatch.spec.ts
source_note: "Pedido direto do dono."
created: 2026-12-14T01:26:00Z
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
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T01:28:48Z
signed_off_sig: hmac-sha256-v3:705d1b9b:0941f5fcf30934579b3226d187322b0b716f3fc5b5171032bca375b0c591d719
---

# "Workers e juízes no grafo de quem chamou"

> **Why:** cada worker da Orca e cada juiz codex aparece como execução solta.

---

## Goal

O grafo de quem chamou mostra os workers e os juízes; a lista não os mostra à parte.

---

## Context

Só prova real liga; nunca inventar ligação. Julgue só este diff.

---

## Behavior

- **B-1** — Worker: o `--dispatch-id` do preâmbulo (primeira mensagem) casado com a resposta de `orchestration worker-start`/`dispatch` de chamada anterior ao nascimento do worker cria aresta spawn. Sem os dois lados, ou só citação posterior, não liga. Ligação por despacho vale sobre a pasta-mãe do Orca.
- **B-2** — Sessão codex em pasta `cvg-judge-*` é juiz. Liga (sempre inferida) à única sessão que rodou `cvg loop`/`verify` pela tarefa do prompt ou pelo horário; nenhuma ou várias: não liga.
- **B-3** — A lista (e `?run=`) não mostra quem foi criado por outra execução nem juiz (mesmo sem ligação: decisão do pedido). Bot sem criador é mostrado.
- **B-4** — O cartão de juiz com ligação inferida diz "ligação: inferida".

---

## Success Criteria

```bash
# eval_1: B-1 B-2 B-3 B-4
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx vitest run && npx playwright test tests/e2e/juiz-tela.spec.ts tests/e2e/grafo-tela.spec.ts --max-failures=2 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de ligacao-workers
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4]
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

Reverter o PR.

## Observability Hooks

Arestas com origin `dispatch` e `juiz`.

## Anti-Patterns

Ligar por semelhança sem prova.

## Do-Not-Touch

src/server/db.ts e os adaptadores.

## Open Questions

Nenhuma.
