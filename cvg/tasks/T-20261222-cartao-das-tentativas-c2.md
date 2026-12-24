---
id: T-20261222-cartao-das-tentativas-c2
title: "O cartão das tentativas, com a faixa e a lista ao lado"
titulo: "O cartão das tentativas"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Graph.tsx
  - src/components/Detail.tsx
  - src/components/foto.ts
  - src/components/foto.css
  - src/app/globals.css
  - src/i18n/principal.json
  - src/lib/caixa.ts
  - src/lib/graph-layout.ts
creates_paths:
  - src/components/Tentativas.tsx
  - src/components/tentativas.css
source_note: "F18a cartao-das-tentativas"
created: 2026-12-24T11:45:33Z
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
accepted_at: 2026-12-24T12:51:42Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Cecília
signed_off_at: 2026-12-24T12:35:51Z
signed_off_sig: hmac-sha256-v3:705d1b9b:aac2a172435e0993600572bfacac2346ce05ea8559e543dacbc1a66b4b4cda75
accepted_tier: 1
accepted_attempt_id: 5b53667f-b1b4-4afb-956a-5fff8d31171d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:aac2a172435e0993600572bfacac2346ce05ea8559e543dacbc1a66b4b4cda75
acceptance_record_digest: sha256:66dc8452643118087ac7831eb85150ed1c4446c507c46313dc81cd86af6666fd
---
Papel: worker Duda | especialista-telas.

# O cartão das tentativas: uma caixa por trabalho, a faixa e a lista

> **Why:** o desenho mostra cada trabalho uma vez, com a situação de agora; as tentativas de antes ficam a um clique (faixa, lista, painel, celular e imagem).

## Pedido do dono
"No desenho, cada trabalho aparece uma vez, com a situação de agora, e as tentativas de antes ficam a um clique."

## Ciclo anterior

- causa: testes de tela assinados sem passar contra um codigo
- correcao: testes corrigidos e conferidos com o codigo do laco; o codigo guardado volta
- skill: factory-licoes

## Goal
Na tela da execução e na da tarefa, cada trabalho com mais de uma tentativa vira um cartão só, usando `juntaTentativas` da folha 1 (`src/lib/tentativas.ts`): situação e cor da última tentativa, "5ª tentativa", custo "no total", pilha atrás do cartão, faixa "4 antes desta" que abre a lista das anteriores ao lado do cartão (popover), o cartão que continuou em outro SUPERVISOR, painel por tentativa, lista de texto no celular e a imagem baixada com o mesmo desenho. Não muda servidor, banco nem contas.

## Context
Estado de hoje, lido no código (a folha 2 parte dele; a folha 1 já tem de estar mergeada no worktree):
- `src/components/Graph.tsx`: `tentativas(tree.nodes, tree.edges)` vem de `@/lib/caixa` (linha 10 e 135); o cartão é `card()` (linhas 151-190), com `node-tentativa` (linha 170); `build()` (linha 127) monta `agrupar`, `layoutGraph`, `Arvore`, `equipe` e o balão a partir de `tree` cru; `Arvore` (linha 276) é a lista de texto; `Graph` (linha 329) guarda `sobre` (balão) e `recolhidos`; a foto é `fotoDaExecucao` (linha 552) e `data-workers` vem de `equipe` (linha 609); o balão é `{sobreNo && sobreDe && <Balao/>}` (linha 696).
- `src/components/Detail.tsx`: `Grupo` usa `agrupar(tree)` (linha 243); `DetalheAgente` (linha 278) usa a árvore crua.
- `src/components/foto.ts`: a linha "Equipe" conta `equipe.workers` (linha 94) e a imagem lê `data-workers`.
- `src/lib/caixa.ts`: `tentativas()` sai nesta folha; `estadoDaCaixa` fica.
- `src/components/SeletorSupervisor.tsx`: é o modelo do jeito da lista (posição em `onBeforeToggle`, setas, Home/End, foco em `onToggle`). Copie o jeito; não crie componente comum.
- `src/app/globals.css`: recebe a regra de clique fora (J.4 abaixo).
- Tipos: `Arv` e `No` vêm de `Graph.tsx` (`import type`).
- `src/lib/tentativas.ts`: antes desta folha entra no worktree a folha pequena da regra (junta pela folha do laço e devolve `continuou: true` com `estado` `{ codigo: "sem-resultado", texto: "Continuou em outro SUPERVISOR", motivo: null }` quando a última foi substituída por quem não está no desenho). Sem `continuou` no tipo `Trabalho`, pare e diga.
- `src/lib/graph-layout.ts`: `ROW_GAP = 60` é o vão entre fileiras; `layoutGraph` é chamado em `build()` (linha 130) e na lista de texto (linha 252).

