---
id: T-20261222-linhagem-d
title: "Linhagem: de onde vem cada tabela e coluna do painel"
titulo: "Linhagem: tabelas, colunas e parecer"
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
  - src/components/MaisPaginas.tsx
  - src/i18n/casca.json
  - src/lib/endereco.ts
  - README.md
  - README.pt-BR.md
  - README.es.md
  - CLAUDE.md
creates_paths:
  - src/server/linhagem.ts
  - src/app/linhagem/page.tsx
  - src/components/Linhagem.tsx
  - src/components/linhagem.css
  - src/i18n/linhagem.json
source_note: "F18a linhagem"
created: 2026-12-26T14:52:56Z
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
accepted_at: 2026-12-26T16:50:09Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Dora
signed_off_at: 2026-12-26T16:36:40Z
signed_off_sig: hmac-sha256-v3:705d1b9b:4b122ccb7cc98d8da95188fa433d6fbe08189e2a8aea198bea2d52c6bd314993
accepted_tier: 1
accepted_attempt_id: 70299c7a-13e0-459a-850e-c0e64765f254
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:4b122ccb7cc98d8da95188fa433d6fbe08189e2a8aea198bea2d52c6bd314993
acceptance_record_digest: sha256:395cf617dd1396326dc8116a75385971199fbe4326ef83ce2baaed577b59ad3b
---
Papel: worker Iris | especialista-telas; leia a definição dela e atue como tal.

# Linhagem: de onde vem cada tabela e coluna do painel

## Pedido do dono
Revisão 1, item 22 (spec `~/.local/share/factory/specs/350/v1.md`, F1):
- P1: "Se possível, nova aba no menu de 3 pontos com relacionamentos e linhagem das tabelas; clicar numa tabela e expandir com \"+\" ou setas para os dois lados; se possível, interativa por coluna, mostrando a origem."
- P2: "Nessa página, Claude Sonnet 5.6 em effort médio opina sobre a arquitetura (há star schema? ele não sabe como está a base operacional)."

- P3 (requisito R-4 da spec v1, escrito pela supervisora a partir do pedido): "As relações e origens DEVEM ser conferidas por teste contra o esquema real, para não apontar tabela ou coluna que não existe."
- P4 (requisito R-5 da spec v1): "A tela NÃO DEVE ler linhas das tabelas nem mudar o banco."
- P5 (requisito R-7 da spec v1): "Tudo DEVE funcionar nos três idiomas, nos dois temas e a 1248, 984 e 390 px."

Ordem do coordenador (26/12, depois da nota 9,0 do Designer): coluna sem prova mostra "nenhuma origem comprovada para esta coluna" no lado Origem, sem a origem da tabela; os três blocos alinhados ao topo, com o cartão central na altura do conteúdo; "esforço médio" / "esfuerzo medio" / "medium effort"; filtro de colunas com rótulo visível, contador `aria-live`, linhas de 44 px a 390 px. A amostra já tem filtro, "Limpar escolha" e o texto `aria-live`: siga-a.

## Behavior
- **B-1** — GIVEN o menu de três pontos WHEN o dono abre o cartão THEN "Linhagem" aparece por último, com o endereço `/linhagem`, e leva à página [pedido: "nova aba no menu de 3 pontos com relacionamentos e linhagem das tabelas"]
- **B-2** — GIVEN a página `/linhagem` WHEN carrega THEN cada tabela do banco aparece com as colunas e os tipos lidos do esquema, uma linha por tabela, sem nenhuma linha de dado [pedido: "relacionamentos e linhagem das tabelas"]
- **B-3** — GIVEN uma tabela escolhida WHEN o dono aperta "+" (Ver origem, Ver destino) THEN o lado da origem e o do destino expandem, com as tabelas e fontes ligadas a ela, até três níveis [pedido: "setas para os dois lados"]
- **B-4** — GIVEN uma coluna escolhida WHEN o registro prova a origem THEN o lado Origem mostra a origem e o arquivo que a prova; sem prova, o lado Origem diz "nenhuma origem comprovada para esta coluna" e não mostra a origem da tabela como se fosse dela [pedido: "interativa por coluna, mostrando a origem"]
- **B-5** — GIVEN o mapa WHEN conferido com o esquema que `openDb` cria THEN falha se citar tabela ou coluna que não existe, se faltar tabela ou coluna no mapa, ou se uma prova citar arquivo que não existe [pedido: "não apontar tabela ou coluna que não existe"]
- **B-6** — GIVEN a página `/linhagem` WHEN é aberta THEN o parecer aparece com autor, modelo, esforço médio e data (26/12/2026), e nenhuma chamada a modelo acontece [pedido: "Nessa página, Claude Sonnet 5.6 em effort médio opina sobre a arquitetura"]
- **B-7** — GIVEN a página `/linhagem` WHEN é montada no servidor THEN ela só lê o esquema (`openDb` com `readOnly: true`; `sqlite_master` e `PRAGMA table_info`), não lê linha de tabela e não escreve nada [pedido: "ler linhas das tabelas nem mudar o banco"]
- **B-8** — GIVEN a página WHEN o dono troca idioma, tema ou largura (1248, 984 e 390 px) THEN o texto fica nos três idiomas, o filtro tem rótulo visível, o contador é `aria-live`, as linhas têm 44 px ou mais a 390 px, e não há rolagem horizontal [pedido: "nos três idiomas, nos dois temas e a 1248, 984 e 390 px"]

