---
id: T-20261216-arvore-390-ordem
title: "Árvore a 390: supervisor primeiro, juízes e workers em grupos recolhíveis"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/components/Graph.tsx
  - src/app/globals.css
creates_paths: []
tests:
  na: "testes já escritos no commit base (arvore-390, grafo-390)"
source_note: "(none)"
created: 2026-12-16T14:00:00Z
tags: []
owner: (none)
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
signed_off_at: 2026-12-16T17:40:59Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-16T18:07:49Z
evidence_refs: []
accepted_tier: 1
accepted_attempt_id: e9fe7a25-ff62-41ba-92c3-4a9303f6e9f3
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:de612c5d412408ddd43d1b86a417cbb3e2c7d9f304e893cc86314f5e948a9dc1
acceptance_record_digest: sha256:7e57517102996cd672f6c84375b7e620530a961b01700ccec62572eb73b1fcaa
signed_off_sig: hmac-sha256-v3:705d1b9b:de612c5d412408ddd43d1b86a417cbb3e2c7d9f304e893cc86314f5e948a9dc1
---

# "Árvore a 390: supervisor primeiro, juízes e workers em grupos recolhíveis"

> **Why:** A 390 px a árvore começa com os juízes, antes do supervisor.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

A árvore da tela estreita começa no supervisor, com juízes e workers em grupos recolhíveis. Pronto quando eval_1 passa.

## Context

Em `src/components/Graph.tsx`: a função `build` monta `linhas` (hoje juízes primeiro) e o componente `Arvore` desenha a lista com `data-testid` `graph-tree`, `tree-item`, `tree-nome`. Desenho:
1. Primeiro item: o supervisor (raiz), fora de grupo.
2. Depois `<details open>` com `<summary>Juízes (N)</summary>` (só se houver juiz) e `<details open>` com `<summary>Workers (N)</summary>` (todos os não juízes abaixo do supervisor, em pré-ordem, sub-workers recuados; N conta os sub-workers).
3. A regra de 30 visíveis continua: no máximo 30 itens ao todo fora do `<details>` "Mais N itens" (N = o que passa de 30), que pode ficar dentro do grupo. Sem filhos, a frase "Esta execução não delegou a ninguém" continua.
4. `summary` com alvo de toque >= 44 px (o CSS de `details > summary` já cuida). CSS só `var(--...)`, sem animação. Não edite testes.

## Pedido do dono

"a 390, a árvore começa no supervisor;"
"os juízes viram um grupo \"Juízes (8)\" e os workers um grupo \"Workers (N)\", recolhíveis, com sub-workers recuados;"

## Behavior

- **B-1** [pedido: "a árvore começa no supervisor;"] — GIVEN 390 px THEN o primeiro item é o supervisor (O-1).
- **B-2** [pedido: "recolhíveis, com sub-workers recuados;"] — GIVEN juízes e workers THEN grupos recolhíveis com contagem e recuo (O-1, O-2, O-3, T-1).

## Testes por comportamento

B-1: O-1 (base: primeiro item é j0); B-2: O-2 (base: summary inexistente), O-3 (base: lista de summaries vazia).

## Bordas

- entrada: sem juízes não há grupo de juízes (tests/e2e/arvore-390.spec.ts)
- legado: mais de 30 itens ficam em "Mais N itens" (tests/e2e/grafo-390.spec.ts)
- colisao: n/a — lista sem posicionamento
- tempo: n/a — a lista é redesenhada da árvore
- falha: erro mostra "Tentar de novo" (tests/e2e/grafo-390.spec.ts)
- real: tests/e2e/arvore-390.spec.ts

## Rótulos

- Juízes (
- Workers (

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/arvore-390.spec.ts tests/e2e/grafo-390.spec.ts tests/e2e/visual-geral.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: true
    expected_duration_sec: 600
retry_policy:
  max_iterations: 2
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails, operations]
  produce:
    - code
  required_tools: [git, bash, node]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  emit:
    - pass
    - fail
    - retry_with_reason
    - parked_with_context
```

---

## Exit Check

```bash
eval_1
```

## Rollback Plan

Reverter o commit da folha. Só apresentação.

## Observability Hooks

- Screenshots da prévia.

## Anti-Patterns

- Não troque de biblioteca nem adicione dependência.
- Não crie cor fixa nem animação.

## Do-Not-Touch

- Os testes já escritos.
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