## Escopo de arquivos (10 fora de tests/, no máximo 12)
- touches: `src/components/Graph.tsx`, `src/components/Detail.tsx`, `src/components/foto.ts`, `src/components/foto.css`, `src/app/globals.css`, `src/i18n/principal.json`, `src/lib/caixa.ts`, `src/lib/graph-layout.ts` (só o vão virar parâmetro)
- creates: `src/components/Tentativas.tsx` (faixa, pilha, lista popover, pé), `src/components/tentativas.css`
- tests (não contam): `tests/e2e/cartao-das-tentativas.spec.ts` (novo), `tests/unit/cartao-das-tentativas.spec.ts` (novo), `tests/e2e/caixa-brilho.spec.ts` (CB-4), `tests/unit/caixa-estado.spec.ts` (sai o bloco `tentativas`), `tests/fixtures/idioma/principal.arquivos` (inclui `src/components/Tentativas.tsx`)
- do-not-touch: `src/lib/tentativas.ts` (folha 1), `src/server/**`, banco, `src/components/Balao.tsx`, `src/components/SeletorSupervisor.tsx`, `src/i18n/traces.json`

## Regras de tela (contrato, com os nomes que os testes usam)
- **Cartão.** Continua `data-testid="node"` e `data-external-id` da primeira tentativa (identidade da folha 1); `data-estado` e a classe `caixa-<estado>` são os da última. Linha de situação (`node-estado`): `● Em andamento · 5ª tentativa`, com o `title` de hoje. Sai `node-tentativa`. Custo: `node-own-usd` (ou `node-subtree-usd` quando há filhos) ganha " no total" no fim. Sem `tentativa` (uma só): nada disso aparece. Nome acessível do cartão (`aria-label` do `node`): trabalho, situação, "5ª tentativa", "4 anteriores", custo "no total".
- **Pilha.** Só `box-shadow` no nó (CSS da amostra), com 2 ou mais tentativas: nenhum elemento novo. Linha de 1 px em `#71717a` nos dois temas: um token só, `--tent-folha`, sem valor próprio no escuro.
- **Faixa.** `button.tent-faixa` com `data-testid="tentativas-faixa"`, classes `nodrag nopan`, `aria-expanded`, `aria-controls` = id do popover, texto "4 antes desta" e a seta `span.tent-seta[aria-hidden]`. O clique para a propagação (`stopPropagation`) para não abrir o painel. Setas e Home/End andam entre as linhas; Enter/Espaço abre; Esc fecha e volta o foco à faixa.
- **Lista.** Um elemento só por desenho, `div[popover="auto"].tent-lista` com `data-testid="tentativas-lista"` e `aria-label` "Tentativas anteriores", dentro de `main` (a regra de J.4 depende disso). O id vem de `useId()` do desenho: `tent-<useId>`, nunca fixo. Fica no `Graph` ao lado de `Balao`, não dentro do nó do React Flow. Estado `aberta` (id do trabalho ou null): a faixa põe `setAberta`; o `showPopover()` roda em `useLayoutEffect` quando `aberta` muda; o `onToggle` fechado põe `null` (Esc, clique fora ou a mesma faixa). Posição: ver "Lista ao lado". Dado novo não fecha: a lista é a mesma por `key` do desenho.
- **Lista ao lado** (a partir de 900 px). `onBeforeToggle` (e de novo quando o número de linhas muda) mede o cartão (`.react-flow__node`) e a área do desenho (`.grafo-area`, abaixo da barra de botões e sem as etiquetas):
  - à direita do cartão; à esquerda quando à direita não couber; vão de 8 px, onde fica a setinha; nunca por cima do próprio cartão;
  - 320 px de largura no total (`box-sizing: border-box`); o pé da lista no pé do cartão (se o pé do cartão passar da área, 8 px acima do pé da área);
  - dentro da área, a 8 px das bordas; altura máxima = altura da área − 16 px; se do pé do cartão até o alto da área houver menos que isso, a lista encolhe; o que não couber rola em `.tent-itens`;
  - setinha `span.tent-ponta` com `data-testid="tentativas-ponta"` e `aria-hidden`, 8 px de largura, no vão, apontando para o cartão. O popover fica com `overflow: visible` (o padrão do navegador corta a setinha); quem rola é `.tent-itens`;
  - Esc fecha e devolve o foco à faixa.
  Abaixo de 900 px nada muda: folha no pé da janela, como na amostra, sem setinha.
