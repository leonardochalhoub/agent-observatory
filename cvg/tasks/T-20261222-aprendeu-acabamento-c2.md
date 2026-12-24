---
id: T-20261222-aprendeu-acabamento-c2
title: "Desempenho fica com a aparência da amostra: lições, faixa, filtros, blocos e Causas"
titulo: "Desempenho: o acabamento da amostra"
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
  - src/components/DesempenhoLicoes.tsx
  - src/components/DesempenhoCiclo.tsx
  - src/components/DesempenhoCausas.tsx
  - src/components/Desempenho.tsx
  - src/components/desempenho-ciclo.css
  - src/components/desempenho-causas.css
  - src/components/desempenho.css
  - src/i18n/desempenho.json
creates_paths: []
source_note: "F18a aprendeu-acabamento"
created: 2026-12-24T08:49:08Z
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
accepted_at: 2026-12-24T10:12:48Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Isabel
signed_off_at: 2026-12-24T09:53:44Z
signed_off_sig: hmac-sha256-v3:705d1b9b:eb3ba5c098a3977a229da5578f2d874e2220910490b1ee158b8951d1086fcbbc
accepted_tier: 1
accepted_attempt_id: 88396e99-bf10-4810-9ee4-8b515655e444
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:eb3ba5c098a3977a229da5578f2d874e2220910490b1ee158b8951d1086fcbbc
acceptance_record_digest: sha256:8d07ca410a61a9ea2a5e3410c2ad9fe4cffbf38a1a81664a2d1c6c8300070d98
---
Papel: worker Davi | especialista-telas.

# Desempenho com a aparência da amostra: Lições, faixa, filtros e Causas (folha 4, aprendeu-acabamento)

## Pedido do dono
Trechos literais de `SPEC_F73_ABA_APRENDEU.md` (versão 3).

- **P1** · você, 24/12/2026 01:26, chat do Professor: "A aba Performance precisa ser mais útil [...], porque as lições serão aprendidas via loop da dark factory. Ali precisa estar o suprassumo das informações sobre essas melhorias, mais do que temos hoje"
- **P4** · você, 23/12/2026 23:03, chat do Professor: "o dashboard main page deve caber na minha tela, sem barra de rolagem"
- **R-9.** A aba **DEVE** ter a aparência da amostra que você viu, peça por peça, e não só o tamanho dela: o mesmo texto, o mesmo peso, os mesmos desenhos e a mesma ordem. [P1, D8, F3, F7] Prova: A-9.
- **A-9.** Cada peça da tabela do anexo I está na página como na coluna "Como fica", nas três larguras e nos três idiomas. A 1272 × 649 a faixa fica em uma linha e a página em 649 px, também com o nome de causa mais comprido e com horas de dois dígitos.
- **D8** · 24/12/2026: um lado com menos de 5 tarefas mostra só a contagem ("2 de 3"), sem percentual nem barra. Hoje "2 de 3 · 67%" estica a escala de todas as linhas por causa de três tarefas. É a regra que o Designer deu na direção (F3).

Anexo I, a tabela inteira (uma linha por B-n):

