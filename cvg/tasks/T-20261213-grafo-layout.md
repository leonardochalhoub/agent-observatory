---
id: T-20261213-grafo-layout
title: "Layout puro do grafo: juízes, supervisor, workers, sub-workers"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/DESIGN_AGENT_OBSERVATORY.md
depends_on: []
supersedes: (none)
touches_paths:
  - src/lib/graph-layout.ts
creates_paths:
  - src/lib/graph-layout.ts
source_note: "factory/HANDOFF.md F e G"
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
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-13T22:28:36Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:fa25f2fe842111f5fdfb522d29dc08ffc3eca12ebee9ce6d25358810c9dd6759
---

# "Layout puro do grafo"

> **Why:** requisitos F e G do dono; a tela (folha grafo-tela) vai só desenhar o que esta função devolve.

---

## Goal

Função pura `layoutGraph(root, nodes, edges)`, sem tela. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Entrada é o formato de `runTree` (`src/server/metrics.ts`): nós com `id` e `role`, arestas `from`, `to`, `kind`. `root` é a execução aberta, que é o supervisor do trace. Juiz é o nó com `role === "judge"`.

---

## Behavior

- **B-1** — Camada 0 os juízes, 1 o supervisor (`root`), 2 os workers, 3 em diante workers de workers, na profundidade que houver; `y` cresce com a camada e não há dois nós na mesma posição. Um nó por agente, sem agrupar, mesmo com papel igual. A profundidade segue a criação (`spawn`); outras ligações só posicionam quem a criação não alcança; retorno e ciclo não mudam camadas. Cada juiz ligado a um agente tem uma única aresta `evaluation` do juiz para o supervisor, com `judged` = o agente julgado; nenhuma outra aresta toca juiz. Juiz sem ligação com agente, ou sem supervisor, não vira nó. Agente sozinho com juiz: juiz em cima apontando para o agente.

---

## Success Criteria

```bash
# eval_1: B-1
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && npx tsc --noEmit && npx vitest run tests/unit/graph-layout.spec.ts )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: dataset dourado do layout e typecheck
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

- **Não edite o código da FinOps** nem telas.
- **Não grave nem leia dados reais**; só sintético.

---

## Do-Not-Touch

- tasks/, .claude/, ~/caixa-forte-app, ~/.claude, ~/.codex, config do Orca

---

## Open Questions

(none — this task is fully specified)
