---
id: T-20261216-grafo-arestas-c2
title: "Grafo: setas, retorno tracejado, legenda e aresta ativa sem animação"
status: parked
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - tests/e2e/grafo-arestas.spec.ts
  - src/components/Graph.tsx
  - src/app/globals.css
  - tests/e2e/visual-geral.spec.ts
creates_paths: []
tests:
  paths:
    - tests/e2e/grafo-arestas.spec.ts
    - tests/e2e/visual-geral.spec.ts
source_note: "(none)"
created: 2026-12-16T03:00:00Z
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
acceptance_record_digest: sha256:846baab95af1bf9f8260fa48fdb2782fd997ab45115193ae6f34df2c312f38b3
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-16T06:05:20Z
signed_off_sig: hmac-sha256-v3:705d1b9b:00e08ac607026599313c2483cda17181c8b35ba051b0b915449a95ae8cc44c08
---

# "Grafo: setas, retorno tracejado, legenda e aresta ativa sem animação"

> **Why:** As arestas não têm ponta nem retorno (E-ARCH vermelho) e a aresta ativa só se vê pela animação.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior

- causa: a ponta da seta ficou sem área visível em `tests/e2e/grafo.spec.ts` (ponta escondida sob o cartão ou pequena demais no zoom; retorno com 0 a 4 px) e o teste A-2 contava a parte do nó que fica fora da caixa.
- correcao: A-2 recorta o nó pela caixa do grafo; o c2 parte do código do c1 e só conserta as pontas, copiando do grafo-c2.patch: `ARROW = { type: MarkerType.ArrowClosed, width: 32, height: 32 }`, e a ponta não pode entrar sob o cartão (os pontos de conexão ficam na borda do nó, com opacidade 0 e o tamanho padrão; se isso quebrar o L-2 de grafo-layout, resolva o scrollHeight de outra forma, por exemplo com o conteúdo num filho e os handles fora do fluxo de rolagem com overflow visível). Rode grafo.spec.ts e grafo-layout.spec.ts.
- skill: fabrica-licoes, "Painel".

## Goal

Toda aresta tem ponta de seta, o retorno é tracejado, há legenda fixa fora dos nós e a aresta ativa é marcada por traço e texto, sem animação. Pronto quando eval_1 passa (inclui `tests/e2e/grafo.spec.ts`, E-ARCH).

## Context

- Desenho quase pronto, só como referência (o código mudou depois dele, adapte): `/home/leochalhoub/.local/share/agent-observatory-specs/grafo-c2.patch` (edge type `criacao` com a ida cheia e o retorno tracejado, `markerEnd` e `.react-flow__handle { opacity: 0 }`). Leia `tests/e2e/grafo.spec.ts`: ele define o contrato (cada delegação = um traço cheio e um retorno tracejado; handoff e participação = um tracejado; pontas visíveis).
- Legenda: `data-testid="graph-legend"`, texto simples fora da caixa `data-testid="graph"` (logo abaixo dela), sem `<svg>` dentro da caixa do grafo. Diz que linha cheia é "delegou" e tracejada é "retorno". A caixa continua a ocupar a janela menos o cabeçalho (desconte a altura da legenda).
- Aresta ativa: a que chega a um nó `status === "running"`: traço mais grosso e o rótulo ganha " · em andamento".
- Remova de `globals.css` a regra `.link.active` com `pulse`, o `@keyframes pulse` e o `@media (prefers-reduced-motion)` dela.
- CSS só `var(--...)`, sem animação. Os testes já existem; não os edite.

## Pedido do dono

"ponta de seta em toda aresta;"
"retorno tracejado;"
"legenda fixa num canto que não cobre nó;"
"tirar a animação `pulse` do `.link.active` e marcar a aresta ativa com traço mais grosso e texto;"
"`visual-geral` passa a cobrir movimento no grafo."

## Behavior

- **B-1** [pedido: "ponta de seta em toda aresta;"] — GIVEN o grafo THEN toda aresta tem ponta (A-1, E-ARCH).
- **B-2** [pedido: "retorno tracejado;"] — GIVEN uma delegação THEN há o retorno tracejado (E-ARCH).
- **B-3** [pedido: "legenda fixa num canto que não cobre nó;"] — GIVEN o grafo THEN a legenda é visível e não cobre nó (A-2).
- **B-4** [pedido: "marcar a aresta ativa com traço mais grosso e texto;"] — GIVEN um agente em andamento THEN a aresta até ele é mais grossa e diz isso (A-3).
- **B-5** [pedido: "tirar a animação `pulse`"] — GIVEN o grafo THEN nada se anima (A-4).

## Testes por comportamento

B-1: A-1 e E-ARCH; B-2: E-ARCH; B-3: A-2; B-4: A-3; B-5: A-4 e visual-geral V4.

## Bordas

- entrada: solo sem arestas (tests/e2e/grafo.spec.ts)
- legado: handoff e participação seguem tracejados (tests/e2e/grafo.spec.ts)
- colisao: retorno não cobre a ida (tests/e2e/grafo.spec.ts)
- tempo: nó que começa a rodar muda a aresta (tests/e2e/grafo-arestas.spec.ts A-3)
- falha: n/a — sem E/S nova
- real: tests/e2e/grafo.spec.ts

## Rótulos

- em andamento

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/grafo-arestas.spec.ts && npm run typecheck && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-arestas.spec.ts tests/e2e/grafo.spec.ts tests/e2e/grafo-layout.spec.ts tests/e2e/grafo-status.spec.ts tests/e2e/grafo-tela.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: A-1 a A-4, E-ARCH e regressão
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

- Não troque de biblioteca.
- Não crie cor fixa nem animação.

## Do-Not-Touch

- Os testes já escritos.
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)
