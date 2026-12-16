---
id: T-20261216-grafo-layout-c2
title: "Grafo: nós de 232 px com altura medida, sem sobreposição nem texto cortado"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - tests/e2e/grafo-layout.spec.ts
  - src/components/Graph.tsx
  - src/lib/graph-layout.ts
  - src/app/globals.css
  - tests/e2e/grafo-abertura.spec.ts
  - tests/e2e/grafo-status.spec.ts
  - tests/unit/graph-layout.spec.ts
creates_paths: []
tests:
  paths:
    - tests/e2e/grafo-layout.spec.ts
    - tests/e2e/grafo-abertura.spec.ts
    - tests/e2e/grafo-status.spec.ts
    - tests/unit/graph-layout.spec.ts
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
signed_off: true
signed_off_by: leochalhoub
signed_off_at: 2026-12-16T04:50:42Z
signed_off_sig: hmac-sha256-v3:705d1b9b:7dafb2fa48a9a5b1412d52894add0edd1e74a07bebb8cc2b8bb87be4c7d691f9
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-16T05:22:20Z
accepted_tier: 1
accepted_attempt_id: 2a8f30eb-a84d-49a7-a036-a541f0786c3c
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:7dafb2fa48a9a5b1412d52894add0edd1e74a07bebb8cc2b8bb87be4c7d691f9
acceptance_record_digest: sha256:846baab95af1bf9f8260fa48fdb2782fd997ab45115193ae6f34df2c312f38b3
---

# "Grafo: nós de 232 px com altura medida, sem sobreposição nem texto cortado"

> **Why:** Hoje os nós do grafo têm posições fixas, se sobrepõem e cortam texto.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior

- causa: o teste de abertura exigia 6 juízes inteiros visíveis, impossível com o cartão inteiro na face; e o executor deixou scrollHeight > clientHeight no nó (os handles do React Flow ficam para fora) e a borda do worker igual à do supervisor.
- correcao: o teste passa a exigir juízes visíveis em parte; o c2 parte do código do c1 e só corrige L-2 (handles dentro do nó, ex.: `.react-flow__handle` sem sair da caixa) e L-4 (worker com borda de 1px em `var(--border)`, supervisor 2px em `var(--color-strong)`).
- skill: fabrica-licoes, "Painel".

## Goal

No grafo de uma execução todos os nós têm 232 px, a altura vem do conteúdo medido, nenhum par se sobrepõe e nenhum texto é cortado. Pronto quando eval_1 passa.

## Context

- `src/lib/graph-layout.ts` usa posições fixas (GAP_X 200, ROW 260) e um modo compacto (112 px) com mais de 6 juízes. Acabe com o modo compacto (e o painel `judge-detail`): todo nó, juiz incluído, tem 232 px e mostra o cartão inteiro na face.
- `layoutGraph(root, nodes, edges, heights?)`: `heights` é `Map<id, altura em px>`. Cada fileira começa pelo menos 24 px abaixo do nó mais alto da anterior; vizinhos na fileira ficam com 16 px ou mais de folga. Sem `heights`, use uma altura padrão. Juízes: 12 por fileira quando mais de 6; demais 6. Camadas como hoje.
- `Graph.tsx` mede a altura real de cada nó (`offsetHeight` do `.react-flow__node`, sem ser afetada pelo zoom) e refaz as posições; atualização ao vivo não reenquadra nem pisca o nó em hover (não recrie o conteúdo do nó à toa).
- `openView` passa a usar a largura 232.
- Nenhum texto cortado: nomes longos sem espaço quebram (`overflow-wrap: anywhere`); tire o `one-line` de dentro dos nós.
- Supervisor: borda `var(--color-strong)` de 2 px (os demais, borda normal) e o rótulo `SUPERVISOR`. Juiz: selo `Juiz · <tipo do julgamento ou não registrado>`.
- Caixa `data-testid="graph"`: altura = altura da janela menos o que está acima dela (cabeçalho), com mínimo de 440 px em telas de 900 px ou mais de largura e 360 px abaixo disso. Não depende mais do pé do nó mais baixo.
- CSS simples, só `var(--...)`, sem animação nem cor fixa.
- Os testes já existem; não os edite.

## Pedido do dono

"nós com a mesma largura (232 px) e altura medida pelo conteúdo, passada ao dagre;"
"de cima para baixo: juiz acima do supervisor, supervisor acima dos workers, sub-workers abaixo"
"interseção dos retângulos de quaisquer dois nós = 0;"
"em todo nó, `scrollHeight <= clientHeight`"
"supervisor com borda strong e o rótulo SUPERVISOR;"
"juiz com o selo \"Juiz · tipo\";"
"o cartão do grafo tem altura igual à viewport menos o cabeçalho, com mínimo de 440 px a 1440 e de 360 px a 390."

## Behavior

- **B-1** [pedido: "interseção dos retângulos de quaisquer dois nós = 0;"] — GIVEN 1 supervisor, 8 juízes, 6 workers e sub-workers com textos longos WHEN o grafo abre THEN todo nó tem 232 px e nenhum par se cruza (L-1).
- **B-2** [pedido: "em todo nó, `scrollHeight <= clientHeight`"] — GIVEN os mesmos nós WHEN medidos THEN nada é cortado na vertical nem na horizontal (L-2).
- **B-3** [pedido: "de cima para baixo: juiz acima do supervisor, supervisor acima dos workers, sub-workers abaixo"] — GIVEN o grafo THEN a ordem vertical é juiz, supervisor, worker, sub-worker (L-3).
- **B-4** [pedido: "supervisor com borda strong e o rótulo SUPERVISOR;"] — GIVEN o supervisor THEN tem o rótulo e borda mais forte que a dos workers (L-4).
- **B-5** [pedido: "juiz com o selo"] — GIVEN um juiz THEN tem o selo com o tipo, ou não registrado (L-5).
- **B-6** [pedido: "o cartão do grafo tem altura igual à viewport menos o cabeçalho, com mínimo de 440 px a 1440 e de 360 px a 390."] — GIVEN janelas altas e baixas THEN a caixa segue a regra (L-6).

## Testes por comportamento

B-1: L-1; B-2: L-2; B-3: L-3; B-4: L-4; B-5: L-5; B-6: L-6 e grafo-status.

## Bordas

- entrada: textos longos sem espaço (tests/e2e/grafo-layout.spec.ts L-2)
- legado: camadas e arestas de juiz seguem o dataset dourado (tests/unit/graph-layout.spec.ts)
- colisao: nomes repetidos ganham a hora, como hoje (tests/e2e/grafo-abertura.spec.ts)
- tempo: n/a — sem relógio novo
- falha: n/a — erros já cobertos por estado.spec.ts
- real: tests/e2e/grafo-layout.spec.ts (build de produção)

## Rótulos

- SUPERVISOR

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/grafo-layout.spec.ts && npm run typecheck && npx vitest run tests/unit/graph-layout.spec.ts && npm run build && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-layout.spec.ts tests/e2e/grafo-abertura.spec.ts tests/e2e/grafo-status.spec.ts tests/e2e/grafo-tela.spec.ts tests/e2e/grafo-zoom.spec.ts tests/e2e/cartao-agente.spec.ts --max-failures=3; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: L-1 a L-6, unidade e regressão do grafo
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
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