| # | Peça | Como está | Como fica |
|---|---|---|---|
| 1 | Ordem das lições | `DesempenhoLicoes` reordena pelo que custou (`ordena`, `custo`, `ORDEM`) | Sai o `sort` da tela: vale a ordem que a rota manda (anexo B). O filtro só esconde |
| 2 | Cabeçalho da caixa | "O que mudou", "Entrou como", "0 … 67%", "Leitura" | "Lição", "Entrou como", "Tarefas com esse erro" e, sobre a coluna das barras, "0" na ponta esquerda e "67%" na direita, "Leitura". Regra `.ap-th .esc`: `176px minmax(0, 1fr) auto`, vão 8 |
| 3 | Antes e depois | rótulo, barra de 118 px, valor sem peso | rótulo 50, **valor 118**, **barra no resto** (cerca de 146 px). Valor 13/17: a contagem em `<b>` 600 ink, o resto muted ("**13** de 147 · 9%": a chave é `de {n}`). Barra de "depois" em `--color-ink` |
| 4 | Lado sem medida | texto depois de um vazio, e os dois lados perdem a barra | cada lado por si. `de` 0: "não era medida" (antes) ou "nenhuma ainda" (depois), muted, com a trilha vazia tracejada (`.tr.sem`: 8 px, 1 px dashed `--grafite`). `de` de 1 a 4: "**2** de 3", sem percentual, com a mesma trilha tracejada (D8). `de` 5 ou mais: percentual e barra. A escala é o maior percentual dos lados com barra |
| 5 | Etiqueta "só texto" | só a palavra, cápsula com borda `--grafite` | desenho de 12 px (`texto` ou `trava`, `G` em `tela.js`) antes da palavra; altura 20, raio 5, borda `--color-border`, 12/16 500 |
| 6 | Selo da leitura | só a palavra; nada embaixo em "o erro voltou" | desenho de 12 px antes (`volta`, `cedo` ou `sim`); "cedo" com 1 px dashed e peso 500. Embaixo, 12/16 muted: em "o erro voltou", "última vez em {data}" (o `fim` mais novo de `voltouEm`); em "cedo", a base, como hoje; nos outros, nada |
| 7 | Faixa | três frases soltas, separadas só por espaço, números sem peso | "Ainda pesa:" e "Do pedido à entrega:" muted; " · " entre as frases; tempo e contagens em `<b>` 600; desenho `volta` de 14 px antes de "tem lição, e o erro voltou" |
| 8 | Faixa em uma linha (1200 px ou mais) | em espanhol quebra e a página passa 5 px | nunca quebra: a parte esquerda não encolhe; a direita é `display: flex; flex-wrap: wrap; justify-content: flex-end; height: 20px; overflow: hidden; min-width: 0`, com dois filhos sem quebra, para que "· semana passada, …" suma inteiro quando não couber, nunca pela metade. O texto completo fica no `title`. Em espanhol, "tiene lección, y …" vira "con lección, y volvió en {n} de {m} tareas", "con lección, y no volvió en {m} tareas", "con lección, y ayudó: {n}% antes, {m}% después" e "con lección desde el {data}, pronto para decirlo" |
| 9 | Filtros | sem contagem; o escolhido é branco cheio e compete com a visão escolhida | contagem depois do nome (`<small>` 12 600, 5 px à esquerda: "O erro voltou 11"), das lições do recorte. Inativo: borda `--color-border`, texto muted, fundo nenhum. Escolhido: borda e texto ink, fundo nenhum |
| 10 | Entre os blocos | linha vertical e um bico de 9 px quase invisível | sem linha vertical; seta de 9 px, traço de 1,5 px muted, no meio da altura (`button + button::before`). No celular, a mesma seta para baixo |
| 11 | Número dos blocos abaixo de 1200 px | "10" em cima e "de 19" embaixo num bloco, lado a lado nos outros | sempre na mesma linha: `white-space: nowrap`, "de 19" em 14 px, vão 5, coluna `minmax(84px, max-content)` (78 no celular) |
| 12 | Frase comprida | três linhas encostam na borda da linha (0 e 1 px de folga) | fechada, duas linhas com reticências (`-webkit-line-clamp: 2`) de 700 px para cima; aberta e no celular, inteira. Folga de 6 px em cima e embaixo |
| 13 | Linha aberta | fundo igual, "Guardada em" em cima, lista estreita, link de 18 px de altura | fundo `--aberta` na linha e no detalhe. Duas colunas (`1.25fr 1fr`, vão 40): à esquerda, "Voltou em {n} tarefas" com **todas** as tarefas (A-3), um fio entre elas, link com 28 px de altura (44 px abaixo de 1200) e os minutos muted à direita; à direita, "Sobre a lição": Guardada em ("lição 077 da Factory"), Escrita em, Custou desde então, Minutos por tarefa, O que falta (só com 2 voltas ou mais). Sem volta: "Ainda não voltou" e a frase da base. No celular, uma coluna |
| 14 | "Ver todas" e "Ver menos", em Lições e em Causas | botão com borda | só o texto, 13/600 ink, sem borda nem fundo; altura 28 (44 abaixo de 1200) |
| 15 | Seta das linhas | traço grosso (2,7 px) | traço de 1,5 px (18 px, `viewBox` 24, `stroke-width` 2) |
| 16 | Selo em Causas | só a palavra | o mesmo desenho e a mesma regra do selo da linha 6 |

