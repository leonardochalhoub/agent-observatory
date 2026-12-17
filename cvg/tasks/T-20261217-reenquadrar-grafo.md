---
id: T-20261217-reenquadrar-grafo
title: "Reenquadrar o grafo ao abrir e fechar o detalhe"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 2
agent: claude
parent: .claude/sdd/features/SPEC_FRONTEND_PAINEL_V1.md
depends_on: []

touches_paths:
  - src/lib/graph-layout.ts
  - src/components/Graph.tsx
  - src/components/RunTabs.tsx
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
signed_off_at: 2026-12-17T12:39:37Z
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []
signed_off_sig: hmac-sha256-v3:705d1b9b:681b7b860f9f444437a2c82b717abe654ca67f815e87539d891f01f94975b9ee
---

# "Reenquadrar o grafo ao abrir e fechar o detalhe"

> **Why:** A 1440 com o detalhe aberto o grafo fica com cerca de 514 px de largura e o enquadramento da abertura não se refaz: o supervisor e o nó escolhido ficam cortados na borda. O enquadramento só acontece uma vez, na abertura; abrir ou fechar o detalhe e mudar a janela deixam o grafo mal enquadrado.

---

## Papéis
- supervisor: Teo | agentspec:architect:genai-architect
- worker: Nina | claude-best-practices-specialist
- juiz: Bruno | agentspec:python:code-reviewer

## Ciclo anterior

- causa: na folha reenquadrar-detalhe (ciclos -c2 e -d) (Haiku, depois o ciclo -c2 em Sonnet low) o eval passou e a confirmação do aceite falhou em R-2: o teste media o transform "da abertura" cedo demais, antes de a caixa terminar de mudar de altura (o aviso de conexão e o cabeçalho assentam depois), e o enquadramento da abertura de uma montagem lenta fica com a altura antiga
- correcao: G-7 (grupo-lista) espera as 8 linhas antes de ler; R-2 passa a refazer a abertura com "Ir ao supervisor" depois do assentamento, antes de medir; eval_2 repete R-2 20 vezes
- skill: fabrica-licoes, "teste de transform mede depois de refazer a abertura e leva um eval com --repeat-each=20"

## Goal

Ao abrir, trocar ou fechar o agente do detalhe, e ao mudar o tamanho da janela, o grafo reenquadra: se todos os nós cabem com tamanho × zoom ≥ 12 px, mostra todos (o enquadramento da abertura); se não cabem, enquadra o nó escolhido junto do supervisor (ambos inteiros) e, se nem os dois cabem, centra o escolhido. Ao fechar o detalhe o enquadramento volta ao da abertura. Abrir a lista de um grupo não mexe no grafo (F5c). Pronto quando eval_1 e eval_2 passam.

## Context

Leia `src/lib/graph-layout.ts` (`openView`, `MIN_ZOOM`, `PAD`, `CARD_W`, `DEFAULT_H`), `src/components/Graph.tsx` (o enquadramento de abertura, `enquadradaEm`, `openView` em `open`, o `box`/`area()`) e `src/components/RunTabs.tsx` (`TABS`, `detalhe`, `Panel`). Não edite testes; não rode npm nem npx.

1. **graph-layout.ts**: exporte `reenquadra(positions, width, height, heights, escolhido: number | null)` que devolve `{ x, y, zoom }`:
   - `abertura = openView(...)`; sem `escolhido` ou com um id que não está em `positions`, devolve `abertura`;
   - se `abertura.zoom >= MIN_ZOOM` e todo nó cai inteiro dentro de `[0,width] x [0,height]` com essa abertura (x = p.x·zoom + x, largura `CARD_W`·zoom, altura `heights.get(id) ?? DEFAULT_H`·zoom), devolve `abertura`;
   - senão enquadra a caixa que envolve o supervisor (`layer === 1`) e o escolhido: `zoom = min(1, (width − 2·PAD)/larguraDaCaixa, (height − 2·PAD)/alturaDaCaixa)`, centrada na área; se esse zoom ficar abaixo de `MIN_ZOOM`, enquadra só o escolhido, centrado, com o mesmo cálculo.