## Context
- **Esquema real.** `src/server/db.ts`, `SCHEMA` (linhas 5 a 62), mais migrações que acrescentam colunas (`PAPEL_COLUMNS`, `FROM_V2`, `FROM_V4_COLUMNS`). Doze tabelas: `run`, `event`, `usage`, `decision`, `judgment`, `edge`, `cost_state`, `cursor`, `ingest_issue`, `meta`, `item_evento`, `mudanca_situacao`. Por isso o teste compara com o esquema que `openDb` cria, não com o texto de `SCHEMA`. A amostra lista só onze: falta `mudanca_situacao`, e o teste de unidade precisa pegar isso.
- **Menu.** `src/components/MaisPaginas.tsx`, `PAGINAS` (cinco entradas). `tests/unit/docs.spec.ts:37` lê o menu por regex `nome: "X", href: "/y"` numa linha só: a entrada nova usa o mesmo formato. O texto do botão e do cartão ("Mais páginas: …") é uma chave de `src/i18n/casca.json`; trocar a lista troca a chave, e `idioma.spec.ts` (ID-1) proíbe a mesma chave em dois arquivos de `src/i18n`.
- **Compilação.** `tsconfig.json` inclui `**/*.ts`: o `next build` confere também `tests/`. Por isso o teste de unidade importa `src/server/linhagem` por `import()` com o caminho numa variável; um import estático quebraria a compilação da base antes de o módulo existir.
- **Testes antigos que citam o menu** (ajustados no `testes.patch`, commitado antes da assinatura; o WORKER do laço não mexe em `tests/`): `tests/e2e/agentes-lista.spec.ts` (LS-1: regex e contagem de cinco para seis); `tests/e2e/menu-da-barra.spec.ts` (`TEXTOS` nos três idiomas e `toHaveCount(5)` para seis, linha 107); `tests/e2e/tipos-tela.spec.ts` (TT-1: regex do botão); `tests/e2e/visual-geral.spec.ts` (V3: lista de nomes); `tests/e2e/menu-390.spec.ts` (MN-1: itens da barra); `tests/e2e/casca.spec.ts` (C7: ordem do Tab); `tests/fixtures/idioma/casca.json` (as duas chaves do menu); `tests/e2e/endereco.spec.ts` (MAIS: `/linhagem`, `/linaje` e `/lineage`; EN-2 e EN-3). Novo: `tests/fixtures/idioma/linhagem.arquivos`, com os arquivos de tela novos (regra de idioma).
- **Parecer.** Texto fixo, pt/es/en, inserido abaixo como está em `parecer.json` (bloco JSON). Autor Claude Sonnet 5.6, esforço médio, 26/12/2026, versão 1, revisado por outro WORKER. "Em parte" é a resposta: a amostra dizia "Não" e não vale.
- **Amostra aprovada (Designer 9,0).** `~/.local/state/obs-t350/amostra.html`. Os textos vêm do objeto `T` dela (perto da linha 200 a 260); o CSS essencial e a tabela de peças estão abaixo. A amostra é desenho: a origem de cada coluna e de cada tabela na `DADOS` é rascunho. Cada origem só entra com prova de código (arquivo existente, que cita a coluna); sem prova, "sem prova de origem" (e, no lado Origem, "nenhuma origem comprovada para esta coluna").
- **Endereços.** Cada idioma tem o seu: `/linhagem`, `/linaje` e `/lineage`, por `src/lib/endereco.ts` (`PAGINAS`: `["linhagem", "linaje", "lineage"]`), como as outras abas. Decidido pelo coordenador (26/12): o arquivo entra na lista de escrita e a rota `/api/linhagem` sai, para ficar em doze arquivos.
- **Fora.** Coluna "Usada em" (não há prova por código de em quais telas uma coluna é usada): fica fora. Comentário no banco: fora (mudaria o esquema). Chamada ao vivo a modelo: fora (D1). Migração: fora (D2).
- **Dados.** Repositório público: só dado inventado. O mapa tem nomes de tabelas e colunas (schema) e textos; nenhuma linha de tabela, nenhum nome de projeto, nenhum caminho pessoal.