## Behavior
- **B-1** — `DesempenhoLicoes.tsx` não reordena: saem `ORDEM`, `custo`, `ordena` e o `.sort`. O filtro só esconde. (AA-2) [pedido: "vale a ordem que a rota manda"]
- **B-2** — `.al-cab > span`: `Lição`, `Entrou como` (`.al-col-tag`), `.al-escala`, `Leitura` e o span vazio. `.al-escala` tem três `span`: `Tarefas com esse erro`, `0`, `{max}%`; `display: grid; grid-template-columns: 176px minmax(0, 1fr) auto; column-gap: 8px`, sem o `padding-left: 58px`. O `0` começa no x das barras (±2) e o máximo termina onde elas terminam (±2). (AA-2) [pedido: "Tarefas com esse erro"]
- **B-3** — Cada lado, na ordem: `.al-quando[data-lado=antes|depois]`, `.al-valor[data-lado=...]`, `.desempenho-barra.antes|depois`; `.al-ad` com colunas `50px 118px minmax(0, 1fr)`, vão 8 (barra de 146 px a 1272). Valor 13px/17px muted; a contagem em `<b>` 600 ink; o texto é `13 de 147 · 9%` (`<b>{n}</b>`, espaço, `t("de {n}")`, ` · {pct}%`). Preenchimento de antes em `--tom-3`; de depois em `--color-ink`. (AA-3) [pedido: "rótulo 50, **valor 118**, **barra no resto**"]
- **B-4** — Cada lado decide sozinho (some a função `compara`). `de` 0: `.al-valor` sem `<b>`, `não era medida` (antes) ou `nenhuma ainda` (depois), muted. `de` de 1 a 4: `<b>2</b> de 3`, sem percentual. Nos dois casos a trilha é `.desempenho-barra.sem`, sem `<i>`: 8 px, borda `1px dashed var(--grafite)`, fundo nenhum. `de` 5 ou mais: percentual e barra. A escala (`{max}`) é o maior percentual dos lados com barra, o mesmo no cabeçalho e no pé a 390. (AA-3) [pedido: "cada lado por si"]
- **B-5** — `.al-tag span[data-forma]`: o primeiro filho é um `svg[data-desenho=texto|trava]` de 12 px, depois a palavra; `display: inline-flex; gap: 5px; height: 20px; padding: 0 7px; border: 1px solid var(--color-border); border-radius: 5px`, 12px/16px peso 500, texto ink, fundo nenhum, também na trava (sai o fundo `--trilho` e o peso 600). (AA-4) [pedido: "altura 20, raio 5, borda `--color-border`, 12/16 500"]
- **B-6** — `.al-selo span[data-leitura]`: o primeiro filho é o `svg` de 12 px: `voltou` usa `volta`, `cedo` usa `cedo`, `ajudou` e `nao-voltou` usam `sim`; gap 5, `padding: 0 9px 0 7px`, 12/16 600, ink. `voltou`: `box-shadow: inset 0 0 0 1.5px var(--passou)`. `cedo`: `border: 1px dashed var(--grafite)`, peso 500, sem sombra. `nao-voltou`: sem borda e sem sombra (como na amostra). `ajudou`: fundo `--trilho`, sem sombra. Embaixo, `.al-selo small` 12/16 muted: em `voltou`, `última vez em {data}` com o `fim` mais novo de `voltouEm` (só dia e mês, de `dataCurta`); em `cedo`, `{n} de 15 tarefas depois`; nos outros, nada. (AA-4) [pedido: "desenho de 12 px antes (`volta`, `cedo` ou `sim`)"]
- **B-7** — Faixa: `.al-falta` com três `span` filhos (`.al-causa`, `.al-quanto`, `.al-volta`) e, ao lado, `.al-prazo`. `Ainda pesa:` e `Do pedido à entrega:` são `.al-m` (muted). O 2º e o 3º filho de `.al-falta` têm `::before` com ` · ` muted a 1200 px ou mais (AA-5); até 1199 px, com as frases empilhadas, o `::before` tem `content: none` (AA-11). `<b>` 600 ink: o `{tempo}` da causa, o `{n}` e o `{m}` de `.al-volta` (só nas frases de voltou e não voltou), o tempo do pedido; o percentual e o tempo da semana passada não. Na frase do erro que voltou, `.al-volta` começa com `svg[data-desenho=volta]` de 14 px; nas outras, sem desenho. (AA-5) [pedido: "tempo e contagens em `<b>` 600"]
- **B-8** — A 1200 px ou mais: `.desempenho-pesa` com `flex-wrap: nowrap`, altura 44; `.al-falta` com `flex: none`, sem quebra; `.al-prazo` com `display: flex; flex-wrap: wrap; justify-content: flex-end; height: 20px; overflow: hidden; min-width: 0` e dois `span` filhos `white-space: nowrap`: o 1º com o rótulo e o tempo, o 2º (`.al-m`) com `· semana passada, {tempo}`. O `title` de `.al-prazo` é o texto completo (`Do pedido à entrega: 27 h 49 min · semana passada, 77 h 49 min`). Em `src/i18n/desempenho.json`, só o espanhol das quatro frases muda: `con lección, y volvió en {n} de {m} tareas`, `con lección, y no volvió en {m} tareas`, `con lección, y ayudó: {n}% antes, {m}% después`, `con lección desde el {data}, pronto para decirlo`. A página fica em 649 nos três idiomas e com o nome de causa mais comprido. Abaixo de 1200 a faixa continua como é. (AA-1) [pedido: "nunca quebra: a parte esquerda não encolhe"]
- **B-9** — Cada botão de `.desempenho-filtros` termina em `<small>` com quantas lições do recorte (`data.licoes`) aquele filtro mostra: 12px 600, `margin-left: 5px`, na cor do botão. Inativo: borda `--color-border`, texto muted, fundo transparente. `aria-pressed=true`: borda e texto `--color-ink`, fundo transparente (vence o `button[aria-pressed="true"]` de `globals.css`). (AA-6) [pedido: "contagem depois do nome"]
- **B-10** — Sem linha vertical entre blocos (`border-left-width: 0`) e sem o `::after` de hoje. A 1200 ou mais, `button + button::before`: 9×9, `border: solid var(--color-muted); border-width: 1.5px 1.5px 0 0; left: -5px; top: 50%; transform: translateY(-50%) rotate(45deg)`, fundo `--color-subtle`. De 700 a 1199, `content: none` (fica o fio entre as duas fileiras). Abaixo de 700, a mesma seta com `left: 48px; top: -5px; transform: rotate(135deg)`. (AA-7, AA-11) [pedido: "seta de 9 px, traço de 1,5 px muted, no meio da altura"]
- **B-11** — Abaixo de 1200, `.al-numero` com `flex-wrap: nowrap; white-space: nowrap; column-gap: 5px` e `small` de 14px; colunas do bloco `minmax(84px, max-content) minmax(0, 1fr)` (78px abaixo de 700). Vale com `112` e `de 199`. (AA-11) [pedido: "sempre na mesma linha: `white-space: nowrap`"]
- **B-12** — De 700 px para cima, `.al-txt p` fechada com `display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden`; aberta e abaixo de 700, `-webkit-line-clamp: none`, inteira. Ao menos 6 px entre a borda da linha e o texto, em cima e embaixo. (AA-8, AA-11) [pedido: "fechada, duas linhas com reticências"]
- **B-13** — A lição aberta (`li[data-licao-i]`) tem fundo `var(--aberta)`. `.al-det` é uma grade `minmax(0, 1.25fr) minmax(0, 1fr)`, `column-gap: 40px`, com duas `section`; abaixo de 700, uma coluna. Esquerda: `h3` `Voltou em {n} tarefas` e um `li` para **cada** item de `voltouEm` (sem corte), `li + li` com `border-top: 1px solid var(--fio)`, o `a` em bloco de 28 px (44 abaixo de 1200) e, num `span` à direita, os minutos muted. Sem volta: `h3` `Ainda não voltou` e um `p` com a frase da base (nenhuma, 1 ou N tarefas). Direita: `h3` `Sobre a lição` e um `dl`, nesta ordem: `Guardada em` (`lição {n} da Factory` se `onde` tem três dígitos, senão `skill de lições da Factory`); `Escrita em` (`{data}, pela tarefa {n}` com `dataCurta(desde)`; sem tarefa, só a data); `Custou desde então` (só com volta: soma dos minutos, `somando a tarefa` ou `somando as {n} tarefas`); `Minutos por tarefa` (`{n} antes, {m} depois`, uma casa; só com os dois lados não nulos); `O que falta` (`virar trava, para barrar antes de gastar`; só com 2 voltas ou mais e nunca em lição com `forma` `trava`). (AA-9, AA-11) [pedido: "fundo `--aberta` na linha e no detalhe"]
- **B-14** — `.al-pe .desempenho-todas` e `.dc-todas`: `border: 0; background: none; box-shadow: none; padding: 0`, 13px peso 600, ink; altura 28 (44 abaixo de 1200). O `.desempenho-todas` da visão Tarefas não muda. (AA-10, AA-11) [pedido: "só o texto, 13/600 ink, sem borda nem fundo"]
- **B-15** — A seta de `.al-lin` e a `.dc-seta`: `svg` de 18 px, `viewBox="0 0 24 24"`, `stroke-width: 2px`, caminho `m6 9 6 6 6-6`; aberta, gira 180°. A seta da tabela de Tarefas não muda. (AA-10) [pedido: "traço de 1,5 px (18 px, `viewBox` 24, `stroke-width` 2)"]
- **B-16** — `.dc-selo`: o mesmo `svg` de 12 px antes e as mesmas regras de borda, sombra, fundo e peso de B-6 (um componente de desenho só, exportado, sem arquivo novo). O texto da célula não muda. (AA-10) [pedido: "o mesmo desenho e a mesma regra do selo da linha 6"]