- **Linha.** `button[data-testid="tentativas-linha"].tent-linha` de 44 px: `4ª · 24/12 01:51 · ≈ US$ 0,02` (`dataCurta` e `usd`), e embaixo `span[data-testid="tentativas-motivo"]` + `a.tent-trace` "Abrir o trace" (`/traces/<id>`, texto que já existe em `src/i18n/traces.json`). O motivo: "a tentativa foi substituída por outra" vira "Substituída por outra"; "a tentativa não foi aceita" vira "Não aceita"; o resto usa o texto da situação. Sempre cinza (`var(--color-muted)`), sem ✕. Clique na linha: `setAberta(null)` e `abrir(String(id), faixa)`; o painel abre a tentativa. "Abrir o trace": área de toque de 44 px a 390 px e de pelo menos 24 × 24 px a 1272 e a 984; o anel de foco da linha (`tentativas-linha`) pega a linha inteira, de 44 px ou mais, não só o primeiro texto. O link não fica dentro do botão.
- **Pé.** `p.tent-total` "Total: 5 tentativas · ≈ US$ 0,16", com todas as tentativas.
- **Motivo no cartão.** `node-motivo` fica em uma linha (reticências; o texto inteiro segue no `title` da situação), com a letra dos outros textos do cartão (`font-size: inherit`, em `globals.css`). A linha "tentativa N de M · começou" não volta, em nenhuma largura: a hora fica na lista.
- **Continuou em outro SUPERVISOR** (`continuou: true`, com uma ou várias tentativas). Borda cinza e sólida, a de "sem resultado" (`caixa-sem-resultado`); a situação é "↪ Continuou em outro SUPERVISOR" ("↪" no lugar do "✕" e do "–"), com "· 3ª tentativa" quando há mais de uma. Sem link "Ver quem continuou": o desenho não sabe quem foi. O "sem resultado" comum segue com "–".
- **Vão entre fileiras.** 40 px de código com a janela abaixo de 1200 px e 60 de 1200 para cima; o zoom não muda (0,7 a 984, letra 17,5 × 0,7 = 12,25 px). `layoutGraph(root, nodes, edges, heights, porFileira, vao = 60)`; o `Graph` escolhe o vão pela largura e, ao cruzar 1200 px, solta as posições fixas (como já faz ao cruzar 900). Conta a 984 × 662: 16 + (199 + 40 + 232) × 0,7 = 345,7, na área de 346. As folhas da pilha podem ficar cortadas embaixo; o cartão, não.
- **Balão.** Enquanto qualquer lista estiver aberta, o balão do mouse não aparece.
- **Clique.** Clique, Enter e espaço no cartão abrem `abre` (id da última), não `id`. Painel de um agente anterior: o cartão que se destaca é o `dono`.
- **Painel (`DetalheAgente`).** Quando há mais de uma tentativa, `p[data-testid="tentativa-de"]` embaixo do título: "3ª tentativa · os números são só dela". Só aparece com mais de uma.
- **Celular (Arvore, menos de 900 px).** A linha do trabalho ganha "· 5ª tentativa"; embaixo, `details` com `summary` "4 antes desta" e uma `tentativas-linha` por anterior (mesmo botão que abre o painel). O número entre parênteses do grupo conta trabalhos.
- **Imagem (`foto.ts`, `foto.css`).** A cópia leva pilha e faixa; `.tent-seta` some na folha (regra no `foto.css`). `data-workers` e "Equipe" contam trabalhos, não tentativas: `equipe` lê `juntaTentativas(tree).nodes`.
- **Contas.** O total da tarefa e `fotoDaExecucao` (`tree.total`, `tree.totalRuns`) não mudam. Tentativa sem preço aparece como "sem dado"; nunca "US$ 0,00".
- **Altura.** A faixa tem 32 px dentro de `.grafo-no`, no pé; abaixo de 1200 px a área de toque cresce para 44 px sem crescer o cartão.

## Textos (F, nos três idiomas; `src/i18n/principal.json`, uma chave por texto, sem repetir entre arquivos)
Acrescente, com os mesmos `{lugares}`:

```json
"{n}ª tentativa": ["{n}.º intento", "Attempt {n}"],
"{n} antes desta": ["{n} antes de este", "{n} before this one"],
"no total": ["en total", "total"],
"Substituída por outra": ["Sustituido por otro", "Replaced by another"],
"Não aceita": ["No aceptado", "Not accepted"],
"Total: {n} tentativas": ["Total: {n} intentos", "Total: {n} attempts"],
"{n}ª tentativa · os números são só dela": ["{n}.º intento · las cifras son solo suyas", "Attempt {n} · figures are for this attempt only"],
"Tentativas anteriores": ["Intentos anteriores", "Earlier attempts"],
"Continuou em outro SUPERVISOR": ["Continuó con otro SUPERVISOR", "Continued under another SUPERVISOR"]
```
"Intento" é masculino em espanhol: "antes de este". "Abrir o trace" já existe em `traces.json`: reuse, não copie. Os textos da seção "Regras" que vêm pronto do servidor ou da regra (motivo, situação "Continuou em outro SUPERVISOR") passam por `traduz`.

## Behavior
- **B-1** — GIVEN um trabalho com uma tentativa só WHEN a tela da execução abre THEN o cartão é o de antes: sem pilha, sem faixa, sem a palavra "tentativa" (R-5, A-2) [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-2** — GIVEN cinco tentativas, quatro trocadas e a quinta em andamento WHEN o desenho abre THEN há um cartão com "● Em andamento · 5ª tentativa", "≈ US$ 0,16 no total" (30 + 20 + 40 + 10 + 60 milhões de nano), uma ligação para ele e nenhum vermelho (R-1, R-2, R-4, D3) [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-3** — GIVEN a quinta recusada e sem recomeço WHEN o desenho abre THEN o cartão é vermelho (cor da borda igual ao token `--erro`) e é o único vermelho da página (R-3) [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-4** — GIVEN dois trabalhos de mesmo nome ao mesmo tempo, e dois de mesmo nome em sequência com o primeiro concluído WHEN o desenho abre THEN são quatro cartões, sem faixa (R-6, A-3) [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-5** — GIVEN quatro anteriores WHEN a faixa "4 antes desta" é aberta THEN a lista tem quatro linhas, da 4ª à 1ª, cinza, com "Substituída por outra"; a linha abre o painel que diz "4ª tentativa · os números são só dela"; Enter, setas e Esc fazem o mesmo com o teclado e Esc devolve o foco à faixa; o link "Abrir o trace" aponta para `/traces/<id>` (R-7, R-8, R-10, R-13) [pedido: "as tentativas de antes ficam a um clique"]
- **B-6** — GIVEN a lista aberta WHEN o mouse clica em outro cartão THEN a lista fecha e nenhum painel abre; o clique seguinte abre o painel; com dois desenhos à vista (Ver todos), a faixa de um abre a lista dele, com id próprio, e não a do outro (R-10, D8, J.1 e J.4) [pedido: "as tentativas de antes ficam a um clique"]
- **B-7** — GIVEN a lista aberta ou fechada, em 1272 × 649, 984 × 662 e 1440 × 900 WHEN a tela está pronta THEN a página não rola, a primeira fileira aparece inteira e a letra na tela é de 12 px ou mais (letra do CSS vezes a escala do desenho) (R-9, R-15, A-5) [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-8** — GIVEN a lista e o painel da 4ª abertos WHEN chega a 6ª tentativa THEN o cartão fica no mesmo lugar com "6ª tentativa", a lista tem uma linha a mais e o painel segue na 4ª (R-14, D6, A-7) [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-9** — GIVEN doze agentes (um supervisor e onze workers em seis trabalhos, com cinco anteriores) e uma tentativa sem preço WHEN a tela e a imagem saem THEN há sete cartões; o botão e "Equipe" dizem 6 workers; a imagem tem sete caixas; "sem dado" aparece onde falta preço e não "US$ 0,00" (R-11, R-12, D5, A-6) [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-10** — GIVEN 390 px WHEN a lista de agentes abre THEN há uma linha por trabalho com "5ª tentativa"; "4 antes desta" abre as anteriores embaixo; a página não rola de lado (R-16, D7, A-8) [pedido: "as tentativas de antes ficam a um clique"]
- **B-11** — GIVEN os idiomas português, espanhol e inglês WHEN a tela usa os textos novos THEN cada chave tem as duas traduções com os mesmos lugares, e nenhum texto de tela fica fora da tabela (F, ID-1, idioma-principal) [pedido: "as tentativas de antes ficam a um clique"]
- **B-12** — GIVEN um desenho a 1272 × 649 WHEN a lista é aberta THEN ela fica à direita do cartão, ou à esquerda quando não cabe, a 8 px dele com a setinha no vão, com 320 px, pé no pé do cartão, dentro da área do desenho e sem cobrir o cartão; com doze tentativas ela rola por dentro; Esc devolve o foco à faixa [pedido: "as tentativas de antes ficam a um clique"]
- **B-13** — GIVEN um trabalho cuja última tentativa foi substituída por quem não está no desenho WHEN o desenho abre THEN o cartão diz "↪ Continuou em outro SUPERVISOR", com borda cinza sólida, sem vermelho, sem "✕" e sem "Ver quem continuou" [pedido: "cada trabalho aparece uma vez, com a situação de agora"]
- **B-14** — GIVEN a lista das anteriores a 1272 e a 984, e a lista de agentes a 390 WHEN a pessoa toca ou foca THEN "Abrir o trace" responde em 24 × 24 px (44 px de altura e largura a 390) e o anel de foco da linha tem 44 px ou mais [pedido: "as tentativas de antes ficam a um clique"]
- **B-15** — GIVEN 984 × 662 na página da tarefa e um cartão com nome em três linhas, motivo e faixa WHEN o desenho abre THEN a primeira fileira aparece inteira na área, o vão é de 40 px (60 a partir de 1200) e o motivo ocupa uma linha com a letra do cartão [pedido: "cada trabalho aparece uma vez, com a situação de agora"]

## Bordas
- entrada: uma tentativa só, cinco com a última em andamento, doze com a lista rolando, doze agentes com cinco anteriores, continuou com uma e com três (tests/e2e/cartao-das-tentativas.spec.ts)
- legado: o CB-4 de caixa-brilho ("três tentativas viram um cartão") e o `caixa-estado` sem `tentativas` (tests/e2e/caixa-brilho.spec.ts, tests/unit/caixa-estado.spec.ts)
- colisao: mesmo nome ao mesmo tempo ou com anterior concluída, e dois desenhos à vista (tests/e2e/cartao-das-tentativas.spec.ts)
- tempo: a 6ª tentativa chega com a lista e o painel abertos (tests/e2e/cartao-das-tentativas.spec.ts)
- falha: tentativa sem preço mostra "sem dado" e nunca "US$ 0,00" (tests/e2e/cartao-das-tentativas.spec.ts)
- real: n/a — a conferência com a 264 é só contagem, feita fora do repositório depois da entrega (`uma-tarefa.py`); nenhum título real entra em teste

## Testes
- `tests/e2e/cartao-das-tentativas.spec.ts`: A-1 a A-8, mais A-4b (dois desenhos), A-4c (clique fora), A-9 (lista ao lado), A-10 (continuou), A-11 (toque e foco) e A-12 (primeira fileira a 984 e vão). Dados inventados (Loja Aurora). A árvore de `tree-main` é trocada por `page.route` com trabalhos e tentativas; cada número tem a conta em comentário. A cor é lida do Chromium: `getComputedStyle` comparado com a cor de uma sonda com `var(--erro)` e `var(--color-muted)`. O clique em cartão com a lista aberta usa `page.mouse.click` (o cartão tem `pointer-events: none` nesse caso). A-7 segura `**/api/stream` e manda um `change` com o id da run.
- `tests/unit/cartao-das-tentativas.spec.ts`: varredura do código: `caixa.ts` sem `tentativas`, `Graph.tsx` com `juntaTentativas(`, `Tentativas.tsx` com `popover="auto"` e `useId(`, a regra de clique fora em `globals.css` com o texto exato de J.4, um token só para a pilha e o vão de `layoutGraph` (60 de padrão, 40 quando pedido).
- `tests/e2e/caixa-brilho.spec.ts` CB-4 e `tests/unit/caixa-estado.spec.ts`: ajustes em `antigos.patch`.

## Regra de clique fora (J.4, em `src/app/globals.css`, texto exato)
```css
body:has(main [popover]:popover-open) * { pointer-events: none !important; }
body:has(main [popover]:popover-open) [popover]:popover-open, body:has(main [popover]:popover-open) [popover]:popover-open * { pointer-events: auto !important; }
```

## AMOSTRA_CSS_JS
Amostra aprovada pelo Designer. `src/components/tentativas.css` recebe este CSS (cores só por token; a pilha é `#71717a` num token só). O `.js` é DOM puro: copie só a posição ao lado, a setinha, as setas/Home/End e o foco, em React, do jeito de `SeletorSupervisor.tsx`. O popover precisa de `overflow: visible` para a setinha não ser cortada.

### Acertos que valem sobre a amostra
- O selo do React Flow não pode cobrir a faixa: use `attributionPosition="top-left"` no `<ReactFlow>` (não esconda o selo).
- No cartão, "a tentativa não foi aceita" aparece como "Não aceita" e "a tentativa foi substituída por outra" como "Substituída por outra", em uma linha. Qualquer outro motivo quebra em linhas: nada de reticências nem `nowrap` nele.
- O `Graph` passa ao `Balao` o nó já juntado (situação da última), sem editar `Balao.tsx`.

```css
/* F71 · cartão das tentativas (amostra da parte 2). Medidas em px de código: o desenho escala por cima. */

/* pilha: duas folhas só atrás, a 5 e 10 px. É box-shadow no cartão (.react-flow__node), não elemento: o nó do React Flow cria
   contexto de empilhamento, então um filho com z-index negativo pinta POR CIMA do fundo dele. A sombra fica sempre atrás,
   não recebe clique e não entra na altura medida. */
.react-flow__node:has(.tent-faixa) {
  --tent-pilha: 5px 5px 0 -1px var(--color-subtle), 5px 5px 0 0 var(--tent-folha),
    10px 10px 0 -1px var(--color-subtle), 10px 10px 0 0 var(--tent-folha);
}
/* o brilho de cada situação é box-shadow (globals.css): a pilha se soma a ele */
.react-flow__node.caixa-criado:has(.tent-faixa) { box-shadow: var(--tent-pilha), 0 0 10px var(--criado-g); }
.react-flow__node.caixa-andamento:has(.tent-faixa) { box-shadow: var(--tent-pilha), 0 0 14px var(--run-g); }
.react-flow__node.caixa-esperando:has(.tent-faixa) { box-shadow: var(--tent-pilha), 0 0 12px var(--espera-g); }
.react-flow__node.caixa-ocioso:has(.tent-faixa) { box-shadow: var(--tent-pilha), 0 0 8px var(--ocioso-g); }
.react-flow__node.caixa-concluido:has(.tent-faixa) { box-shadow: var(--tent-pilha), 0 0 8px var(--ok-g); }
.graph[data-denso="true"] .react-flow__node.caixa-concluido:has(.tent-faixa) { box-shadow: var(--tent-pilha), 0 0 4px color-mix(in srgb, var(--ok) 12%, transparent); }
.react-flow__node.caixa-falhou:has(.tent-faixa) { box-shadow: inset 0 3px 0 var(--erro), var(--tent-pilha), 0 0 12px var(--erro-g); }
.react-flow__node.caixa-sem-resultado:has(.tent-faixa) { box-shadow: var(--tent-pilha), 0 0 6px var(--semres-g); }
.react-flow__node.caixa-sem-sinal:has(.tent-faixa) { box-shadow: var(--tent-pilha); }

/* a faixa é o botão, DENTRO do cartão: presa ao pé do nó (mesmo quando a fileira é mais alta), largura interna toda, sem fundo
   próprio. O padding do .grafo-no reserva o lugar, então ela entra na altura medida. .grafo-no não pode ter position. */
.grafo-no.tent-cartao { padding-bottom: 32px; }
.tent-faixa {
  all: unset; box-sizing: border-box; position: absolute; left: 0; right: 0; bottom: 0; height: 32px; display: flex;
  align-items: center; justify-content: space-between; gap: 6px; padding: 0 12px; border-top: 1px solid var(--color-border);
  border-radius: 0 0 10px 10px; color: var(--color-muted); font-size: inherit; cursor: pointer;
}
.tent-faixa[aria-expanded="true"] { color: var(--color-ink); }
.tent-faixa:focus-visible { outline: 2px solid var(--color-ink); outline-offset: 2px; }
.tent-seta { transition: transform 120ms; }
.tent-faixa[aria-expanded="true"] .tent-seta { transform: rotate(180deg); }
.react-flow__node:has(.tent-faixa[aria-expanded="true"]) { outline: 2px solid var(--color-ink); outline-offset: 2px; }
/* abaixo de 1200 px a área de toque cresce para 44 px, sem crescer o cartão */
@media (max-width: 1199px) {
  .tent-faixa::before { content: ""; position: absolute; left: 0; right: 0; top: 50%; height: 44px; transform: translateY(-50%); }
}

/* a lista das anteriores: popover em camada de cima; nada empurra a página */
.tent-lista {
  position: fixed; inset: auto; margin: 0; width: 320px; max-width: calc(100vw - 16px);
  flex-direction: column; text-align: left; line-height: 1.3; padding: 0; overflow: visible;  /* a setinha fica fora da caixa; a rolagem é da .tent-itens */
  border: 1px solid var(--color-border); border-radius: 8px; background: var(--color-subtle);
  color: var(--color-body); font-size: 13px; box-shadow: 0 8px 24px rgb(0 0 0 / 0.25);
}
.tent-lista:popover-open { display: flex; }  /* display só quando aberta: não vence o esconder do popover */
/* setinha de 8 px apontando para o cartão: ::before é a borda, ::after o fundo, 1 px para dentro */
.tent-lista::before, .tent-lista::after { content: ""; position: absolute; width: 8px; height: 16px; top: calc(var(--seta-y) - 8px); background: var(--color-border); }
.tent-lista::after { background: var(--color-subtle); }
.tent-lista[data-lado="direita"]::before { left: -9px; }
.tent-lista[data-lado="direita"]::after { left: -8px; }
.tent-lista[data-lado="direita"]::before, .tent-lista[data-lado="direita"]::after { clip-path: polygon(100% 0, 100% 100%, 0 50%); }
.tent-lista[data-lado="esquerda"]::before { right: -9px; }
.tent-lista[data-lado="esquerda"]::after { right: -8px; }
.tent-lista[data-lado="esquerda"]::before, .tent-lista[data-lado="esquerda"]::after { clip-path: polygon(0 0, 0 100%, 100% 50%); }
.tent-itens { flex: 1 1 auto; min-height: 0; margin: 0; padding: 0; list-style: none; overflow-y: auto; }
/* linha em grade: texto à esquerda, "Abrir o trace" à direita com 44 px de alvo (vale o mínimo 24x24 em toda largura).
   O ::after do botão cobre a linha toda: é o alvo dele e onde o anel de foco é desenhado. */
.tent-item {
  position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-content: center; column-gap: 8px;
  min-height: 44px; padding: 0 10px; border-bottom: 1px solid var(--color-border);
}
.tent-linha { all: unset; grid-column: 1; padding-top: 4px; cursor: pointer; color: var(--color-strong); }
.tent-linha::after { content: ""; position: absolute; inset: 0; }
.tent-sub { display: contents; }
.tent-sub > span { grid-column: 1; padding-bottom: 4px; color: var(--color-muted); }
.tent-trace {
  position: relative; z-index: 1; grid-column: 2; grid-row: 1 / span 2; display: inline-flex; align-items: center;
  min-width: 24px; min-height: 44px; color: var(--color-ink); text-decoration: underline; white-space: nowrap;
}
.tent-linha:focus-visible { outline: none; }
.tent-linha:focus-visible::after, .tent-trace:focus-visible { outline: 2px solid var(--color-ink); outline-offset: -2px; }
.tent-total { margin: 0; padding: 8px 10px; border-top: 1px solid var(--color-border); color: var(--color-strong); }

/* menos de 900 px, com o desenho aberto: a mesma lista vira folha no pé da janela, 60% da altura, fundo escurecido */
@media (max-width: 899px) {
  .tent-lista { inset: auto 0 0 0; width: 100%; max-width: 100%; height: 60vh; max-height: 60vh; border-radius: 12px 12px 0 0; overflow: hidden; }
  .tent-lista::before, .tent-lista::after { content: none; }
  .tent-lista::backdrop { background: rgb(0 0 0 / 0.5); }
}

/* celular: a lista das anteriores é um details dentro da linha do agente */
.tent-det summary { cursor: pointer; color: var(--color-muted); min-height: 44px; line-height: 44px; list-style: none; }
.tent-det summary::after { content: "▾"; margin-left: 6px; }  /* a lista do celular zera o marcador: a seta é a da faixa */
.tent-det[open] > summary::after { content: "▴"; }
.tent-det .tent-itens { max-height: none; }

/* cor da pilha: um token só, nos dois temas */
:root { --tent-folha: #71717a; }

/* abaixo de 1200 px: sem a linha "tentativa N de M · começou"; o motivo em uma linha, na letra do cartão (inteiro no title) */
@media (max-width: 1199px) {
  .react-flow__node [data-testid="node-tentativa"] { display: none; }
  .react-flow__node [data-testid="node-motivo"] { display: block; font-size: inherit; }
}
```

```js
// F71 · lista das anteriores (amostra). Popover nativo: Esc, clique fora e foco vêm do navegador.
(() => {
  const q = new URLSearchParams(location.search);
  if (q.get("tema")) document.documentElement.dataset.theme = q.get("tema");

  // ao lado do cartão: à direita, ou à esquerda se não couber; pé com pé; presa à caixa do desenho (sem barra nem etiquetas)
  const posiciona = (faixa, lista) => {
    lista.style.maxHeight = lista.style.top = lista.style.left = "";
    delete lista.dataset.lado;
    if (innerWidth < 900) return void (lista.querySelector(".tent-itens").scrollTop = 0); // folha no pé: só CSS
    const f = faixa.getBoundingClientRect();
    const c = faixa.closest(".react-flow__node").getBoundingClientRect();
    const caixa = faixa.closest(".grafo-area").getBoundingClientRect();
    lista.style.maxHeight = `${caixa.height - 16}px`;
    const w = lista.offsetWidth, h = lista.offsetHeight;
    const direita = c.right + 8 + w <= caixa.right - 8;
    const topo = Math.max(caixa.top + 8, Math.min(c.bottom, caixa.bottom) - h);
    lista.dataset.lado = direita ? "direita" : "esquerda";
    lista.style.left = `${direita ? c.right + 8 : c.left - 8 - w}px`;
    lista.style.top = `${topo}px`;
    lista.style.setProperty("--seta-y", `${Math.max(12, Math.min(f.top + f.height / 2 - topo - 1, h - 14))}px`);
    lista.querySelector(".tent-itens").scrollTop = 0; // abre no topo: a mais nova inteira
  };

  document.querySelectorAll(".tent-faixa").forEach((faixa) => {
    const lista = document.getElementById(faixa.getAttribute("aria-controls"));
    lista.addEventListener("toggle", (e) => {
      const aberta = e.newState === "open";
      faixa.setAttribute("aria-expanded", String(aberta));
      if (aberta) {
        posiciona(faixa, lista);
        lista.querySelector(".tent-linha")?.focus({ preventScroll: true });
      } else {
        faixa.focus({ preventScroll: true });
      }
    });
  });

  // setas para cima e para baixo andam entre as linhas; Home e End vão às pontas
  document.addEventListener("keydown", (e) => {
    const lista = e.target.closest?.(".tent-lista");
    if (!lista) return;
    const itens = [...lista.querySelectorAll(".tent-linha, .tent-trace")];
    const i = itens.indexOf(document.activeElement);
    const destino = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: itens.length - 1 }[e.key];
    if (destino === undefined || itens.length === 0) return;
    e.preventDefault();
    itens[Math.min(Math.max(destino, 0), itens.length - 1)].focus();
  });

  // clique na linha fecha a lista e abre o painel daquela tentativa (o painel é do desenho)
  document.querySelectorAll(".tent-linha").forEach((linha) => {
    linha.addEventListener("click", () => linha.closest(".tent-lista")?.hidePopover());
  });

  // `?lista=aberta` para a foto: no desenho abre a lista; no celular abre o primeiro details à vista
  if (q.get("lista") === "aberta") {
    const det = [...document.querySelectorAll(".tent-det")].find((d) => d.getClientRects().length);
    if (det) det.open = true;
    else document.querySelector(".tent-faixa")?.click();
  }
})();
```

## NOTAS
O laço começa em Sonnet 5.6 medium: folha com estados, teclado, celular e imagem na tela.

## Fica como está
O servidor (`runTree`, `estados.ts`), o banco, `src/lib/tentativas.ts` (folha 1 e a folha da regra), o `Balao`, o `SeletorSupervisor` e os textos de `traces.json`. Se parecer preciso mudar algum deles, pare e diga.

## Success Criteria

```bash
# eval_1: tipos, unidade e idioma, sem tela (até 2 min; cada arquivo de vitest roda sozinho)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" && {
    timeout 120 bash -c '
      npm run typecheck &&
      npx vitest run tests/unit/cartao-das-tentativas.spec.ts --maxWorkers=2 &&
      npx vitest run tests/unit/idioma.spec.ts --maxWorkers=2 &&
      npx vitest run tests/unit/idioma-principal.spec.ts --maxWorkers=2 &&
      npx vitest run tests/unit/static.spec.ts --maxWorkers=2'; } 2>&1 | tail -40
}

# eval_2: tela (até 5 min de navegador: são 18 casos). O build fica fora da trava; a trava só em volta do Playwright, e só dos casos que medem o que mudou
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build > /tmp/obs168-f2-build.log 2>&1 || { tail -40 /tmp/obs168-f2-build.log; return 1; }
  flock /tmp/agent-observatory-e2e.lock timeout 300 npx playwright test tests/e2e/cartao-das-tentativas.spec.ts 2>&1 | tail -40 &&
  flock /tmp/agent-observatory-e2e.lock timeout 60 npx playwright test tests/e2e/caixa-brilho.spec.ts -g "CB-4" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, unidade do cartão (tests/unit/cartao-das-tentativas.spec.ts), idioma e static"
    runnable: bash
    check_type: deterministic
    verifies: [B-11]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "tela: cartao-das-tentativas.spec.ts (A-1 a A-12, A-4b, A-4c) e o CB-4 de caixa-brilho"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-12, B-13, B-14, B-15]
    terminal: true
    expected_duration_sec: 360

retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context

agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 60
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
