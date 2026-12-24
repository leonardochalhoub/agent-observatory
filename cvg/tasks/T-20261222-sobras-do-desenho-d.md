---
id: T-20261222-sobras-do-desenho-d
title: "Sobras do desenho: a página cabe, aviso de cartões fora da vista e quem trabalhou sem equipe"
titulo: "Sobras do desenho"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Graph.tsx
  - src/lib/graph-layout.ts
  - src/components/tentativas.css
  - src/app/globals.css
  - src/app/tarefas/[numero]/tarefa.css
  - src/i18n/principal.json
creates_paths:
  - tests/unit/sobras-do-desenho.spec.ts
  - tests/e2e/sobras-do-desenho.spec.ts
source_note: "F18a sobras-do-desenho"
created: 2026-12-24T15:07:47Z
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
execution_backend: any
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-24T16:48:10Z
evidence_refs: []

tests:
  paths:
    - tests/unit/sobras-do-desenho.spec.ts
    - tests/e2e/sobras-do-desenho.spec.ts
signed_off: true
signed_off_by: supervisor:Catarina
signed_off_at: 2026-12-24T16:25:34Z
signed_off_sig: hmac-sha256-v3:705d1b9b:d619f76506fc4d881a09dd6d96599ff9c9b9375754199eddfba4ff1b7f2edd40
accepted_tier: 1
accepted_attempt_id: cc03082a-c403-4a35-b5cf-06391e5b627e
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:d619f76506fc4d881a09dd6d96599ff9c9b9375754199eddfba4ff1b7f2edd40
acceptance_record_digest: sha256:12a791cfbc7a07e00ec9ef0ef09123c928c87492922f58652864bf3ca4a2413c
---
Papel: worker Bento | especialista-telas.

# Sobras do desenho: a página cabe, o desenho diz o que está fora da vista e o cartão diz quem trabalhou sem equipe

> **Why:** com o painel aberto a página passava da janela, cartões sumiam sem aviso e o SUPERVISOR sozinho não se explicava.

## Pedido do dono
"essa está com problema" e "essa também só o supervisor". O que falta: "Com o painel aberto, a página da tarefa cabe na janela; o desenho diz quantos cartões estão fora da vista; e quem trabalhou sem equipe diz isso no cartão."

## Goal
R-23 a R-28: "Com o painel aberto, a página da tarefa cabe na janela; o desenho diz quantos cartões estão fora da vista; e quem trabalhou sem equipe diz isso no cartão." Não muda servidor, banco nem contas. Os testes já estão no worktree: não os edite.

## Context
Nomes: `card(n)`, `Arvore`, `abrirNo`, `ajusta` em `src/components/Graph.tsx`; `openView`, `reenquadra`, `CARD_W` em `src/lib/graph-layout.ts`. Funções puras novas em `graph-layout.ts` (os testes de unidade dizem a assinatura). O aviso fica em `Graph.tsx`.

1. **A página que passava 16 px (R-23).** A causa não é a barra: com o painel aberto, a coluna da esquerda estreita, as fichas quebram em duas linhas e empurram a caixa, que está no piso (`PISO`, em `tarefa-cabe.ts`). De 900 a 1271 px, as fichas passam a ocupar as duas colunas e o painel começa embaixo delas. Só CSS, em `tarefa.css`.
2. **A barra (R-24).** "Mais", `barra-resto` e `data-mais` já existem (anexo L). A regra passa a depender da largura da **caixa**: `.graph` vira contêiner, e abaixo de 820 px vale o "Mais". Os botões somam 759 px sem os vãos. A conta da legenda em `ajusta` já ignora o que está escondido; o que muda é a borda direita dela, porque "Baixar imagem" saiu da linha.
3. **O aviso (R-25).** Componente filho do `<ReactFlow>`, para ler `transform`, `width`, `height` e as posições pelo `useStore`, com seletor que devolve texto simples (`"10|dir"`), e assim só desenha de novo quando muda. Duas funções puras em `graph-layout.ts`: `foraDaVista(cartoes, vista)`, que conta os cartões com o centro fora, e `cantoLivre(cartoes, vista, aviso)`, que devolve o primeiro canto em que o aviso (232 × 24, a 8 px da borda) não encosta em cartão, nesta ordem: `alto-dir`, `alto-esq` (a 28 px do alto, embaixo do selo do React Flow), `base-dir`, `base-esq`; sem canto livre, `alto-dir`. `<p className="graph-fora" data-canto={canto}>`, sem `aria-live`. A imagem baixada não leva o aviso, e o celular também não: lá já existe a dica.
4. **A letra ao abrir o painel (R-26).** Em `reenquadra`, quando só o escolhido cabe, o zoom é o menor entre o da conta e o de `abertura.zoom`. Em `openView`, com um cartão só no desenho, o zoom vai até 0,8, e não até 1.
5. **Quem trabalhou sem equipe (R-27 e R-28).** Em `card(n)`, logo depois de `node-estado`, `<div data-testid="node-equipe" className="selo-warn">`. Só na raiz da árvore, sem nenhuma aresta `spawn` saindo dela: `papel === "supervisor"` e situação `andamento`, `esperando`, `ocioso` ou `criado` dá "ainda sem WORKER"; as outras situações dão "fez tudo sozinho, sem WORKER". Raiz com `papel` diferente de `supervisor` e `cwd` com `cvg-wt-` dá "sem SUPERVISOR registrado". Na lista do celular (`Arvore`), o mesmo texto vai depois da situação.