## Onde mexer
- `src/components/DesempenhoLicoes.tsx`: B-1 a B-6, B-13, B-15; exporta o componente dos desenhos.
- `src/components/DesempenhoCiclo.tsx`: B-7 e B-8 (marcação da faixa).
- `src/components/Desempenho.tsx`: a contagem dos filtros (B-9).
- `src/components/DesempenhoCausas.tsx`: B-15 e B-16.
- `src/components/desempenho-ciclo.css`: a primeira tela e as Lições. `src/components/desempenho-causas.css`: B-14 a B-16 de Causas. Regra que ficar sem uso sai junto.
- `src/i18n/desempenho.json`: só o espanhol das quatro frases de B-8.

Desenhos (`G` de `~/.local/state/professor/270/tela.js`, linhas 9 a 11): `viewBox="0 0 24 24"`, `fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round`, `aria-hidden`, com `data-desenho="<chave>"`.
- `volta`: `<path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4v7h-7"/>`
- `cedo`: `<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>`
- `sim`: `<path d="m5 12.5 4.5 4.5L19 7.5"/>`
- `texto`: `<path d="M5 6h14M5 12h14M5 18h8"/>`
- `trava`: `<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>`
- `seta`: `<path d="m6 9 6 6 6-6"/>`

As regras de origem estão em `~/.local/state/professor/270/tela.css` (`.ap-ciclo`, `.ap-pesa`, `.ap-filtro`, `.ap-th .esc`, `.ap-chip`, `.ap-ad`, `.ap-selo`, `.ap-det`, `.ap-pe`, `.w984`, `.w390`): copie trocando `ap-` pelas classes do site. NÃO abra `dados.py`, `confere.py`, `/dev/shm/prof-270` nem fotos (têm títulos reais).

