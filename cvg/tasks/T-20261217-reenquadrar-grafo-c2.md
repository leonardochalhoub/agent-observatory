---
id: T-20261217-reenquadrar-grafo-c2
title: "Reenquadramento sem armar na montagem"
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
creates_paths: []
tests:
  na: "testes do supervisor, entram junto do bind"
source_note: "(none)"
created: 2026-12-17T07:00:00Z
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
signed_off_at: 2026-12-17T12:57:24Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-17T13:22:32Z
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:c43333a18f26754529d5cebdb3e9703a3a90489f9e74381e7b0f77ced20ada30
accepted_tier: 1
accepted_attempt_id: 4a1c6eb8-61b1-4920-9957-b0ff734ccc3e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c43333a18f26754529d5cebdb3e9703a3a90489f9e74381e7b0f77ced20ada30
acceptance_record_digest: sha256:15ff828d3d1efb34f22ca66c26d36f3896ebc4adf76cbff22b796c6ab1b84d9a
---

# "Reenquadramento sem armar na montagem"

> **Why:** O código do ciclo 1 da folha reenquadrar-grafo reenquadra bem ao abrir e fechar o detalhe, mas o efeito do `ResizeObserver` arma o gatilho e reenquadra já na montagem (`arma()`, `requestAnimationFrame(refaz)` e `setTimeout(refaz, 250)` rodam quando a instância do React Flow chega). Abrir a lista de um grupo logo depois da abertura muda então o transform, e `grupo-lista` G-2 ("abrir o grupo não muda o zoom nem a posição de nenhum nó") falha nas duas tentativas.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior

- causa: o efeito `[instancia, escolhido]` do Graph arma o gatilho de 500 ms, reenquadra num frame e de novo depois de 250 ms também na primeira montagem, não só quando o agente aberto muda; com o gatilho armado, o redimensionamento da área causado pela lista do grupo reenquadra e muda o transform (G-2)
- correcao: o armar e os dois reenquadramentos só acontecem quando `escolhido` muda depois da abertura enquadrada; o observador de tamanho e o `resize` da janela ficam como estão; eval_2 repete G-2 e R-2
- skill: fabrica-licoes, "efeito de reenquadramento não arma na montagem: só na mudança do agente; G-2 da F5c é o teste de guarda"

## Goal

Corrigir o efeito de reenquadramento já presente em `src/components/Graph.tsx` para que ele não arme nem reenquadre na montagem. Pronto quando eval_1 e eval_2 passam.

## Context

O código a corrigir já está no branch: em `src/components/Graph.tsx`, o `useEffect` com `[instancia, escolhido]` que cria o `ResizeObserver` da `area()`, o `onResize`, o `arma()`, o `refaz()`, o `requestAnimationFrame(refaz)` e o `setTimeout(refaz, 250)`. Não mude `src/lib/graph-layout.ts` nem `RunTabs.tsx`. Não edite testes; não rode npm nem npx.

1. Guarde o último agente já considerado numa `ref` (`anterior`, começando em `null`). No efeito, `arma()`, o `requestAnimationFrame(refaz)` e o `setTimeout(refaz, 250)` só rodam quando `anterior.current !== escolhido` **e** `enquadradaEm.current === instancia` (a abertura já foi enquadrada); depois disso, `anterior.current = escolhido`. Na primeira montagem do efeito (instância nova, nada aberto) nada é armado nem reenquadrado.
2. O `ResizeObserver` continua reenquadrando só com `escolhido !== null` ou com o gatilho armado, e rearma a cada notificação; o `resize` da janela continua armando e reenquadrando.
3. O resto não muda: abrir ou fechar o detalhe reenquadra (R-1 a R-4), a lista do grupo não mexe no grafo (G-2).

## Pedido do dono

"abrir o grupo não muda o zoom nem a posição de nenhum nó" "ao fechar o detalhe, o enquadramento volta ao da abertura (mesmo transform, ±1 px)"

## Behavior

- **B-1** [pedido: "abrir o grupo não muda o zoom nem a posição de nenhum nó"] — THEN abrir a lista de um grupo, mesmo logo depois da abertura do grafo, deixa o transform e a posição dos nós iguais (grupo-lista G-2, 5 repetições).
- **B-2** [pedido: "ao fechar o detalhe, o enquadramento volta ao da abertura (mesmo transform, ±1 px)"] — THEN R-1 a R-4 seguem verdes e R-2 passa 10 de 10 repetições.

## Testes por comportamento

Base (este branch, mensagem medida): `grupo-lista` G-2 falha com `expect(received).toEqual(expected)`, o transform e as posições mudam depois de clicar no grupo. Verdes: grafo-reenquadra (4), cabecalho-compacto.

Migração dos e2e antigos: nenhuma.

## Bordas

- entrada: árvore com sub-workers mais larga que a caixa com o detalhe aberto (tests/e2e/grafo-reenquadra.spec.ts)
- legado: abrir a lista do grupo não muda o transform (tests/e2e/grupo-lista.spec.ts)
- colisao: n/a — só enquadramento
- tempo: n/a — sem E/S nova
- falha: n/a — sem E/S nova
- real: tests/e2e/grupo-lista.spec.ts

## Rótulos

- graph

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/grafo-reenquadra.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-reenquadra.spec.ts tests/e2e/grupo-lista.spec.ts tests/e2e/cabecalho-compacto.spec.ts --max-failures=3; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/grafo-reenquadra.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grupo-lista.spec.ts -g "G-2" --repeat-each=5 --max-failures=1 && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-reenquadra.spec.ts -g "R-2" --repeat-each=10 --max-failures=1; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
    terminal: false
    expected_duration_sec: 200
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2]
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
eval_1 && eval_2
```

## Rollback Plan

Reverter o commit da folha. Só apresentação.

## Observability Hooks

- Screenshot da execução 77 a 1440 com o detalhe aberto num worker.

## Anti-Patterns

- Não troque de biblioteca nem adicione dependência.
- Não crie cor fixa nem animação.
- Não reenquadre na montagem nem ao abrir a lista de um grupo.

## Do-Not-Touch

- tests/
- src/lib
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)

