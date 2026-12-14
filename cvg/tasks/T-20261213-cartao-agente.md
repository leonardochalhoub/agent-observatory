---
id: T-20261213-cartao-agente
title: "Cartão do agente no grafo"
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
  - tests/e2e/cartao-agente.spec.ts
creates_paths:
  - tests/e2e/cartao-agente.spec.ts
source_note: "TASKPLAN folha 10."
created: 2026-12-14T00:32:00Z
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
accepted: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-14T00:35:10Z
signed_off_sig: hmac-sha256-v3:705d1b9b:dcfa6ea0ab5624f1834aa21cacdc21ac5a90f275a3755ec131215a69e5f8a2c8
accepted_by: leochalhoub
accepted_at: 2026-12-14T01:05:44Z
accepted_tier: 1
accepted_attempt_id: 914796e2-4ae0-4f96-9182-ace07f2273d9
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:dcfa6ea0ab5624f1834aa21cacdc21ac5a90f275a3755ec131215a69e5f8a2c8
acceptance_record_digest: sha256:2346471b8031c7a9bcc7b61c0f5c330761ab1510147e0b6ac0cdbcd3d6f561bd
---

# "Cartão do agente no grafo"

> **Why:** o dono quer ler modelo, custo e contexto de cada agente sem dado repetido.

---

## Goal

Cada nó do grafo mostra o cartão do agente. Pronto quando o Exit Check passa e o juiz não refuta.

---

## Context

`runTree` já entrega `own`, `subtree`, `hasChildren` (juiz não é filho). Effort não é lido pelos adaptadores: fica para a folha cartao-effort e não aparece aqui. Julgue só este diff.

---

## Behavior

- **B-1** — Cada cartão mostra modelo, temperatura (só o ledger de juiz a grava), custo e contexto máximo; campo ausente é "não registrado".
- **B-2** — Contexto máximo é o maior, entre as chamadas do próprio agente, de entrada + cache lido + cache escrito; chamada sem entrada não conta. Acima de 200000 o cartão traz o selo ">200k".
- **B-3** — Agente sem filhos tem um custo só e a linha "sem workers", sem "com os filhos". Com filhos tem "próprio" e "com os filhos". Juiz não é filho; o cartão do juiz não traz nenhuma dessas duas linhas de filhos.
- **B-4** — O cartão maior não cobre outro cartão.

---

## Success Criteria

```bash
# eval_1: B-1 B-2 B-3 B-4
eval_1() {
  ( cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && npx vitest run && npx playwright test tests/e2e/cartao-agente.spec.ts tests/e2e/juiz-tela.spec.ts tests/e2e/grafo-tela.spec.ts --max-failures=2 )
}
```

---

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: gate eval_1 de cartao-agente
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
