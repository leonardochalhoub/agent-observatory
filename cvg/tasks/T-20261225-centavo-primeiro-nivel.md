---
id: T-20261225-centavo-primeiro-nivel
title: "Tokenomics: each cent has an owner, first level"
titulo: "Cada centavo tem dono: o primeiro nível"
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
  - src/server/tokenomics.ts
  - src/app/tokenomics/page.tsx
  - src/components/tokenomics.css
  - src/i18n/tokenomics.json
  - tests/e2e/tokenomics-historia.spec.ts
  - tests/e2e/tokenomics-equipe.spec.ts
creates_paths:
  - src/lib/gastos.ts
  - src/server/gastos.ts
  - src/components/tokenomics/centavo.tsx
  - tests/unit/centavo-conta.spec.ts
  - tests/unit/centavo-servidor.spec.ts
  - tests/e2e/centavo-dados.ts
  - tests/e2e/centavo-primeiro-nivel.spec.ts
  - tests/fixtures/idioma/tokenomics-centavo.arquivos
source_note: "spec F96 tokenomics-centavo, parte 1 (pedido do dono em 24/12/2026, spec v2)"
created: 2026-12-25T03:50:00Z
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
evidence_refs: []

tests:
  paths:
    - tests/unit/centavo-conta.spec.ts
    - tests/unit/centavo-servidor.spec.ts
    - tests/e2e/centavo-primeiro-nivel.spec.ts
    - tests/e2e/tokenomics-historia.spec.ts
    - tests/e2e/tokenomics-equipe.spec.ts
---
Papel: worker Luna | especialista-telas; leia a definição dela e atue como tal.
Modelo de partida: Sonnet 5.6 `medium` (número que muda em quatro lugares e medida de tela).

# Tokenomics: cada centavo tem dono, primeiro nível

## Pedido do dono
- P1 (24/12/2026 19:07, chat do dono): "adicione texto falando que os tokens da factory são gastos diretamente com supervisors e workers especialistas, e falar sobre isso, mostrar algo. isso mostra que o dinheiro foi mapeado desde a origem até o último centavo em tempo real."
- P2 (24/12/2026 18:26, chat do dono): "você mostra poucos números, gráficos interativos, especialmente em relação a números reais in and out que temos a cada layer até o mais granular."
- P3 (24/12/2026 19:30, chat do dono): "Em todas as apresentações de números, mediana é sim uma boa medida, porém o p90 e o p99 são muito importantes também"
- Pedido da execução (coordenador, 25/12/2026, que segue P1 a P3): "total do período dividido entre SUPERVISORES, WORKERS e conversas com os bots"; "segue período e factory"; "somando em centavos como aparecem na tela".
- Decisão D5 da spec (vetável pelo dono, não é palavra dele): "O preço de tabela é o que custaria pela API".
- Requisito R-10 da spec (vetável pelo dono, não é palavra dele): "funcionar com mouse, toque e teclado, em 1272, 984 e 390 px, no claro e no escuro, nos três idiomas, sem rolar para o lado".
- Decisão D1 da spec (vetável): o centavo que sobra ou falta vai para a parte que o arredondamento mais mudou.

## Context
- A aba Tokenomics já mostra "O que saiu" (`section#b3`). Este bloco entra logo depois dele, antes das camadas da tarefa 294 (que não são desta folha).
- O total do bloco é o do FinOps no mesmo período (`finops()` em `src/server/metrics.ts`, campo `total`). Ele já é calculado com `callsByRun` em `montaContas` (`src/server/tokenomics.ts`); esta folha reusa essa leitura e não faz consulta nova ao banco.
- As peças que a conta reusa, sem copiar: `callsByRun` (metrics.ts), `donasDe` e `seguemATarefa` (factories.ts) para a factory de cada execução, `papeisDoGrafo` (papeis.ts) para o papel, `run.kind = 'bot'` para bot, `run.especialista` para a especialidade, `repoOf` (label.ts) para o nome do bot como Execuções mostra, `dolar` e `porcento` (format.ts e numero.ts) para os textos.
- A spec completa está na pasta de specs do dono, fora deste repositório (SPEC_F96_TOKENOMICS_CENTAVO.md). Nenhum número real ou nome real entra aqui: os testes usam dados inventados ("Padaria Aurora", "Horta Vizinha", "bot atendimento-vale").

