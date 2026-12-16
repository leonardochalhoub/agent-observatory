---
id: T-20261216-grafo-arestas-d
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
  na: "testes já escritos no commit base (grafo-arestas, grafo E-ARCH, visual-geral)"
source_note: "(none)"
created: 2026-12-16T11:09:15Z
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
signed_off_at: 2026-12-16T11:11:20Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:3f8c50733ad3262e0d5bdc036a52b286ada366766afec93475e88957bd16755b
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

- Ponto de partida: `/home/leochalhoub/.local/share/agent-observatory-specs/arestas-base.patch` (aresta `criacao` com ida cheia e retorno tracejado, `data-testid="graph-legend"`, aresta ativa com traço grosso e " · em andamento", remoção do `pulse`). O código do grafo mudou depois dele (barra `graph-controls`, layout novo): leia o patch e aplique à mão com Edit.
- Contrato da ponta: `tests/e2e/grafo.spec.ts` (E-ARCH), que mede por pixels (`tipDefect` em `tests/e2e/app.ts`: ápice <= 4,7 px, traseira igual à base, simétrica, >= 80% visível). Rode-o e ajuste pelo número que ele reporta.
- Medidas já feitas (zoom 0,92): (1) handles no tamanho padrão (`opacity: 0`, sem 1px) e o de baixo com `bottom: -1px; transform: translateX(-50%);`; (2) `markerEnd` ArrowClosed com width/height 18 a 20; (3) cada retorno num dx próprio no pai (48, -48, 72, -72); (4) o vão de 24 px entre fileiras NÃO comporta a seta e o rótulo: aumente `ROW_GAP` em `src/lib/graph-layout.ts` para 56 a 64 (com esse vão a ida passou); a abertura ganhou altura e deve continuar verde; (5) o retorno ainda mede ápice 5,0 a 6,0: ajuste o ponto final do retorno (targetY + 2) e o `stroke-width` do `marker polyline` (0 a 0,5) até passar. Se a abertura cortar a fileira de workers, ajuste o zoom mínimo em `openView`, com o cartão do supervisor >= 104 px.
- A legenda fica fora da caixa (desconte a altura dela). CSS só `var(--...)`. Não edite testes.

## Ciclo anterior

- causa: com vão de 24 px a ponta não cabe e a abertura não tinha altura para vão maior.
- correcao: o enquadramento novo liberou altura; o spec permite ROW_GAP maior.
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
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npx vitest run tests/unit/graph-layout.spec.ts && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo.spec.ts tests/e2e/grafo-arestas.spec.ts tests/e2e/grafo-abertura.spec.ts tests/e2e/grafo-layout.spec.ts tests/e2e/ao-vivo.spec.ts tests/e2e/grafo-enquadramento.spec.ts tests/e2e/grafo-zoom.spec.ts tests/e2e/visual-geral.spec.ts --max-failures=3; }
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