2. **RunTabs.tsx**: o tipo de `Panel` ganha `agente?: string | null` e o painel ativo recebe `agente={detalhe?.agente ?? null}` (o agente aberto no detalhe; `grupo:...` é uma lista de grupo).
3. **Graph.tsx**:
   - a função recebe `agente`; `escolhido` é o número do agente quando `agente` é só dígitos, senão `null` (lista de grupo e nada aberto);
   - um efeito (depois da primeira abertura enquadrada, `enquadradaEm.current === instancia`) reenquadra com `instancia.setViewport(reenquadra(graph.nodes, área.clientWidth, área.clientHeight, heights, escolhido))` quando `escolhido` muda (abrir, trocar, fechar) e quando a janela muda (`resize`); abrir a lista do grupo (`escolhido` segue `null`) não chama `setViewport`;
   - a largura da área muda na hora e a altura um instante depois (a caixa mede a altura do que está acima dela): use um `ResizeObserver` na `.grafo-area` que reenquadra a cada mudança de tamanho enquanto o gatilho está armado (armado por 500 ms depois de uma mudança de `escolhido` ou de um `resize`, e sempre que `escolhido !== null`); fora disso o observador não faz nada, para a lista de grupo e o zoom manual ficarem como estão;
   - o `ResizeObserver` é desconectado e criado de novo quando `escolhido` muda (o efeito depende de `[instancia, escolhido]`): a primeira notificação de um observador novo chega já com o tamanho do layout assentado;
   - cada notificação que reenquadra rearma o gatilho (mais 500 ms), e o efeito de mudança de `escolhido` agenda um segundo reenquadramento com `window.setTimeout(..., 250)`, cancelado no cleanup;
   - os valores lidos nos efeitos (`graph`, `heights`, `escolhido`) vêm de uma `ref` atualizada a cada render; o cleanup cancela o frame, o timeout e desconecta o observador.
4. Não mude `openView`, o layout nem o estilo dos nós.

## Pedido do dono

"Ao abrir e fechar o detalhe, e ao mudar o tamanho da janela, o grafo reenquadra" "se todos os nós cabem com tamanho × zoom ≥ 12 px, mostra todos" "centra no nó escolhido, que fica inteiro" "ao fechar o detalhe, o enquadramento volta ao da abertura (mesmo transform, ±1 px)"

## Behavior

- **B-1** [pedido: "centra no nó escolhido, que fica inteiro"] — THEN a 1440x900 com o detalhe aberto num worker, o nó escolhido e o supervisor ficam inteiros dentro da caixa e todo texto do grafo tem tamanho × zoom ≥ 12 px (R-1).
- **B-2** [pedido: "ao fechar o detalhe, o enquadramento volta ao da abertura (mesmo transform, ±1 px)"] — THEN depois de Esc o transform volta ao da abertura, ±1 px (R-2).
- **B-3** [pedido: "se todos os nós cabem com tamanho × zoom ≥ 12 px, mostra todos"] — THEN numa árvore pequena o detalhe aberto mostra todos os nós inteiros (R-3).
- **B-4** [pedido: "ao mudar o tamanho da janela, o grafo reenquadra"] — THEN ao mudar a janela, sem detalhe todos os nós ficam inteiros; com detalhe, o escolhido e o supervisor (R-4).
- **B-5** [pedido: "ao mudar o tamanho da janela, o grafo reenquadra"] — THEN abrir a lista de um grupo continua sem mudar o transform (grupo-lista G-2) e a abertura a 1280x720 continua com todos os nós inteiros (cabecalho-compacto).

## Testes por comportamento

Base (mensagem medida em 29769d5, 1440x900): R-1 `expect(received).toEqual(expected)` com `[true, true]` esperado e o escolhido ou o supervisor fora da caixa; R-2 `expect(received).toBe(expected)`, Expected true, Received false (o transform nunca muda ao abrir o detalhe); R-3 Expected 5, Received 2 (nós inteiros na caixa); R-4 Expected 8, Received 4 (depois de mudar a janela para 1280x720). R-2 repetido 20 vezes (eval_2) falha na base. Verdes no protótipo: grafo-reenquadra (4), R-2 20 de 20, grupo-lista, cabecalho-compacto, grafo-abertura, grafo-enquadramento, grafo-zoom.

Migração dos e2e antigos: o protótipo não achou e2e que contradiga a folha; `grupo-lista` G-7 (corrida: lia as linhas antes de elas existirem) passa a esperar as 8 linhas, e `grafo-reenquadra` R-2 já nasce com a abertura refeita por "Ir ao supervisor" (ambos no patch de testes).

## Bordas

- entrada: árvore com sub-workers mais larga que a caixa com o detalhe aberto (tests/e2e/grafo-reenquadra.spec.ts)
- legado: abrir a lista do grupo não muda o transform (tests/e2e/grupo-lista.spec.ts)
- colisao: n/a — só enquadramento
- tempo: n/a — sem E/S nova
- falha: n/a — sem E/S nova
- real: tests/e2e/grafo-reenquadra.spec.ts

## Rótulos

- graph
- node

## Success Criteria

```bash
eval_1() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run typecheck && npm run build && test -f tests/e2e/grafo-reenquadra.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-reenquadra.spec.ts tests/e2e/grupo-lista.spec.ts tests/e2e/cabecalho-compacto.spec.ts tests/e2e/grafo-enquadramento.spec.ts tests/e2e/grafo-abertura.spec.ts --max-failures=3; }
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && test -f tests/e2e/grafo-reenquadra.spec.ts && flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/grafo-reenquadra.spec.ts -g "R-2" --repeat-each=20 --max-failures=1; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: eval_1
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 240
  - id: eval_2
    description: eval_2
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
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
- Não reenquadre ao abrir a lista de um grupo.

## Do-Not-Touch

- tests/
- src/server
- src/middleware.ts
- .cvg/
- factory/

## Open Questions

(none)