## Goal
A aba mostra, logo depois de "O que saiu", o bloco "Cada centavo tem dono": o título, o texto que diz que o token da factory vai direto para SUPERVISORES e WORKERS especialistas, com quantos centavos de cada dólar dentro da factory foram para eles, e o primeiro nível do gasto, em cinco fatias (supervisores, workers, juízes, outros agentes da factory e conversas com os bots). As fatias somam o total centavo por centavo. Segue o período e a factory da página. Cliques, últimas chamadas e ao vivo ficam fora desta folha.

## Behavior
- **B-1** texto e título. O bloco tem o título "Cada centavo tem dono" e, logo abaixo, a frase "O token gasto na factory vai direto para SUPERVISORES e WORKERS especialistas.", seguida da frase de centavos (D-B). [pedido: "adicione texto falando que os tokens da factory são gastos diretamente com supervisors e workers especialistas"] Prova: CP-1, CP-5.
- **B-2** centavo que fecha. Todo número do primeiro nível é mostrado em centavos. As cinco fatias somam o total mostrado, centavo por centavo; o centavo que sobra ou falta vai para a fatia que o arredondamento mais mudou (D-A). O total é o do FinOps no mesmo período e factory. [pedido: "até o último centavo em tempo real"] Prova: CU-1, CU-2, CS-1, CP-1.
- **B-3** primeiro nível. Cinco linhas, na ordem: Supervisores, Workers, Juízes e Outros agentes (gasto dentro de uma factory, por papel), e Conversas com os bots (todo gasto fora das factories, com o mesmo peso, inclusive o de bot dentro de factory). Cada linha mostra o valor e a porcentagem do total. [pedido: "total do período dividido entre SUPERVISORES, WORKERS e conversas com os bots"] Prova: CU-6, CS-2, CP-1.
- **B-4** três números e especialidade. O bloco mostra o número de chamadas e quantas ficaram sem preço ("176 chamadas ao modelo, 1 sem preço"; "nenhuma sem preço" quando zero). A chegada mostra "ainda medindo" enquanto `gastos.chegada` for `null`. A parte com especialidade declarada é a dos SUPERVISORES e WORKERS que têm especialista não genérico, em porcentagem com uma casa decimal, sem "0,0%" quando o total é zero. O gasto de "sem especialidade" dos workers não soma a nenhum especialista. [pedido: "supervisors e workers especialistas"] A chegada vem da mesma regra de medida (P3, parte seguinte). Prova: CU-3, CU-4, CS-3, CP-1.
- **B-5** período e factory. Todos os números seguem o período e a factory da página. Com uma factory escolhida, o primeiro nível mostra só os papéis dela, sem a linha de conversas com os bots, e a frase "As conversas com os bots não são de nenhuma factory." Sem gasto dentro das factories no recorte, a frase "Nenhum gasto dentro das factories neste período." (ou "dentro dela"), sem erro e sem zero inventado. [pedido: "segue período e factory"] Prova: CU-5, CP-2, CP-3, CP-4.
- **B-6** preço de tabela. O bloco diz que o valor é o preço de tabela da API e que não é cobrança: "Preço de tabela da API: o que estas chamadas custariam pela API. Não é cobrança." [pedido: "O preço de tabela é o que custaria pela API"] Prova: CP-1, CP-5.
- **B-7** idioma, tema, largura e teclado. Os três idiomas, os dois temas e as larguras 1272, 984 e 390 px, sem rolar para o lado, com mouse, toque e teclado; o título cabe em uma linha a 390 px. [pedido: "funcionar com mouse, toque e teclado, em 1272, 984 e 390 px, no claro e no escuro, nos três idiomas, sem rolar para o lado"] Prova: CP-5, CP-6.