## Armadilhas
- As medidas do anexo D continuam: a 1272 × 649 a página tem 649, faixa de 44, caixa de 267 e três lições de 66 (AA-1, AT-7a, AC-1, PG-1). Não mude alturas para caber o acabamento.
- `globals.css` pinta `button[aria-pressed="true"]` de `--color-ink` e dá borda e fundo a todo `button`: filtros e "Ver todas" precisam vencer os dois.
- A 1,5 de escala o navegador arredonda borda de 1 px para baixo: declare `1px` e `1.5px` como na amostra, não compense.
- `.desempenho-barra` e `[data-licao-i]` são usados por testes antigos; mantenha.
- A frase da lição e os títulos vêm do registro: não traduza. Cores só por `var(--...)`. Sem `dangerouslySetInnerHTML`: os desenhos são JSX.
- `tests/fixtures/aprendeu-textos.json` (já no patch) exige o mesmo espanhol de B-8 em `desempenho.json`.
- `tests/e2e/aprendeu-cena.ts` não muda.

## Context
- A base é `task/aprendeu-causas` (folhas 1 a 3). O servidor não muda: os tipos são os de `src/server/desempenho.ts` e `aprendeu.ts`.
- Textos: todos já estão em `src/i18n/desempenho.json`; nenhuma chave nova. `{n} de {m} · {pct}%` deixa de ser usada na tela e fica na tabela (a fixture dos 103 textos a exige).
- A folha saiu porque a parte 2 levou para o contrato as medidas da amostra e deixou de fora a aparência.