## Onde vai o CSS (vale letra por letra)
- O bloco `@media (min-width: 900px) and (max-width: 1271px)` vai em `src/app/tarefas/[numero]/tarefa.css`, logo depois da grade de `.tarefa-corpo.com-detalhe` (o `@media` que a abre no começo do arquivo), com o comentário dele.
- O título sem anel e o selo do React Flow vão no fim de `src/app/globals.css`.
- O resto vai no fim de `src/components/tentativas.css`.
Não mexa em `page.tsx`. O seletor do `useStore` devolve texto simples, nunca objeto novo.

```css
/* A barra do desenho em uma linha quando a caixa é estreita (painel aberto): o resto atrás de "Mais" */
.graph { container: desenho / inline-size; }
@container desenho (max-width: 819px) {
  .graph-bar .barra-mais { display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
  .barra-mais::after { content: "▾"; transition: transform 120ms; }
  .barra-mais[aria-expanded="true"]::after { transform: rotate(180deg); }
  .graph-bar:not([data-mais]) :is(.barra-resto, .workers-toggle, .baixar) { display: none; }
}
@media (min-width: 900px) and (pointer: coarse) {
  .graph-bar button { min-height: 44px; }
}
/* Cartões fora da vista: quantos, no canto que estiver vazio (cantoLivre) */
.graph-fora { position: absolute; top: 8px; right: 8px; z-index: 5; margin: 0; padding: 3px 10px; border: 1px solid var(--color-control-border); border-radius: 12px; background: var(--color-subtle); color: var(--color-body); font-size: 12px; line-height: 16px; white-space: nowrap; pointer-events: none; }
.graph-fora[data-canto="alto-esq"] { top: 28px; right: auto; left: 8px; }
.graph-fora[data-canto="base-dir"] { top: auto; bottom: 8px; }
.graph-fora[data-canto="base-esq"] { top: auto; bottom: 8px; right: auto; left: 8px; }
@media (max-width: 899px) { .graph-fora { display: none; } }
/* Título que só recebe o foco por programa: não é botão, não ganha anel */
:is(h2, h3)[tabindex="-1"]:focus-visible { outline: none; }
/* Entre 900 e 1271 px, com o painel aberto, a linha de fichas ocupa a largura toda e o painel começa embaixo dela */
@media (min-width: 900px) and (max-width: 1271px) {
  .tarefa-cabe .tarefa-corpo.com-detalhe { row-gap: 0; }
  .tarefa-corpo.com-detalhe .tarefa-centro { display: contents; }
  .tarefa-corpo.com-detalhe .tarefa-faixa-linha { grid-column: 1 / -1; }
  .tarefa-corpo.com-detalhe .tarefa-aba { grid-column: 1; grid-row: 2; min-width: 0; }
  .tarefa-cabe .tarefa-corpo.com-detalhe .tarefa-painel { grid-column: 2; grid-row: 2; margin-top: 0; }
}
/* A legenda na barra encosta na borda quando "Baixar imagem" está dentro de "Mais" */
@container desenho (max-width: 819px) {
  .tarefa-cabe .graph-bar:not([data-mais]) ~ .legenda[data-lugar="barra"] { right: 10px; }
  /* com "Mais" aberto a barra tem duas linhas: a legenda sai para não cobrir botão (R-24) */
  .tarefa-cabe .graph-bar[data-mais] ~ .legenda[data-lugar="barra"] { display: none; }
}
/* O selo do React Flow, da mesma cor nos dois temas */
.react-flow__attribution { background: var(--color-subtle); }
.react-flow__attribution a { color: var(--color-muted); }
```


## Textos (`src/i18n/principal.json`, `"PT": ["ES", "EN"]`)
| PT-BR | ES-ES | EN-US |
|---|---|---|
| Mais 1 cartão: arraste o desenho | 1 tarjeta más: arrastra el dibujo | 1 more card: drag the diagram |
| Mais {n} cartões: arraste o desenho | {n} tarjetas más: arrastra el dibujo | {n} more cards: drag the diagram |
| fez tudo sozinho, sem WORKER | hizo todo solo, sin WORKER | did it all alone, no WORKER |
| ainda sem WORKER | aún sin WORKER | no WORKER yet |
| sem SUPERVISOR registrado | sin SUPERVISOR registrado | no SUPERVISOR on record |


## Assinaturas (os testes de unidade as usam)
`foraDaVista(cartoes: {x,y,w,h}[], vista: {x,y,zoom,width,height}): number` e `cantoLivre(cartoes, vista, aviso: {w,h}): "alto-dir" | "alto-esq" | "base-dir" | "base-esq"`. Cartões em coordenadas do desenho; tela = desenho × zoom + x. O seletor do `useStore` devolve `"n|canto"`. `.graph` já está em `src/app/globals.css`.