## Ciclo anterior

- causa: dois testes pediam idioma com menu fechado e rótulo antigo
- correcao: testes corrigidos e provados contra o código guardado
- skill: factory-licoes

## Goal
B-1 a B-8 passam. `eval_1` (tipos e unidade) e `eval_2` (telas) verdes. Na base, os testes novos ficam vermelhos pelo motivo previsto: módulo `src/server/linhagem` ausente (unidade) e menu sem Linhagem / página `/linhagem` inexistente (tela).

## Onde mexer (arquivo e função)
Doze arquivos fora de `tests/` (sete de alteração e cinco novos), no limite de doze por folha (COMUM, "No máximo 12 arquivos"). Peças:

| Peça | Arquivo | O que faz |
|---|---|---|
| Entrada do menu | `src/components/MaisPaginas.tsx` | uma linha nova em `PAGINAS`: `{ nome: "Linhagem", href: "/linhagem", frase: "…", tracos: […] }`, no formato que o `docs.spec` lê; a lista do `aria-label` do botão e do cartão ganha "e Linhagem" (ver textos) |
| Mapa | `src/server/linhagem.ts` | `MAPA` (tabelas, colunas, relações, fontes com prova) e `confereMapa(mapa, esquema)`, que devolve a lista de problemas (vazia = ok); só dados e função pura, sem SQL |
| Página (componente de servidor) | `src/app/linhagem/page.tsx` | `export const dynamic = "force-dynamic"`; título "Linhagem · Agent Observatory"; abre o banco com `openDb(caminho, { readOnly: true })` pelo mesmo caminho que as rotas usam, lê só `sqlite_master` e `PRAGMA table_info`, junta com o mapa e passa os dados a `Linhagem.tsx`; nenhum `SELECT` de linha |
| Tela | `src/components/Linhagem.tsx` (`"use client"`) | frase, lista de tabelas, diagrama de três blocos (Origem, Tabela escolhida, Destino), filtro e colunas, barra de escolha ao vivo, parecer |
| Estilo | `src/components/linhagem.css` | o CSS essencial abaixo; cores só por `var(--...)` |
| Textos | `src/i18n/linhagem.json` | textos da tela e o parecer, cada chave em português com `["espanhol", "inglês"]`; sem repetir chave de outro arquivo |
| Casca | `src/i18n/casca.json` | "Linhagem" (pt/es/en) e as duas chaves do menu trocadas pela lista nova |
| Endereço | `src/lib/endereco.ts` | `PAGINAS`: linha `["linhagem", "linaje", "lineage"]`, como as outras abas; o endereço de cada idioma sai daqui |
| Documentação | `README.md`, `README.pt-BR.md`, `README.es.md` | tela **Linhagem** / **Linhagem** / **Linaje** / **Lineage** na seção das telas, nos três; mesmo texto de comando |
| Documentação | `CLAUDE.md` | linha `linhagem` na tabela de páginas de `src/app` e linha em "Onde cada conta mora" para `src/server/linhagem.ts` (sem linha de rota) |

Testes (fora dos doze): `tests/unit/linhagem.spec.ts`, `tests/e2e/linhagem.spec.ts`, `tests/fixtures/idioma/linhagem.arquivos`, e o `testes.patch` dos testes antigos.

**Forma do mapa.** Cada tabela: `{ nome, funcao: {pt, es, en}, colunas: [{ nome, tipo, pk, origem }] }`. `origem` é `null` (sem prova) ou `{ de: "tabela ou fonte", prova: "arquivo" }`. Relação: `{ de, coluna, para, prova }` lê-se "A tem a coluna que aponta para B". Então: origem de A é B (e as fontes que a preenchem); destino de B é A. `fontes`: `{ id, nome: {pt, es, en}, prova }`, para o que vem de fora do banco.

**Testes de A-4 (em `confereMapa`):** tabela ou coluna citada que não existe no esquema; tabela ou coluna do esquema que falta no mapa; `prova` com arquivo inexistente ou que não contém o nome da coluna.

