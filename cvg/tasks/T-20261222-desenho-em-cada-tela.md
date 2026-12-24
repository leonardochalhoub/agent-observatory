---
id: T-20261222-desenho-em-cada-tela
title: "O desenho se ajusta a cada tela"
titulo: "Desenho em cada tela"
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
  - tests/e2e/app.ts
  - tests/e2e/cartao-das-tentativas.spec.ts
  - tests/e2e/grafo-390.spec.ts
  - tests/e2e/grupo-lista.spec.ts
  - tests/e2e/workers-um-a-um.spec.ts
  - tests/e2e/desenho-em-cada-tela.spec.ts
  - tests/unit/desenho-em-cada-tela.spec.ts
  - src/components/Graph.tsx
  - src/components/Tentativas.tsx
  - src/components/tentativas.css
  - src/lib/graph-layout.ts
  - src/i18n/principal.json
creates_paths: []
source_note: "F18a desenho-em-cada-tela"
created: 2026-12-24T13:18:26Z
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
accepted_at: 2026-12-24T13:55:23Z
evidence_refs: []

tests:
  paths:
    - tests/unit/desenho-em-cada-tela.spec.ts
    - tests/e2e/desenho-em-cada-tela.spec.ts
signed_off: true
signed_off_by: supervisor:Cecília
signed_off_at: 2026-12-24T13:40:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:1ee78689add2b9cc4427d77ab2b996a627f47e073a28ba213c6065aa2a67d177
accepted_tier: 1
accepted_attempt_id: 3bcddbe1-61fe-4dcb-b630-a4bfb74b4dbe
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:1ee78689add2b9cc4427d77ab2b996a627f47e073a28ba213c6065aa2a67d177
acceptance_record_digest: sha256:684951c02016a4feff618d759c4b0590dea319c5b3769d9eca01e450c2b1006a
---
Papel: worker Duda | especialista-telas.

# O desenho cabe em cada tela: legenda, cartões por fileira, lista e barra do celular

> **Why:** o desenho com muitos WORKERS tem de ser lido e usado no computador e no celular, sem nada coberto ou cortado.

## Pedido do dono
"No desenho, cada trabalho aparece uma vez, com a situação de agora, e as tentativas de antes ficam a um clique."

## Goal
R-18 a R-22: a legenda não cobre botão; de 900 px para cima a fileira só tem cartões inteiros (até seis); a lista das anteriores deixa o SUPERVISOR à vista e mostra que há mais; no celular ela tem "Fechar" e a barra cabe em uma linha com "Mais". Não muda servidor, banco, contas nem a regra das tentativas. Os testes já estão no worktree: não os edite.

## Context
1. **Legenda.** `src/components/Graph.tsx`, `useLayoutEffect` com `ajusta`: o `ResizeObserver` passa a observar também `box.current` (abrir o painel só estreita essa caixa). `ajusta` muda a altura da caixa: com a mesma largura o resultado é o mesmo, então não há volta sem fim. Na soma `usado` e em `gaps`, conte só os filhos da barra que estão desenhados (`el.getClientRects().length > 0`): a `.graph-dica`, escondida no computador, não pode somar um vão de 12 px.
2. **Fileira.** Em `src/lib/graph-layout.ts`, função pura nova:
```ts
/** Cartões inteiros por fileira no zoom menor, pela largura da janela (900 px ou mais): entre 2 e 6. */
export function porFileiraDaJanela(janela: number): number
// Math.min(PER_ROW, Math.max(2, Math.floor((janela - 52 - CARD_W * MIN_ZOOM) / (GAP_X * MIN_ZOOM)) + 1))
```
Em `Graph.tsx`: estado `porFileira` (valor inicial como o de `vao`), atualizado no mesmo `ajustaEstreito` do resize; quando muda, `fixas.current = null`; `build` recebe o número, passa `estreito ? 2 : porFileira` a `layoutGraph` e o `useMemo` o tem nas dependências. Usa `window.innerWidth`, nunca a largura da caixa. A fileira de JUÍZES não muda: em `layoutGraph`, `const perRow = porFileira === undefined || (l === 0 && porFileira > 2) ? base : Math.min(porFileira, base);`. O `layoutGraph` da lista do celular (`todos`) fica como está.
3. **Lado da lista.** `src/components/Tentativas.tsx`, `posiciona`: o SUPERVISOR é `faixa.current.closest(".grafo-area")!.querySelector(".rotulo-supervisor")?.closest(".react-flow__node")`. Com `topo` e `h` já calculados: `dir = c.right + 8`, `esq = c.left - 8 - w`; `cobre(x)` é a interseção do retângulo (x, topo, w, h) com o do SUPERVISOR (sem SUPERVISOR, falso); `cabeD = dir + w <= a.right - 8`, `cabeE = esq >= a.left + 8`; lado = `cabeD && !(cobre(dir) && cabeE && !cobre(esq))` ? direita : `cabeE` ? esquerda : direita.
4. **Fim da lista.** `data-resta` (atributo vazio, `el.toggleAttribute`) na `.tent-lista` quando `scrollHeight - clientHeight - scrollTop > 1` em `.tent-itens`: medido em `posiciona` (também antes do `return` de menos de 900 px) e a cada rolagem (`onScrollCapture` na lista: scroll não sobe).
5. **Folha do celular.** Dentro da `.tent-lista`, antes das linhas (no mesmo bloco condicional): `<div className="tent-topo"><span>{t("Tentativas anteriores")}</span><button type="button" className="tent-fechar">{t("Fechar")}</button></div>`. O botão chama `hidePopover()` da lista; o foco volta à faixa como no Esc. As duas frases já têm tradução.
6. **Barra do celular.** `Graph.tsx`, dentro de `graph-controls`, depois de "Pausar movimento": `<button type="button" className="barra-mais" aria-expanded={mais} onClick={...}>{t("Mais")}</button>` (estado `mais`); "Centralizar tudo" e "Ir ao supervisor" ganham `className="barra-resto"`; a `.graph-bar` ganha `data-mais={mais ? "" : undefined}`. A seta é do CSS. Último filho da `.graph-bar`: `<p className="graph-dica">{t("Arraste o desenho para ver o resto.")}</p>`. A imagem baixada não leva "Mais" nem a dica. Em `src/i18n/principal.json`:
```json
"Mais": ["Más", "More"],
"Arraste o desenho para ver o resto.": ["Arrastra el dibujo para ver el resto.", "Drag the diagram to see the rest."]
```
`BaixarImagem` já usa a classe `baixar` e o botão dos workers a `workers-toggle`. `.despacho-corpo` é da página da tarefa.

