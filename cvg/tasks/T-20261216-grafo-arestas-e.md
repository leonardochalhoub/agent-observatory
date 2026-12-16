---
id: T-20261216-grafo-arestas-e
title: "Grafo: ponta de seta visível em toda aresta, retorno tracejado e legenda fora dos nós"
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
  - src/lib/graph-layout.ts
creates_paths: []
tests:
  na: "testes já escritos no commit base (tests/e2e/grafo-arestas.spec.ts)"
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
signed_off_at: 2026-12-16T14:37:05Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-16T15:01:53Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:e77ba83d074aaab07808b8dd94ad003c3eedaf3469cd01953cc32b8932ea5b90
accepted_tier: 1
accepted_attempt_id: 2267671e-8924-40c9-9bca-58b13e9c504b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:e77ba83d074aaab07808b8dd94ad003c3eedaf3469cd01953cc32b8932ea5b90
acceptance_record_digest: sha256:3dbd87d52460be8f42d6c855acf0ba6d989c83d2fb8a3218a7e51b4698e601a9
---

# "Grafo: ponta de seta visível em toda aresta, retorno tracejado e legenda fora dos nós"

> **Why:** A ponta da seta fica sob o cartão ou sob o rótulo da aresta e o E-ARCH segue vermelho.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Goal

Toda aresta tem ponta de seta visível, o retorno é tracejado, a legenda não cobre nó e a aresta ativa é marcada por traço e texto, sem animação. Pronto quando eval_1 passa.

## Context

Ponto de partida: aplique no código o diff de `factory/patches/arestas-e-base.patch` (Graph.tsx, globals.css, graph-layout.ts). Leia o arquivo e faça as mesmas edições; o trecho de Graph.tsx pode ter deslocado de linha porque a árvore a 390 entrou depois.

Uma única correção além do patch, já medida no navegador: a ponta da seta (`SETA`, `markerUnits: "userSpaceOnUse"`) com `width`/`height` 20 mede cerca de 5 px e falha a forma (razão 1,42 contra 1,5; 1,46 no tema escuro com 24). Com `width: 28, height: 28` as pontas passam nos dois temas. Use 28.

Não edite testes. CSS só `var(--...)`, sem animação.

## Pedido do dono

"ponta de seta em toda aresta;"
"retorno tracejado;"
"legenda fixa num canto que não cobre nó;"
"tirar a animação `pulse` do `.link.active` e marcar a aresta ativa com traço mais grosso e texto;"
"`visual-geral` passa a cobrir movimento no grafo."

## Behavior

- **B-1** [pedido: "ponta de seta em toda aresta;"] — GIVEN o grafo THEN toda aresta tem ponta visível nos dois temas (A-1, A-5).
- **B-2** [pedido: "retorno tracejado;"] — GIVEN uma delegação THEN há o retorno tracejado com ponta (A-5).
- **B-3** [pedido: "legenda fixa num canto que não cobre nó;"] — GIVEN o grafo THEN a legenda é visível e não cobre nó, a 1440 e a 390 (A-2).
- **B-4** [pedido: "marcar a aresta ativa com traço mais grosso e texto;"] — GIVEN um agente em andamento THEN a aresta até ele é mais grossa e diz isso (A-3).
- **B-5** [pedido: "tirar a animação `pulse`"] — GIVEN o grafo THEN nada se anima (A-4).

## Testes por comportamento

B-1: A-1 (falha esperada na base: lista de arestas sem marker-end) e A-5 (base: "sup-main Expected >= 4 Received 2"); B-2: A-5; B-3: A-2 (base: legenda não encontrada); B-4: A-3 (base: traço 1 não maior que 1); B-5: A-4 (base: css tem @keyframes).

## Bordas

- entrada: solo sem arestas (tests/e2e/grafo-layout.spec.ts)
- legado: handoff e participação seguem tracejados (tests/e2e/grafo-arestas.spec.ts)
- colisao: retorno não cobre a ida (tests/e2e/grafo-arestas.spec.ts)
- tempo: nó que começa a rodar muda a aresta (tests/e2e/grafo-arestas.spec.ts)
- falha: n/a — sem E/S nova
- real: tests/e2e/grafo-arestas.spec.ts

## Rótulos

- em andamento

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npx vitest run tests/unit/graph-layout.spec.ts && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-arestas.spec.ts tests/e2e/grafo-abertura.spec.ts tests/e2e/grafo-enquadramento.spec.ts tests/e2e/grafo-layout.spec.ts tests/e2e/ao-vivo.spec.ts tests/e2e/visual-geral.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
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