## Decisões
- **D-A (centavo).** Cada parte vira centavos por arredondamento meio para cima, sobre a soma em nano-dólar (inteiros). A diferença para o total de cima vai, um centavo por vez, para a parte com a maior mudança de arredondamento (em valor absoluto, em centavos); empate vai para a primeira da lista. O total é o de cima, em centavos. Função: `centavosDe(partes, total)`.
- **D-B (frase de centavos).** N = arredondamento de 100 × (supervisores + workers) ÷ (gasto dentro das factories). Se o arredondamento der 100 e sobrar centavo para fora (outro papel dentro da factory), N é 99: nunca se diz "cada centavo" quando não é. Só com as outras partes exatamente zero a frase diz "Cada centavo gasto dentro das factories foi para eles." (ou "dentro dela").
- **D-C (papel).** O papel de tela é um de Supervisores, Workers, Juízes, Outros agentes ou Conversas com os bots. O sub-worker (delegado de quem também foi delegado) vira Worker. Bot (`run.kind = 'bot'`) vai para Conversas com os bots, mesmo dentro de factory.
- **D-D (fora das factories).** Todo gasto sem factory (factory `null`) é Conversas com os bots nesta folha. A fatia "agentes sem factory" é da parte seguinte.
- **D-E (especialidade).** `quem` é a última parte de `run.especialista` (depois do último `:`); vazio ou ausente é `null` ("sem especialidade"). `general-purpose`, `claude`, `Explore`, `Plan` e `fork` são genéricos: aparecem com o nome, mas não contam como especialidade declarada. Bot: `quem` é `repoOf(cwd, projeto)`.
- **D-F (chamadas).** Conta todas as chamadas do período, como o FinOps: as das execuções `fabrica_role` também entram (a consulta extra sai vazia hoje). "Sem preço" é chamada com preço `null` e que não é `noTokens` (o mesmo critério de `missing` no FinOps).
- **D-G (chegada).** `chegada` vai `null` nesta folha. A linha mostra "ainda medindo". As medidas de chegada (mediana, p90, p99) são da parte seguinte.
- **D-H (corte).** `corte` é a hora da chamada mais nova contada, em ISO; `null` sem chamada.
- **D-I (sem dado).** Sem `gastos` na resposta (resposta antiga), o bloco mostra o título e "sem dado", sem zero.

## Código (o que mudar, por arquivo)
Sete arquivos fora de `tests/`, dentro do limite de doze.
- `src/lib/gastos.ts` (novo): a conta pura, sem DOM nem banco. Tipos `Papel`, `Linha`, `Gastos` (a forma do item B da spec, com `chegada` opcional e nula nesta folha), `Resumo`. Funções exportadas, que os testes importam: `centavosDe(partes, total)` (D-A); `resumo(gastos, {de, ate, factory})` devolve `Resumo` com `total`, `dentro` (factory não nula e papel que não é bot), `bots` (o resto: sem factory ou papel bot), `porPapel` (`supervisor`, `worker`, `juiz`, `agente`, dentro), `chamadas` e `semPreco`, tudo em nano; `parteDeN(resumo)` (D-B, `null` sem gasto dentro); `todoCentavo(resumo)` (D-B: a frase de "cada centavo"); `especialidadeDe(resumo)` (D-E, em porcentagem, `null` quando não há gasto de supervisor e worker). Só soma inteiros de nano-dólar; converte em centavos no fim.
- `src/server/gastos.ts` (novo): `gastosDaResposta(db, chamadas, dona, diaDe)` devolve `Gastos`. `chamadas` é o `Map` de `montaContas`; a função junta as chamadas das execuções `fabrica_role`. Para cada chamada: dia (pelo `diaDe`, o `diaBR` de `tokenomics.ts`), factory (`dona`, ou `null` se for `SEM_FACTORY`), papel (`papeisDoGrafo`, com D-C), `quem` (D-E) e a soma de nano e de chamadas. `diaDe` entra por parâmetro para não criar import circular com `tokenomics.ts`.
- `src/server/tokenomics.ts` (só o campo `gastos`): `montaContas` passa `chamadas` e `dona` (já calculados ali) para `gastosDaResposta` e devolve `gastos` na resposta. Nada mais muda na conta existente.
- `src/components/tokenomics/centavo.tsx` (novo): o bloco. Recebe `dados` (com `gastos` opcional), `de`, `ate` e `factory`. Renderiza `section#centavo` com `aria-labelledby`, o título em `h2`, o texto, os três números, a trilha (barra de cinco segmentos com `aria-hidden`) e a lista de linhas. Ganchos que os testes usam: cada linha do primeiro nível é um elemento com `data-papel="supervisor|worker|juiz|agente|bot"` e o valor no texto ("US$ 9,00"); o total é um elemento com `data-total`. Sem cor fixa: os tokens `--tk-fact` e o novo `--tk-fora` do CSS.
- `src/components/tokenomics.css`: o estilo do bloco, dentro de `.tk`, com `--tk-fora` declarado na raiz `.tk` nos temas claro e escuro (`#6A72D0` no claro, `#7487D6` no escuro). Nenhum `--tk-*` fora de `.tk`.
- `src/i18n/tokenomics.json`: as chaves da tabela de textos abaixo. Antes de acrescentar, procure cada chave nos outros JSON de `src/i18n`: se já existe, reuse e não repita (`idioma.spec.ts` recusa a repetição).
- `src/app/tokenomics/page.tsx`: duas linhas. O `import { Centavo } from "@/components/tokenomics/centavo";` e o uso `<Centavo dados={dados} de={de} ate={ate} factory={escolha.f || null} />` logo depois de `<section id="b3">…</section>`, dentro do segundo bloco `.tk`.
- `tests/fixtures/idioma/tokenomics-centavo.arquivos` (novo, em `tests/`): lista `src/components/tokenomics/centavo.tsx`, para o teste de idioma procurar texto solto.