## CSS (vale letra por letra; cole no fim de `src/components/tentativas.css`, menos a parte de cada seletor que o código já tiver)
```css
/* Celular: a barra do desenho em uma linha; "Mais" mostra o resto embaixo. Alvo de 44 px */
.barra-mais, .graph-dica { display: none; }
@media (max-width: 899px) {
  .graph-bar { gap: 8px; padding: 8px; }
  .graph-bar [data-testid="graph-controls"] { display: contents; }
  .graph-bar button { flex: 1 1 auto; min-height: 44px; padding-inline: 10px; }
  .graph-bar :is([aria-label="Aproximar"], [aria-label="Afastar"]) { flex: 0 0 44px; padding: 0; }
  .graph-bar .barra-mais { display: inline-flex; align-items: center; justify-content: center; gap: 6px; flex: 0 0 auto; }
  .barra-mais::after { content: "▾"; transition: transform 120ms; }
  .barra-mais[aria-expanded="true"]::after { transform: rotate(180deg); }
  .graph-bar:not([data-mais]) :is(.barra-resto, .workers-toggle, .baixar) { display: none; }
  .graph-bar[data-mais] :is(.barra-resto, .workers-toggle, .baixar) { flex: 1 1 calc(50% - 4px); padding-inline: 6px; }
  .graph-dica { display: block; flex: 1 0 100%; margin: 0; font-size: 12px; line-height: 16px; color: var(--color-muted); }
  /* "Abrir o grafo" é o cabeçalho do quadro; o desenho não tem uma segunda caixa dentro dele */
  .despacho-corpo > .abrir-grafo { display: flex; align-items: center; width: 100%; min-height: 44px; margin: 0; padding: 0 12px; border: 0; border-radius: 0; background: none; font-weight: 600; }
  .despacho-corpo .graph { border-width: 1px 0 0; border-radius: 0; }
}
/* A lista das anteriores: quando sobra linha embaixo (data-resta), o texto se apaga nos últimos 32 px; no fim da lista, não */
.tent-lista[data-resta] .tent-itens { mask-image: linear-gradient(to top, transparent, #000 32px); }
.tent-itens { scroll-padding-bottom: 40px; } /* a linha que recebe o foco sobe para fora do trecho apagado */
.tent-item:last-child { border-bottom: 0; }
.tent-topo { display: none; }
@media (max-width: 899px) {
  .tent-lista { height: auto; max-height: 85vh; }
  .tent-topo { display: flex; align-items: center; justify-content: space-between; flex: none; padding-left: 10px; border-bottom: 1px solid var(--color-border); color: var(--color-ink); font-weight: 600; }
  .tent-fechar { min-width: 44px; min-height: 44px; padding: 0 12px; border: 0; background: none; color: var(--color-ink); font-weight: 400; text-decoration: underline; }
}
/* 360 px de largura: a primeira linha continua uma só */
@media (max-width: 379px) {
  .graph-bar { gap: 6px; }
  .graph-bar [data-testid="graph-controls"] button { padding-inline: 5px; }
}
```

## Arquivos (5, fora de tests/)
Todo o CSS do anexo L vai, inteiro e na ordem, no fim de `src/components/tentativas.css` (carrega depois de globals.css, e por isso vence).
`src/components/Graph.tsx`, `src/components/Tentativas.tsx`, `src/components/tentativas.css`, `src/lib/graph-layout.ts`, `src/i18n/principal.json`.