## Ciclo anterior

- causa: o teste exigia flex-end e borda maior que 1,05 px, que o navegador não devolve
- correcao: aceitar flow-end e 1 px; trava sem O que falta e sem ponto empilhado entram no contrato
- skill: factory-licoes

## Goal
Cada peça da tabela do anexo I está na página como na coluna "Como fica", a 1272 × 649, 984 e 390, nos três idiomas, sem mudar as alturas do anexo D.

## Rótulos
- O que mudou

## Bordas
- entrada: factory escolhida ou filtro muda a lista, e a contagem dos filtros é a das lições do recorte, sem depender do filtro escolhido (eval_2, AA-6).
- legado: lição sem `forma` é "só texto"; `onde` sem três dígitos vira "skill de lições da Factory" (eval_2, AT-9 e AA-9).
- colisao: lições com a mesma leitura ficam na ordem da rota, mesmo que a segunda tenha custado mais (eval_2, AA-2).
- tempo: lado com 0 tarefas e lado com 3 não têm percentual nem barra e não entram na escala; "tem lição desde {data}, cedo para dizer" na faixa com `de` 0 (eval_2, AA-3 e AA-1).
- falha: n/a — a folha não muda a busca; carregando e falha continuam os de hoje.
- real: frase de 160 letras, 112 de 199, 15 h 26 min, 27 h 49 min, 77 h 49 min e o nome de causa mais comprido cabem (eval_2, AA-1, AA-8 e AA-11).

## Success Criteria

```bash
# eval_1: typecheck, regra de cor, tabela de textos e os textos da fixture
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/static.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/desempenho-aprendeu.spec.ts 2>&1 | tail -40
}
# eval_2: o acabamento no navegador, com as medidas do anexo D e os antigos que mudam
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  test -f tests/e2e/aprendeu-acabamento.spec.ts || return 1
  export LD_LIBRARY_PATH=$HOME/miniconda3/envs/dev-env/lib
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/aprendeu-acabamento.spec.ts tests/e2e/aprendeu-tela.spec.ts tests/e2e/aprendeu-causas.spec.ts tests/e2e/desempenho-acertos.spec.ts tests/e2e/desempenho-causas-acabamento.spec.ts -g "AA-|AT-|AC-1|PG-|DA-T1|DC-A1" 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "typecheck, a regra de cor, a tabela de textos e o espanhol novo"
    runnable: bash
    check_type: deterministic
    verifies: [B-8]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "as 16 peças pelo estilo calculado a 1272 × 649 com deviceScaleFactor 1.5, a 984 e a 390, com o anexo D"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13, B-14, B-15, B-16]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 70
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1
eval_2
```

## Papéis
- supervisor: Isabel | agentspec:architect:genai-architect
- worker: Davi | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