## Textos (pt → es, en)
Os valores entre `{}` são os mesmos nos três idiomas (`idioma.spec.ts`).
- "Cada centavo tem dono" → "Cada centavo tiene dueño" · "Every cent has an owner"
- "O token gasto na factory vai direto para SUPERVISORES e WORKERS especialistas." → "El token gastado en la factory va directo a los SUPERVISORES y WORKERS especialistas." · "The token spent in the factory goes straight to the SUPERVISORS and the specialist WORKERS."
- "De cada dólar gasto dentro das factories, {n} centavos vão para eles." → "De cada dólar gastado dentro de las factories, {n} centavos van para ellos." · "Of every dollar spent inside the factories, {n} cents go to them."
- "De cada dólar gasto dentro dela, {n} centavos vão para eles." → "De cada dólar gastado dentro de ella, {n} centavos van para ellos." · "Of every dollar spent inside it, {n} cents go to them."
- "Cada centavo gasto dentro das factories foi para eles." → "Cada centavo gastado dentro de las factories fue para ellos." · "Every cent spent inside the factories went to them."
- "Cada centavo gasto dentro dela foi para eles." → "Cada centavo gastado dentro de ella fue para ellos." · "Every cent spent inside it went to them."
- "Nenhum gasto dentro das factories neste período." → "Ningún gasto dentro de las factories en este período." · "No spending inside the factories in this period."
- "Nenhum gasto dentro dela neste período." → "Ningún gasto dentro de ella en este período." · "No spending inside it in this period."
- "As conversas com os bots não são de nenhuma factory." → "Las conversaciones con los bots no son de ninguna factory." · "Conversations with the bots don't belong to any factory."
- "Supervisores" → "Supervisores" · "Supervisors"
- "Workers" → "Workers" · "Workers"
- "Juízes" → "Jueces" · "Judges"
- "Outros agentes" → "Otros agentes" · "Other agents"
- "Conversas com os bots" → "Conversaciones con los bots" · "Conversations with the bots"
- "{n} chamadas ao modelo, nenhuma sem preço" → "{n} llamadas al modelo, ninguna sin precio" · "{n} calls to the model, none without a price"
- "{n} chamadas ao modelo, {sem} sem preço" → "{n} llamadas al modelo, {sem} sin precio" · "{n} calls to the model, {sem} without a price"
- "{p} do que eles gastaram tinha especialidade declarada" → "{p} de lo que ellos gastaron tenía especialidad declarada" · "{p} of what they spent had a declared specialty"
- "ainda medindo" → "todavía midiendo" · "still measuring"
- "até uma chamada aparecer aqui" → "hasta que una llamada aparezca aquí" · "until a call shows up here"
- "Preço de tabela da API: o que estas chamadas custariam pela API. Não é cobrança." → "Precio de lista de la API: lo que costarían estas llamadas por la API. No es un cobro." · "API list price: what these calls would cost through the API. Not a charge."