## Testes (já escritos)
- `tests/unit/desenho-em-cada-tela.spec.ts`: `porFileiraDaJanela`.
- `tests/e2e/desenho-em-cada-tela.spec.ts`: A-11 a A-15, cena de 16 WORKERS inventada.
- Antigos ajustados: `tests/e2e/app.ts` (`recolher` abre "Mais"), `grafo-390` T-2, `grupo-lista` G-6, `workers-um-a-um` WU-5, `cartao-das-tentativas` A-4 (espera `aria-expanded="false"` depois de fechar).

## Behavior
- **B-1** — GIVEN 1272 × 649 com 16 WORKERS WHEN o painel de um agente abre e depois fecha THEN nenhum botão da barra fica cortado ou coberto e, fechado, a legenda volta à barra [pedido: "cada trabalho aparece uma vez"]
- **B-2** — GIVEN 16 WORKERS a 900, 984, 1200 e 1272 px WHEN o desenho abre THEN há 4, 5, 6 e 6 por fileira, nenhum cortado dos lados, e abrir o painel não os muda de lugar [pedido: "cada trabalho aparece uma vez"]
- **B-3** — GIVEN 1272 × 649 e 984 × 662 na página da tarefa WHEN a lista está fechada ou aberta THEN a página não rola [pedido: "as tentativas de antes ficam a um clique"]
- **B-4** — GIVEN a lista do 3º e do 4º cartão a 1272 WHEN abre THEN a do 3º fica à esquerda com o SUPERVISOR inteiro, a do 4º à direita; com linha escondida os últimos 32 px se apagam, no fim não, e a linha em foco por Tab nunca fica no apagado [pedido: "as tentativas de antes ficam a um clique"]
- **B-5** — GIVEN 390 px e quatro anteriores WHEN a lista abre THEN tem a altura do conteúdo (máximo 85%), e "Fechar" (44 × 44), Esc e toque fora a fecham com o foco de volta na faixa [pedido: "as tentativas de antes ficam a um clique"]
- **B-6** — GIVEN 360 e 390 px WHEN o desenho abre THEN "+", "−", "Pausar movimento" e "Mais" ficam em uma linha; "Mais" abre e fecha os outros quatro; todos com 44 px; "Abrir o grafo" sem caixa dentro de caixa; sem rolagem lateral; a dica aparece nos três idiomas; a 984 e 1272 a barra fica como está [pedido: "No desenho, cada trabalho aparece uma vez"]

## Bordas
- entrada: 16 WORKERS, doze tentativas com a lista rolando, janela de 300 a 2560 px (tests/unit/desenho-em-cada-tela.spec.ts, tests/e2e/desenho-em-cada-tela.spec.ts)
- legado: botão dos workers e "Centralizar tudo" atrás de "Mais" nos testes antigos de 390 (tests/e2e/app.ts, grafo-390, grupo-lista, workers-um-a-um)
- colisao: lista contra o cartão do SUPERVISOR e barra contra a legenda (tests/e2e/desenho-em-cada-tela.spec.ts)
- tempo: o foco volta antes de o evento "toggle" atualizar o estado; o teste espera `aria-expanded` (tests/e2e/cartao-das-tentativas.spec.ts)
- falha: n/a — a folha não lê dado novo nem chama o servidor
- real: n/a — a conferência com as tarefas reais é visual e de contagem, fora do repositório, depois da entrega

## Success Criteria

```bash
# eval_1: tipos, unidade e idioma, sem tela (até 2 min)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && {
    timeout 120 bash -c '
      npm run typecheck &&
      npx vitest run tests/unit/desenho-em-cada-tela.spec.ts --maxWorkers=2 &&
      npx vitest run tests/unit/graph-layout.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts --maxWorkers=2'; } 2>&1 | tail -40
}

# eval_2: tela (até 3 min de navegador). Build fora da trava; a trava só em volta do Playwright
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build > /tmp/obs168-f4-build.log 2>&1 || { tail -40 /tmp/obs168-f4-build.log; return 1; }
  flock /tmp/agent-observatory-e2e.lock timeout 180 npx playwright test tests/e2e/desenho-em-cada-tela.spec.ts 2>&1 | tail -40 &&
  flock /tmp/agent-observatory-e2e.lock timeout 120 npx playwright test tests/e2e/cartao-das-tentativas.spec.ts tests/e2e/tarefa-cabe.spec.ts tests/e2e/grafo-390.spec.ts tests/e2e/grupo-lista.spec.ts tests/e2e/workers-um-a-um.spec.ts -g "A-4:|A-4c|A-5|A-8|A-9|A-11|CB-1|CB-3|CB-4:|CB-5:|T-2|G-6|WU-5" 2>&1 | tail -40 &&
  flock /tmp/agent-observatory-e2e.lock timeout 90 npx playwright test tests/e2e/cartao-das-tentativas.spec.ts -g "A-4:" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, porFileiraDaJanela, layout, idioma e static"
    runnable: bash
    check_type: deterministic
    verifies: [B-2]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "tela: desenho-em-cada-tela.spec.ts (A-11 a A-15) e os casos antigos que abrem o que muda"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 240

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

## NOTAS: o laço começa em Sonnet 5.6 medium: quatro lugares da tela

## Papéis
- supervisor: Cecília | agentspec:architect:genai-architect
- worker: Duda | especialista-telas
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