**Lado Origem sem prova (ordem 1 do coordenador).** Coluna com `origem: null`: o lado Origem diz "nenhuma origem comprovada para esta coluna" (es: "ningún origen comprobado para esta columna"; en: "no origin proven for this column"; chave nova, proposta de tradução, o WORKER pode ajustar só o texto). Não mostra a origem da tabela.

**Blocos alinhados (ordem 2).** `.colunas-3` com `align-items: start`; `.raiz` com `align-self: start`, na altura do conteúdo (a amostra usa `center`; troque).

**Esforço (ordem 3).** Linha do autor: pt "26/12/2026 · autor: Claude Sonnet 5.6, esforço médio · versão 1 · revisado por outro WORKER"; es "26/12/2026 · autor: Claude Sonnet 5.6, esfuerzo medio · versión 1 · revisado por otro WORKER"; en "2026-12-26 · author: Claude Sonnet 5.6, medium effort · version 1 · reviewed by another WORKER". Nenhum "effort" no texto em português.

**Filtro (ordem 4).** `label` visível "Filtrar colunas" / "Filtrar columnas" / "Filter columns", com `input type="search"`; contador `p` com `aria-live="polite"` e `data-contador`; "Limpar escolha" / "Limpiar elección" / "Clear choice" na barra de escolha, que também é `aria-live="polite"`. Linhas `tr` com `min-height: 44px` até 720 px (cobre 390), e botões de coluna com 44 px.

**Textos da tela.** O objeto `T` da amostra, sem `usada_em`, `Usada em` e sem a resposta antiga ("Não."): o texto da resposta vem do parecer. Os textos novos: "Linhagem" (es "Linaje", en "Lineage"); a frase pt "De onde vem cada tabela e coluna do banco do painel, e para onde vai cada uma." com a versão de `T.frase`; menu: pt "Mais páginas: Desempenho, Ingestão, Agentes, Bots, Tipos de Tarefas e Linhagem" / es "Más páginas: Desempeño, Ingesta, Agentes, Bots, Tipos de Tareas y Linhagem" / en "More pages: Performance, Ingestion, Agents, Bots, Task Types and Lineage"; e "{pagina}. Mais páginas: …" com a mesma lista.
Frase do cartão do menu (chave nova em `casca.json`): pt "De onde vem cada tabela e coluna, e como se ligam." / es "De dónde viene cada tabla y columna, y cómo se conectan." / en "Where each table and column comes from, and how they connect."

**Parecer, JSON completo** (`parecer.json`, nos três idiomas, sem alteração):

```json
{
  "pergunta": {
    "pt": "Há star schema?",
    "es": "¿Hay un esquema en estrella (star schema)?",
    "en": "Is there a star schema?"
  },
  "resposta": {
    "pt": "Em parte",
    "es": "En parte",
    "en": "Partly"
  },
  "razoes": [
    {
      "pt": "Há um centro: cada consumo do modelo e cada acontecimento apontam para uma execução.",
      "es": "Hay un centro: cada consumo del modelo y cada evento apuntan a una ejecución.",
      "en": "There is a center: each model usage record and each event points to a run."
    },
    {
      "pt": "Modelo, projeto e data não têm tabelas próprias: são textos repetidos nas linhas.",
      "es": "Modelo, proyecto y fecha no tienen tablas propias: son textos repetidos en las filas.",
      "en": "Model, project and date have no tables of their own: they are text repeated in the rows."
    },
    {
      "pt": "As execuções também se ligam entre si (por exemplo, quem abriu quem), formando uma rede e não só uma estrela.",
      "es": "Las ejecuciones también se enlazan entre sí (por ejemplo, quién abrió a quién), formando una red y no solo una estrella.",
      "en": "Runs also link to each other (for example, who started whom), forming a network and not just a star."
    },
    {
      "pt": "As tarefas do Orca não têm tabela própria: a lista fica dentro de um único bloco de texto. Só os acontecimentos de cada tarefa, como os comentários, têm tabela.",
      "es": "Las tareas de Orca no tienen tabla propia: la lista está dentro de un solo bloque de texto. Solo los eventos de cada tarea, como los comentarios, tienen tabla.",
      "en": "Orca tasks have no table of their own: the list sits inside a single block of text. Only each task's events, such as comments, have a table."
    },
    {
      "pt": "O registro de consumo guarda as quantidades; o custo estimado sobre ele é calculado na leitura, com a tabela de preços. O custo que a própria fonte informa é guardado em outra tabela.",
      "es": "El registro de consumo guarda las cantidades; el costo estimado a partir de él se calcula al leer, con la tabla de precios. El costo que informa la propia fuente se guarda en otra tabla.",
      "en": "The usage record stores the quantities; the cost estimated from it is calculated when read, using the price table. The cost reported by the source itself is stored in another table."
    }
  ],
  "limites": [
    {
      "pt": "Não abri o banco real: volume, velocidade e qualidade dos dados não foram conferidos.",
      "es": "No abrí la base de datos real: no se comprobaron el volumen, la velocidad ni la calidad de los datos.",
      "en": "I did not open the real database: data volume, speed and quality were not checked."
    },
    {
      "pt": "Li o código que cria o banco, grava os dados, deduz as ligações e guarda as conversas; do código que faz as contas, só trechos.",
      "es": "Leí el código que crea la base de datos, graba los datos, deduce los vínculos y guarda las conversaciones; del código que hace los cálculos, solo fragmentos.",
      "en": "I read the code that creates the database, saves the data, infers the links and stores the conversations; of the code that does the calculations, only excerpts."
    },
    {
      "pt": "Não li o código que lê cada fonte nem os arquivos que o painel guarda fora do banco.",
      "es": "No leí el código que lee cada fuente ni los archivos que el panel guarda fuera de la base de datos.",
      "en": "I did not read the code that reads each source or the files the dashboard keeps outside the database."
    }
  ]
}
```