Medida de frase (feita antes desta folha, com `mede-texto.mjs` e a fonte dada por partes: o `font` shorthand vem vazio neste Chromium, então o script sozinho mede a fonte do corpo): a 390 px o título em Fraunces 24 px mede 293 px em português, 282 em inglês e 266 em espanhol, de 358 px úteis. A 1272 px, em Fraunces 28 px, mede 343 px, de 1272 px da janela. Os rótulos de uma linha (Conversas com os bots: 184 px em inglês, 194 em espanhol) cabem em 240 px a 390 px, medidos com a fonte do corpo (16 px).

## Testes (dados inventados; cada número com a conta ao lado)
Dados: `tests/e2e/centavo-dados.ts` tem `GASTOS` (dez linhas) e `DADOS_CENTAVO` (`DADOS` com `gastos`). Janela 18/12 a 24/12 (`JANELA` de `tokenomics-dados.ts`), 24/12 às 12h em São Paulo como "hoje".

| # | dia | factory | papel | quem | nano (US$) | chamadas | sem preço |
|---|---|---|---|---|---|---|---|
| 1 | 18/12 | padaria | supervisor | revisao-pedidos | 3,00 | 30 | 0 |
| 2 | 22/12 | padaria | supervisor | revisao-pedidos | 4,00 | 40 | 0 |
| 3 | 22/12 | padaria | worker | tela-pedidos | 1,50 | 15 | 0 |
| 4 | 22/12 | padaria | worker | (null) | 0,50 | 5 | 1 |
| 5 | 23/12 | horta | supervisor | revisao-pedidos | 2,00 | 20 | 0 |
| 6 | 23/12 | horta | juiz | revisor-codigo | 0,30 | 3 | 0 |
| 7 | 23/12 | horta | agente | general-purpose | 0,20 | 2 | 0 |
| 8 | 23/12 | (null) | bot | bot atendimento-vale | 5,00 | 50 | 0 |
| 9 | 24/12 | padaria | worker | tela-pedidos | 1,00 | 10 | 0 |
| 10 | 24/12 | (null) | agente | general-purpose | 0,10 | 1 | 0 |

Contas (US$, chamadas):
- Seis meses (18 a 24/12): total 17,60 = 12,50 dentro + 5,10 fora (bots 5,00 + 0,10). Supervisores 9,00 (7,00 + 2,00); Workers 3,00 (1,50 + 0,50 + 1,00); Juízes 0,30; Outros agentes 0,20. Chamadas 176 (30+40+15+5+20+3+2+50+10+1); sem preço 1. N = 12,00 ÷ 12,50 = 96. Especialidade = (9,00 + 2,50) ÷ 12,00 = 95,8%.
- Semana (21 a 24/12): total 14,60 = 9,50 dentro + 5,10 fora. Chamadas 146; sem preço 1. N = 9,00 ÷ 9,50 = 94,7, arredonda para 95. Especialidade = (6,00 + 2,50) ÷ 9,00 = 94,4%.
- Hoje (24/12): total 1,10 = 1,00 dentro + 0,10 fora. Chamadas 11; sem preço 0. N = 1,00 ÷ 1,00 = 100 com as outras partes zero: frase "Cada centavo gasto dentro das factories foi para eles.". Especialidade 100%.
- Horta, seis meses: dentro 2,50 (2,00 + 0,30 + 0,20), sem linha de bots. N = 2,00 ÷ 2,50 = 80. Especialidade 100%.
- Horta, hoje: sem gasto dentro dela: "Nenhum gasto dentro dela neste período.".

