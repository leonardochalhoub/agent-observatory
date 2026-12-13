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
signed_off_at: 2026-12-13T22:57:48Z
accepted: true
accepted_by: converge-loop
accepted_at: 2026-12-13T22:59:08Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:f589ae2dc36bff8c32ab2c196deea4156739332f763c4aa64b392bcc1de0b440
accepted_tier: 1
accepted_attempt_id: c8acef6b-2019-4597-8aaf-f80bad66c13c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:f589ae2dc36bff8c32ab2c196deea4156739332f763c4aa64b392bcc1de0b440
acceptance_record_digest: sha256:424d103215d49c028e00c40872fe3e612d907c74c0d38d498faecfbe64a8b6cf
---

# "Layout puro do grafo"

> **Why:** requisitos F e G do dono; a tela (folha grafo-tela) vai só desenhar o que esta função devolve.

---

## Goal

Função pura `layoutGraph(root, nodes, edges)`, sem tela. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

Entrada é o formato de `runTree` (`src/server/metrics.ts`): nós com `id` e `role`, arestas `from`, `to`, `kind`. `root` é a execução aberta, que é o supervisor do trace. O `kind` de entrada é só `spawn`, `handoff` ou `participated`; `evaluation` e `judged` existem só na saída. Juiz é o nó com `role === "judge"`.

---

## Behavior

- **B-1** — Camadas: 0 os juízes, 1 o supervisor (`root`), 2 os workers, 3 em diante os sub-workers; `y` cresce com a camada e não há dois nós na mesma posição. Um nó por agente. Só a criação (`spawn`) define a camada de um agente: a do criador mais 1. Agente sem criador é tratado como worker (camada 2). Retorno ou handoff nunca muda a camada de ninguém. Cada juiz aponta para o supervisor: uma única aresta `evaluation` do juiz para `root`, com `judged` = o agente julgado, que é o ligado ao juiz por `participated` (havendo mais de um, o que não é o supervisor); outra ligação com o juiz só vale como julgado se não houver `participated`, e nenhuma outra aresta toca juiz. Juiz sem supervisor não vira nó; juiz sem ligação com agente também não.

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