**CSS essencial** (da amostra, a partir do cabeçalho; tokens vêm de `globals.css`, não se copiam):

```css
*, *::before, *::after { box-sizing: border-box; }
body { margin: 0; min-height: 100svh; display: flex; flex-direction: column; background: var(--color-canvas); color: var(--color-body); font: 14px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.mono, .mono * { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
:focus-visible { outline: 2px solid var(--color-strong); outline-offset: 2px; }
button, .idiomas a { font: inherit; color: var(--color-ink); background: var(--color-subtle); border: 1px solid var(--color-control-border); border-radius: 4px; padding: 2px 8px; cursor: pointer; }
a { color: var(--color-ink); }
p { margin: 0; }
h1 { font-size: 20px; line-height: 28px; font-weight: 600; margin: 0; color: var(--color-ink); }
h2 { font-size: 16px; line-height: 24px; font-weight: 600; margin: 0; color: var(--color-ink); }
h3 { font-size: 14px; line-height: 20px; font-weight: 600; margin: 0; color: var(--color-ink); }

/* cabeçalho: a barra de 48 px das outras abas (globals.css, header.top) */
header.top { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; min-height: 48px; padding: 4px 16px; background: var(--color-subtle); border-bottom: 1px solid var(--color-border); }
/* a partir de 1100 px: uma linha de 48 px; de 721 a 1099, duas (marca, idioma e tema; depois as abas numa faixa própria), como em globals.css */
@media (min-width: 1100px) { header.top { padding: 0 24px; flex-wrap: nowrap; height: 48px; } }
@media (min-width: 721px) and (max-width: 1099px) { header.top { padding: 6px 24px; } header.top nav { order: 3; flex: 1 0 100%; } }
header.top .marca { font-weight: 700; color: var(--color-ink); margin-right: 8px; white-space: nowrap; }
header.top nav { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
header.top nav a { display: inline-flex; align-items: center; height: 32px; padding: 0 10px; color: var(--color-body); text-decoration: none; border-bottom: 2px solid transparent; border-radius: var(--radius-sm); white-space: nowrap; }
header.top button.mais { display: inline-flex; align-items: center; justify-content: center; gap: 13px; height: 32px; padding: 0 8px; border: 0; border-bottom: 2px solid var(--color-strong); border-radius: var(--radius-sm); background: none; color: var(--color-ink); font-weight: 700; white-space: nowrap; }
header.top button.mais .pontos { display: flex; gap: 3px; }
header.top button.mais .pontos i { width: 4px; height: 4px; border-radius: 50%; background: var(--color-ink); }
.lado-direito { display: flex; align-items: center; gap: 8px; margin-left: auto; }
.idiomas { display: flex; gap: 4px; }
.idiomas a { display: inline-flex; align-items: center; justify-content: center; min-width: 40px; height: 32px; text-decoration: none; }
.idiomas a[aria-current="true"] { border: 2px solid var(--color-ink); }
.tema { width: 32px; height: 32px; padding: 0; display: inline-grid; place-items: center; }
.tema svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }

/* página: sem cartão em volta das listas; a escolhida é a única com fundo de --color-subtle */
main.shell { flex: 1 0 auto; width: calc(100% - 32px); max-width: 1280px; margin: 16px auto 24px; }
@media (min-width: 900px) { main.shell { width: calc(100% - 48px); } }
.frase { margin: 4px 0 0; color: var(--color-muted); max-width: 72ch; }
section { margin-top: 28px; min-width: 0; }
.ajuda { margin: 4px 0 8px; color: var(--color-muted); max-width: 72ch; }

/* lista das tabelas: uma linha por tabela; a escolhida tem fundo --color-subtle e contorno de 2 px na cor de tinta */
ul.tabelas { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.tabela { display: grid; grid-template-columns: minmax(0, 170px) minmax(0, 1fr) auto minmax(0, 200px); grid-template-areas: "nome funcao qtd marca"; align-items: center; gap: 4px 16px; width: 100%; min-height: 24px; padding: 6px 12px; text-align: left; background: transparent; border: 2px solid transparent; border-radius: var(--radius-md); }
.tabela[aria-pressed="true"] { background: var(--color-subtle); border-color: var(--color-ink); }
.tabela .nome { grid-area: nome; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 14px; font-weight: 600; color: var(--color-ink); }
.tabela .funcao { grid-area: funcao; color: var(--color-muted); min-width: 0; }
.tabela .qtd { grid-area: qtd; color: var(--color-muted); white-space: nowrap; }
.tabela .marca-tab { grid-area: marca; }
@media (max-width: 900px) {
  .tabela { grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "nome qtd" "funcao funcao" "marca marca"; }
}
@media (max-width: 1199px) { .tabela { min-height: 44px; } }
.marca-tab { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; color: var(--color-body); }
.ic { width: 14px; height: 14px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.ic-ok { color: var(--ok-t); }
.ic-alerta { color: var(--color-warn); }

/* diagrama: três colunas a partir de 1200 px com linhas SVG; abaixo, empilhadas com as mesmas listas */
.diagrama { position: relative; margin-top: 12px; }
.escolha { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; min-height: 32px; margin-bottom: 12px; }
.escolha-txt { color: var(--color-body); overflow-wrap: anywhere; }
.escolha .limpar { min-height: 24px; }
@media (max-width: 1199px) { .escolha .limpar { min-height: 44px; } }
.colunas-3 { display: grid; gap: 24px; align-items: start; }
@media (min-width: 1200px) { .colunas-3 { grid-template-columns: minmax(0, 1fr) 230px minmax(0, 1fr); column-gap: 88px; } }
.lado { min-width: 0; }
.cab-lado { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; margin-bottom: 8px; }
.cab-lado .vem { font-size: 12px; color: var(--color-muted); }
.raiz { align-self: center; position: relative; z-index: 1; padding: 12px; background: var(--color-subtle); border: 2px solid var(--color-ink); border-radius: var(--radius-lg); display: grid; gap: 4px; }
.raiz .rotulo { font-size: 12px; color: var(--color-muted); }
.raiz .nome-raiz { font-size: 16px; font-weight: 600; color: var(--color-ink); }
.raiz .funcao-raiz, .raiz .qtd { color: var(--color-muted); }
svg.linhas { position: absolute; inset: 0; width: 100%; height: 100%; display: none; overflow: visible; pointer-events: none; }
@media (min-width: 1200px) { svg.linhas { display: block; } }
svg.linhas path { fill: none; stroke: var(--color-muted); stroke-width: 1.5; }
svg.linhas path.forte { stroke: var(--color-ink); }
svg.linhas path.apagada { opacity: 0.4; }
svg.linhas marker path { fill: var(--color-muted); }
svg.linhas marker#seta-forte path { fill: var(--color-ink); }

/* árvore: cada nível 16 px à direita; o nó é uma linha com nome, selo e botão */
ul.arvore { list-style: none; margin: 0; padding: 0; }
ul.arvore ul { list-style: none; margin: 0 0 0 16px; padding: 0; }
li.no { margin-top: 6px; min-width: 0; }
.no-linha { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; min-height: 36px; padding: 4px 8px; background: var(--color-subtle); border: 1px solid var(--color-border); border-radius: var(--radius-md); }
/* fora do caminho da coluna escolhida: sem fundo, só a borda a 40% da cor de tinta; o texto segue em muted (4,5:1 ou mais) */
.no-linha.apagado { background: transparent; border-color: color-mix(in srgb, var(--color-ink) 40%, transparent); }
.no-linha.apagado .no-nome, .no-linha.apagado .no-nome.tab, .no-linha.apagado .no-det { color: var(--color-muted); }
.no-linha.apagado .selo, .no-linha.apagado .faixa-no { background: transparent; color: var(--color-muted); border-color: color-mix(in srgb, var(--color-ink) 40%, transparent); }
.no-linha.apagado .faixa-no { border-left-color: color-mix(in srgb, var(--color-warn) 40%, transparent); }
.no-nome { font-weight: 500; min-width: 0; }
.no-nome.tab { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-weight: 600; color: var(--color-ink); }
.no-det { font-size: 12px; color: var(--color-muted); }
.selo { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; line-height: 16px; padding: 1px 6px; border: 1px solid var(--color-border); border-radius: 4px; color: var(--color-body); background: var(--color-canvas); }
.selo .ic { width: 12px; height: 12px; }
.faixa-no { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; line-height: 16px; padding: 1px 6px; border-left: 3px solid var(--color-warn); background: var(--color-canvas); color: var(--color-body); }
.faixa-no .ic { width: 12px; height: 12px; }
.expande { min-height: 24px; margin-left: auto; font-size: 13px; white-space: nowrap; }
.lado > .expande { display: inline-block; min-height: 24px; }
@media (max-width: 1199px) { .expande, .lado > .expande { min-height: 44px; } }
.vazio { margin: 4px 0; color: var(--color-muted); }

/* faixa laranja: o registro não liga a coluna (ou a tabela) a nenhuma fonte */
.faixa { display: flex; gap: 8px; align-items: flex-start; margin-top: 4px; padding: 8px 10px; background: var(--color-canvas); border-left: 3px solid var(--color-warn); border-radius: var(--radius-sm); }
.faixa .ic { margin-top: 3px; }
.faixa strong { font-weight: 600; color: var(--color-body); }
.faixa-txt { color: var(--color-body); font-size: 13px; }

/* colunas da tabela escolhida: filtro e contador acima; cada coluna é uma linha da tabela */
.colunas-tit { margin-top: 24px; }
.filtro { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px 16px; margin: 4px 0 8px; }
.filtro label { display: grid; gap: 4px; font-size: 12px; color: var(--color-muted); }
.filtro input { font: inherit; color: var(--color-body); background: var(--color-subtle); border: 1px solid var(--color-control-border); border-radius: 4px; padding: 4px 8px; min-height: 24px; width: min(280px, 100%); }
.filtro .contador { margin: 0; color: var(--color-muted); white-space: nowrap; }
@media (max-width: 899px) { .filtro input { min-height: 44px; } }
table.colunas { width: 100%; border-collapse: collapse; margin-top: 4px; }
table.colunas th, table.colunas td { padding: 6px 8px; text-align: left; vertical-align: middle; border-bottom: 1px solid var(--color-border); }
table.colunas th { font-size: 12px; font-weight: 500; color: var(--color-muted); }
table.colunas .num { text-align: right; white-space: nowrap; }
table.colunas .botao-col { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-weight: 600; text-align: left; min-height: 24px; padding: 2px 6px; background: transparent; border: 2px solid transparent; border-radius: 4px; }
table.colunas .botao-col[aria-pressed="true"] { background: var(--color-subtle); border-color: var(--color-ink); }
table.colunas tr[hidden] { display: none; }
.chave { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.sem { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.sem .ic { width: 12px; height: 12px; }
/* abaixo de 900 px: cada coluna é uma linha de 2 linhas (nome e tipo · papel; origem e telas), alvo de 44 px */
@media (max-width: 899px) {
  table.colunas thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
  table.colunas, table.colunas tbody { display: block; width: 100%; }
  table.colunas tr { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; grid-template-areas: "nome tipo papel" "origem origem telas"; align-items: center; column-gap: 12px; min-height: 44px; padding: 6px 0; border-bottom: 1px solid var(--color-border); }
  table.colunas tr[hidden] { display: none; }
  table.colunas td { display: block; min-width: 0; padding: 0; border: 0; }
  table.colunas td:nth-child(1) { grid-area: nome; }
  table.colunas td:nth-child(2) { grid-area: tipo; }
  table.colunas td:nth-child(3) { grid-area: papel; }
  table.colunas td:nth-child(3)::before { content: "· "; color: var(--color-muted); }
  table.colunas td:nth-child(4) { grid-area: origem; font-size: 13px; }
  table.colunas td:nth-child(5) { grid-area: telas; text-align: right; white-space: nowrap; }
  table.colunas .botao-col { min-height: 44px; width: 100%; padding: 2px 0; }
}

/* parecer: a leitura tem 72 caracteres de largura */
section.card { background: var(--color-subtle); border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: 16px; box-shadow: var(--shadow-sm); }
.assin { margin-top: 4px; font-size: 13px; color: var(--color-muted); max-width: 72ch; }
dl.parecer { max-width: 72ch; margin: 8px 0 0; }
dl.parecer dt { margin-top: 12px; font-weight: 600; color: var(--color-ink); }
dl.parecer dd { margin: 4px 0 0; }
.resp { font-weight: 600; }
dl.parecer ol, dl.parecer ul { margin: 4px 0 0; padding-left: 20px; }
dl.parecer li + li { margin-top: 4px; }
.rodape { margin-top: 24px; font-size: 12px; color: var(--color-muted); max-width: 72ch; }
```