**Unidade, `tests/unit/centavo-conta.spec.ts`** (importa de `src/lib/gastos.ts`):
- **CU-1 (B-2):** `centavosDe([33_333_333_333, 33_333_333_333, 33_333_333_334], 100_000_000_000)` = `[3333, 3333, 3334]`. Conta: 3333,3333 cents cada parte, soma 9999; falta 1 centavo; a terceira parte tem a maior mudança (−0,3333334 contra −0,3333333), então ganha o centavo. Total 10000.
- **CU-2 (B-2):** uma parte `[1_234_567_890]` com total `1_234_567_890` = `[123]`. Zero: `[0, 0]` com total `0` = `[0, 0]`. Nove partes de `1_111_111_111` com total `10_000_000_000` (US$ 10,00 = 1000 centavos): cada parte 111 (sobra 1), empate, vai para a primeira = `[112, 111, 111, 111, 111, 111, 111, 111, 111]`. Meio centavo: `[5_000_000, 5_000_000]` com total `10_000_000` (1 centavo): cada parte arredonda para 1 (meio para cima), sobra −1, empate, a primeira sai = `[0, 1]`.
- **CU-3 (B-4):** N com dentro `[sup 8_000_000_000, work 2_000_000_000, juiz 500_000_000, agente 500_000_000]`: 10 ÷ 11 = 90,9, dá 91. Dentro `[sup 9_970_000_000, juiz 30_000_000]`: 99,7 arredonda para 100, mas sobra centavo: N = 99, e a frase é a das partes (sem "Cada centavo"). Dentro `[sup 1_000_000_000, work 1_000_000_000]`: N = 100 e outras partes zero: frase "Cada centavo…".
- **CU-4 (B-4):** especialidade com `[sup 4_000_000_000 (revisao), work 2_000_000_000 (tela), work 1_000_000_000 (null), work 1_000_000_000 (general-purpose)]`: (4 + 2) ÷ (4 + 2 + 1 + 1) = 75%. Com `[sup 4_000_000_000 (revisao), work 1_000_000_000 (tela), work 2_000_000_000 (null), work 1_000_000_000 (general-purpose)]`: (4 + 1) ÷ 8 = 62,5%. Sem sup nem worker: `null` (sem "0,0%").
- **CU-5 (B-5):** com `de = ate = "2026-12-24"` e `factory = "horta"`, não há linha (a horta não tem gasto no dia 24): `dentro = 0` e a frase é "Nenhum gasto dentro dela neste período.". Com `factory = null` e o mesmo dia (linhas 9 e 10): total `1,10` (1,00 + 0,10), dentro `1,00`, chamadas `11`, sem preço `0`, e a linha de bots aparece com `0,10`.
- **CU-6 (B-3, colisão):** dois registros com `quem = "revisao-pedidos"`, um de supervisor na padaria (2,00) e outro na horta (3,00). Saem como duas linhas separadas do primeiro nível, e a soma das fatias fecha no total: 200 + 300 = 500 centavos, nada a ajustar.

**Servidor, `tests/unit/centavo-servidor.spec.ts`** (banco temporário com `tmp()`, `OBS_FACTORIES` apontando para um `factories.yaml` gravado no próprio teste com duas factories):
- **CS-1 (B-2):** `montaContas(db, agora).gastos`: o total em nano é igual ao `finops(db, { period: "intervalo", ... }).total.nanoUsd`, as chamadas são iguais ao `calls` do FinOps e o sem preço é igual ao `missing` do FinOps. Dados: uma execução de supervisor com duas chamadas com preço, um sub-worker (grafo supervisor → worker → sub-worker), um bot (cwd em `.orca/bots/atendimento-vale`), um juiz (`role = judge`), uma execução `fabrica_role` com uma chamada, e uma chamada com modelo sem preço. Os números esperados são os do próprio FinOps (a igualdade é a prova), e o sub-worker sai como `worker`.
- **CS-2 (B-3, tempo):** bot sai com `quem = "bot atendimento-vale"` (`repoOf`), especialista `agentspec:python:python-developer` vira `python-developer`, `general-purpose` fica `general-purpose`, sem especialista vira `null`. Chamada às 02h30 UTC de 25/12 cai no dia `2026-12-24` (São Paulo).
- **CS-3 (B-4, falha):** sem chamada, `linhas = []`, `corte = null`, `chegada = null`. Com chamadas, `corte` é o instante da chamada mais nova contada.