## Arquivos (6, fora de tests/)
`src/components/Graph.tsx`, `src/lib/graph-layout.ts`, `src/components/tentativas.css`, `src/app/globals.css`, `src/app/tarefas/[numero]/tarefa.css`, `src/i18n/principal.json`.

## Testes (já escritos)
- `tests/unit/sobras-do-desenho.spec.ts`: `foraDaVista`, `cantoLivre`, zoom.
- `tests/e2e/sobras-do-desenho.spec.ts` (cena em `tests/e2e/desenho-cena.ts`): A-16 a A-19.
- Antigos ajustados: `tests/unit/graph-layout.spec.ts` (um cartão: zoom 0,8), `grafo-um-no` e `grafo-reenquadra` (caso novo do 0,8).

## Behavior
- **B-1** — GIVEN 16 WORKERS e o painel aberto WHEN a janela tem 900, 984, 1200 ou 1272 px THEN a página não rola e a 984 e 1200 as fichas ficam em uma linha [pedido: "a página da tarefa cabe na janela"]
- **B-2** — GIVEN o painel aberto a 984 e 1200 WHEN o desenho abre THEN a barra mostra "+", "−", "Pausar movimento" e "Mais" em uma linha, sem a legenda encostar; a 1272 fica como está [pedido: "a página da tarefa cabe na janela"]
- **B-3** — GIVEN cartões fora da vista WHEN o desenho é mostrado ou arrastado THEN o aviso diz quantos, num canto sem cartão, deixa o clique passar e some quando todos aparecem [pedido: "o desenho diz quantos cartões estão fora da vista"]
- **B-4** — GIVEN o painel de um WORKER aberto, ou um cartão só WHEN o desenho reenquadra THEN a letra não cresce (um cartão: zoom até 0,8) e o título do painel não ganha contorno [pedido: "o desenho diz quantos cartões estão fora da vista"]
- **B-5** — GIVEN um SUPERVISOR sem WORKER, ou um WORKER da Factory sem SUPERVISOR WHEN o cartão é mostrado THEN ele diz isso nos três idiomas; com equipe ou numa conversa comum, nada [pedido: "quem trabalhou sem equipe diz isso no cartão"]

## Bordas
- entrada: 0, 1 e 16 WORKERS; janela de 300 a 1272 px (tests/unit/sobras-do-desenho.spec.ts, tests/e2e/sobras-do-desenho.spec.ts)
- legado: um cartão só ampliado até 1 passa a 0,8 (tests/unit/graph-layout.spec.ts)
- colisao: aviso contra cartões e barra contra legenda (tests/e2e/sobras-do-desenho.spec.ts)
- tempo: o aviso muda ao arrastar, sem redesenhar a cada quadro (tests/e2e/sobras-do-desenho.spec.ts)
- falha: n/a — a folha não lê dado novo nem chama o servidor
- real: n/a — a conferência com as tarefas reais é visual, na prévia, fora do repositório

## Success Criteria

```bash
# eval_1: tipos, unidade e idioma, sem tela (até 2 min)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && {
    timeout 120 bash -c '
      npm run typecheck &&
      npx vitest run tests/unit/sobras-do-desenho.spec.ts --maxWorkers=2 &&
      npx vitest run tests/unit/graph-layout.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts --maxWorkers=2'; } 2>&1 | tail -40
}

# eval_2: tela. Passa de 3 min porque são 26 casos novos que abrem a página (perto de 9 s cada com a máquina cheia): um limite de 200 s matou a rodada no 19º caso. Build fora da trava; a trava só em volta do Playwright
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build > /tmp/obs168-f5-build.log 2>&1 || { tail -40 /tmp/obs168-f5-build.log; return 1; }
  flock /tmp/agent-observatory-e2e.lock timeout 420 npx playwright test tests/e2e/sobras-do-desenho.spec.ts 2>&1 | tail -40 &&
  flock /tmp/agent-observatory-e2e.lock timeout 300 npx playwright test tests/e2e/desenho-em-cada-tela.spec.ts tests/e2e/tarefa-cabe.spec.ts tests/e2e/grafo-um-no.spec.ts tests/e2e/grafo-reenquadra.spec.ts tests/e2e/grafo-abertura.spec.ts tests/e2e/imagem-arquitetura.spec.ts -g "A-11|A-12:|A-13|A-15b|CB-1|CB-3|CB-4|CB-5:|um cartão só|R-1|R-3|abre no supervisor|IA-1|IA-2" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, funções puras, layout, idioma e static"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "tela: sobras-do-desenho.spec.ts (A-16 a A-19) e os casos antigos que abrem o que muda"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 500

retry_policy:
  max_iterations: 5
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## NOTAS: o laço começa em Sonnet 5.6 medium: medida em pixel e enquadramento

## Papéis
- supervisor: Catarina | agentspec:architect:genai-architect
- worker: Bento | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
