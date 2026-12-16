---
id: T-20261216-grafo-arestas-medida-c2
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
creates_paths: []
tests:
  na: "testes já escritos no commit base (grafo-arestas, grafo E-ARCH, visual-geral)"
source_note: "(none)"
created: 2026-12-16T09:37:26Z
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
signed_off_at: 2026-12-16T09:41:00Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:37056369bac1c01f28d11922bc90557c3871ae6ee73de06923f83140b8d2ca30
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

A base já tem a aresta `criacao`, a legenda, a aresta ativa e a remoção do `pulse`. Falta só a ponta: `tests/e2e/grafo.spec.ts` (E-ARCH), que mede a ponta por pixels (`tipDefect` em `tests/e2e/app.ts`: ápice <= 4,7 px, traseira igual à base, simétrica, ao menos 80% visível). Medidas já feitas no navegador (zoom de abertura 0,92), use-as:

1. Handles: deixe o tamanho padrão do React Flow (`.graph .react-flow__handle { opacity: 0; }`, sem width/height 1px) e o de baixo com `bottom: -1px; transform: translateX(-50%);`. Sem isso a ponta entra sob o cartão.
2. `markerEnd: { type: MarkerType.ArrowClosed, width: 20, height: 20 }` (18 também serve). Sem tamanho a ponta não tem área visível.
3. Cada retorno chega num ponto próprio do pai (dx diferente por filho, ex.: 48, -48, 72, -72); no mesmo ponto uma seta esconde a outra.
4. O rótulo da aresta, no meio de um vão de 24 px, cobre a traseira da ponta. NÃO mude `src/lib/graph-layout.ts` nem a distância entre fileiras (já tentado: quebra grafo-abertura 1600x900). Desloque o rótulo na horizontal (labelX) para ele não passar sobre nenhuma ponta, em todas as arestas, mantendo o texto.
5. Depois disso o ápice mede 5,0 a 5,1 px no retorno (limite 4,7): o contorno arredondado do polyline do marker engrossa a ponta. Ajuste o `stroke-width` do `marker polyline` por CSS e/ou o ponto final do retorno (1 a 2 px fora do cartão).

Rode o E-ARCH e ajuste pelo número que ele reporta. CSS só `var(--...)`, sem animação. Não edite testes.

## Ciclo anterior

- causa: o executor afastou as fileiras para o rótulo não cobrir a ponta, e a abertura a 1600x900 quebrou.
- correcao: o spec proíbe mexer no layout e manda deslocar o rótulo na horizontal.
- skill: fabrica-licoes, Painel (desenho medido antes do loop).

## Pedido do dono

"ponta de seta em toda aresta;"
"retorno tracejado;"
"legenda fixa num canto que não cobre nó;"
"tirar a animação `pulse` do `.link.active` e marcar a aresta ativa com traço mais grosso e texto;"
"`visual-geral` passa a cobrir movimento no grafo."

## Behavior

- **B-1** [pedido: "ponta de seta em toda aresta;"] — GIVEN o grafo THEN toda aresta tem ponta visível (A-1, E-ARCH).
- **B-2** [pedido: "retorno tracejado;"] — GIVEN uma delegação THEN há o retorno tracejado (E-ARCH).
- **B-3** [pedido: "legenda fixa num canto que não cobre nó;"] — GIVEN o grafo THEN a legenda é visível e não cobre nó (A-2).
- **B-4** [pedido: "marcar a aresta ativa com traço mais grosso e texto;"] — GIVEN um agente em andamento THEN a aresta até ele é mais grossa e diz isso (A-3).
- **B-5** [pedido: "tirar a animação `pulse`"] — GIVEN o grafo THEN nada se anima (A-4, visual-geral).

## Testes por comportamento

B-1: A-1 e E-ARCH; B-2: E-ARCH; B-3: A-2; B-4: A-3; B-5: A-4 e visual-geral.

## Bordas

- entrada: solo sem arestas (tests/e2e/grafo.spec.ts)
- legado: handoff e participação seguem tracejados (tests/e2e/grafo.spec.ts)
- colisao: retorno não cobre a ida (tests/e2e/grafo.spec.ts)
- tempo: nó que começa a rodar muda a aresta (tests/e2e/grafo-arestas.spec.ts)
- falha: n/a — sem E/S nova
- real: tests/e2e/grafo.spec.ts

## Rótulos

- em andamento

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npx vitest run tests/unit/graph-layout.spec.ts && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo.spec.ts tests/e2e/grafo-arestas.spec.ts tests/e2e/grafo-abertura.spec.ts tests/e2e/grafo-layout.spec.ts tests/e2e/ao-vivo.spec.ts tests/e2e/visual-geral.spec.ts --max-failures=3; }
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