**Tela, `tests/e2e/centavo-primeiro-nivel.spec.ts`** (resposta de `/api/tokenomics` com `DADOS_CENTAVO`, idioma e tema por cookie, como `tokenomics-historia.spec.ts`):
- **CP-1 (B-1, B-2, B-3, B-4, B-6):** seis meses, português, 1272 px. Título "Cada centavo tem dono"; "O token gasto na factory vai direto para SUPERVISORES e WORKERS especialistas."; "De cada dólar gasto dentro das factories, 96 centavos vão para eles."; as cinco linhas: "US$ 9,00", "US$ 3,00", "US$ 0,30", "US$ 0,20", "US$ 5,10"; o total "US$ 17,60"; a soma das cinco linhas em centavos é 1760; "176 chamadas ao modelo, 1 sem preço"; "95,8% do que eles gastaram tinha especialidade declarada"; "ainda medindo"; "Preço de tabela da API".
- **CP-2 (B-5):** "Hoje" (seletor de período): total "US$ 1,10"; "Cada centavo gasto dentro das factories foi para eles."; "11 chamadas ao modelo, nenhuma sem preço"; "100%".
- **CP-3 (B-5):** factory "Horta Vizinha" (seletor `#f-f` com valor `horta`), seis meses: total "US$ 2,50"; "De cada dólar gasto dentro dela, 80 centavos vão para eles."; "As conversas com os bots não são de nenhuma factory."; nenhuma linha "Conversas com os bots" dentro de `#centavo`.
- **CP-4 (B-5):** Horta e "Hoje": "Nenhum gasto dentro dela neste período."; nenhum "US$ 0,00" dentro de `#centavo`.
- **CP-5 (B-6, B-7):** espanhol e inglês: "Cada centavo tiene dueño" e "Every cent has an owner"; nenhum "Cada centavo tem dono" dentro de `#centavo`; em inglês, "API list price".
- **CP-6 (B-7):** 390, 984 e 1272 px, claro e escuro: `document.documentElement.scrollWidth <= window.innerWidth` em todos; a altura do `h2` de `#centavo` não passa de 34 px (uma linha em 1272; em 390 a linha tem 30 px).
- **TH-1 e TE-1 (ajustados, `tokenomics-historia.spec.ts` e `tokenomics-equipe.spec.ts`):** a lista de seções passa a ser `["b1", "b2q", "b3", "centavo", "b5", "b6", "b4", "b7", "b8"]`. Nenhuma outra asserção desses testes muda. Conta: 9 seções, 1 nova (`centavo`) entre `b3` e `b5`.

## Bordas
- entrada: resposta sem `gastos` e linhas vazias, com factory de fora da lista: `tests/unit/centavo-conta.spec.ts` (CU-5) e `tests/e2e/centavo-primeiro-nivel.spec.ts` (CP-4).
- legado: resposta antiga sem o campo `gastos`, com o bloco em "sem dado": `tests/e2e/tokenomics-historia.spec.ts` (TH-1, que segue com `DADOS` sem `gastos`).
- colisao: mesmo `quem` em duas factories, e sub-worker com worker: `tests/unit/centavo-conta.spec.ts` (CU-6) e `tests/unit/centavo-servidor.spec.ts` (CS-1).
- tempo: chamada às 02h30 UTC de 25/12 (23h30 de 24/12 em São Paulo): `tests/unit/centavo-servidor.spec.ts` (CS-2). Virada de período com o dia de hoje: CP-2.
- falha: banco sem chamada, e a conta sem o campo `gastos` (sem zero inventado): `tests/unit/centavo-servidor.spec.ts` (CS-3). Esta folha não lê arquivo novo: a falha de leitura do registro de estimativas segue como está.
- real: n/a — os números reais não entram no repositório; a conferência com a cópia do banco é feita fora dele, antes da entrega (ver Open Questions).