## Bordas
- entrada: tabela sem coluna nenhuma, ou tabela nova no esquema que o mapa ainda não tem; coluna com `origem: null` (tests/unit/linhagem.spec.ts, eval_1; tests/e2e/linhagem.spec.ts, eval_2)
- legado: banco antigo com as migrações (colunas `papel`, `effort`) e sem `mudanca_situacao`; banco criado do zero (tests/unit/linhagem.spec.ts, eval_1)
- colisao: coluna escolhida e filtro ativo ao mesmo tempo; abrir "+" de um lado com o outro aberto (tests/e2e/linhagem.spec.ts, eval_2)
- tempo: sem data no esquema além do parecer; o parecer é a mesma data em qualquer dia (n/a para o cálculo; tests/unit/linhagem.spec.ts, eval_1)
- falha: arquivo de prova apagado; página sem banco (erro explícito, não lista vazia disfarçada) (tests/unit/linhagem.spec.ts, eval_1)
- real: 1248, 984 e 390 px, claro e escuro, pt e es (tests/e2e/linhagem.spec.ts, eval_2)

## Success Criteria

```bash
# eval_1: tipos, unidade do mapa e varreduras (curto; sem build e sem navegador)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  for f in tests/unit/linhagem.spec.ts tests/unit/docs.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts tests/unit/endereco.spec.ts; do test -f "$f" || return 1; done
  ( set -o pipefail; { npm run typecheck && timeout 120 nice -n 10 npx vitest run tests/unit/linhagem.spec.ts tests/unit/docs.spec.ts tests/unit/idioma.spec.ts tests/unit/static.spec.ts tests/unit/endereco.spec.ts --maxWorkers=2 --testTimeout=30000; } 2>&1 | tail -40 )
}

# eval_2: telas (build fora da trava; cada arquivo do playwright em uma chamada, porque vários arquivos saem 0 se um existir)
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  for f in tests/e2e/linhagem.spec.ts tests/e2e/agentes-lista.spec.ts tests/e2e/tipos-tela.spec.ts tests/e2e/menu-da-barra.spec.ts tests/e2e/menu-390.spec.ts tests/e2e/casca.spec.ts tests/e2e/endereco.spec.ts; do test -f "$f" || return 1; done
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  ( set -o pipefail; npm run build 2>&1 | tail -40 ); rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; [ "$rc" -eq 0 ] || return "$rc"
  prova() { ( set -o pipefail; flock /tmp/agent-observatory-e2e.lock npx playwright test -g "$1" "$2" 2>&1 | tail -40 ) || return $?; }
  prova "LN-" tests/e2e/linhagem.spec.ts && prova "LS-1" tests/e2e/agentes-lista.spec.ts && prova "TT-1" tests/e2e/tipos-tela.spec.ts && prova "A-2|A-6" tests/e2e/menu-da-barra.spec.ts && prova "MN-1" tests/e2e/menu-390.spec.ts && prova "C7" tests/e2e/casca.spec.ts && prova "EN-2|EN-3" tests/e2e/endereco.spec.ts
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "mapa confere com o esquema real (tabelas, colunas, relações e provas), a página só lê o esquema, nenhuma chamada a modelo, docs e idioma em dia"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "menu com Linhagem, expansão para os dois lados, coluna com e sem prova, parecer, filtro e contador, três idiomas, 1248, 984 e 390 px; e os testes antigos do menu no caso que muda"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-6, B-8]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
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

Designer: a folha só fecha depois de olhar as fotos a 1248 × 790 (escuro) e a 984 × 662 (claro), em pt e es, contra a amostra; a nota de 9 ou mais é do Designer, não do teste.

## Papéis
- supervisor: Dora | agentspec:architect:genai-architect
- worker: Iris | especialista-telas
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