## Success Criteria

```bash
# eval_2: tela (CP-1 a CP-6) e as duas telas antigas (TH-1, TE-1), com build antes e a trava só no playwright
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -20 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/centavo-primeiro-nivel.spec.ts --reporter=line 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-historia.spec.ts -g "TH-1" --reporter=line 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-equipe.spec.ts -g "TE-1" --reporter=line 2>&1 | tail -40
}
# eval_1: tipos e unidade, sem navegador; cada arquivo roda sozinho (um arquivo que existe não pode mascarar o outro)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/centavo-conta.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/centavo-servidor.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/idioma.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/tokenomics-historia.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/tokenomics-equipe.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, conta em centavos (CU-1 a CU-6), servidor e FinOps (CS-1 a CS-3), idiomas e as varreduras da aba"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-4, B-5]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "tela (CP-1 a CP-6): título, texto, números, período, factory, idiomas, temas e larguras; TH-1 e TE-1 com a seção nova"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-3, B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 240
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
- supervisor: Valentina | agentspec:architect:genai-architect
- worker: Luna | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter os arquivos da folha (o commit inteiro, com `git revert`). A aba volta a ser a de antes, sem o bloco. Nenhum dado novo é gravado: a folha só lê o banco.

## Observability Hooks
(none)

## Anti-Patterns
- editar um teste existente além da lista de seções de TH-1 e TE-1, ou afrouxar uma asserção;
- mudar a conta do FinOps (`src/server/metrics.ts`) ou o preço (`config/prices.json`);
- fazer consulta nova ao banco para as chamadas: reusar o `Map` de `montaContas`;
- pôr número real, nome de factory, de tarefa ou de bot em teste, contrato ou commit;
- cor fixa em `.ts` ou `.tsx`, ou `--tk-*` fora de `.tk`;
- decidir eval com `grep -c`, ou mandar saída para `/dev/null`;
- arredondar cada parte sozinha: a soma tem que fechar (D-A).

## Do-Not-Touch
Os arquivos abaixo não mudam nesta folha, um por linha:
- src/lib/tokenomics.ts
- src/lib/period.ts
- src/lib/numero.ts
- src/components/format.ts
- src/components/tokenomics/saiu.tsx
- src/components/tokenomics/engenheiro.tsx
- src/components/tokenomics/equipe.tsx
- src/components/tokenomics/filtro.ts
- src/server/metrics.ts
- src/server/factories.ts
- src/server/papeis.ts
- src/server/label.ts
- src/server/recorte.ts
- src/server/db.ts
- config/prices.json
- config/tokenomics.json
- tests/e2e/tokenomics-dados.ts
- tests/e2e/tokenomics-acertos.spec.ts

## Open Questions
- "Agentes sem factory" (agente fora de factory que não é bot) entra na parte seguinte. Nesta folha ele fica em "Conversas com os bots" (D-D).
- A chegada fica "ainda medindo" (D-G): as medidas (mediana, p90, p99, quantas) são da parte seguinte, com a consulta de chegada.
- O número de uma semana do anexo, o do gasto dentro das factories, não reproduz com a regra de centavos (D-A): a conta dá um centavo a menos nas factories, e a fatia de conversas com os bots absorve a diferença. Conferido fora do repositório; o dono confirma antes da entrega.
- Especialista: a parte de servidor é TypeScript, mas a maior parte é tela. A folha usa `especialista-telas`; se o dono preferir `especialista-dados-ts` para a conta, a troca é só na seção Papéis.
- Orçamento: o `taskspec` conta sete arquivos fora de `tests/` para uma folha S (dois caminhos de orçamento); o aviso de tamanho aparece no `validate`. A Factory aceita até doze arquivos por pedido do dono. Fica para o dono decidir se a folha vira duas (conta e tela), como a spec sugeria.
- Sub-worker vira Worker na tela (D-C). Se o dono quiser "sub-worker" como linha própria, é uma mudança de papel na conta.
