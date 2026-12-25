---
id: T-20261222-centavo-cliques-c2
title: "Tokenomics: each cent has an owner, clicks and live calls (screen)"
titulo: "Cada centavo tem dono: cliques, chamadas e chegada (tela)"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-centavo-chegada]
supersedes: (none)

touches_paths:
  - src/lib/gastos.ts
  - src/components/tokenomics/centavo.tsx
  - src/components/tokenomics.css
  - src/i18n/tokenomics.json
creates_paths:
  - src/components/tokenomics/chamadas.tsx
tests:
  na: "testes do supervisor, commitados antes do bind"
source_note: "spec F96 tokenomics-centavo, parte 2 (pedido do dono em 24/12/2026, spec v2): folha 2 de 2 (tela)"
created: 2026-12-25T04:30:00Z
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
evidence_refs: []
signed_off: true
signed_off_by: supervisor:Vera
signed_off_at: 2026-12-25T05:42:38Z
signed_off_sig: hmac-sha256-v3:705d1b9b:c570322dc8e915f9dcce670dfd9a8d25add3f50d9b7286e73094f3ab5fd0e789
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T05:58:42Z
accepted_tier: 1
accepted_attempt_id: 38b237e8-8ffe-495f-aea7-7b824da34195
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:c570322dc8e915f9dcce670dfd9a8d25add3f50d9b7286e73094f3ab5fd0e789
acceptance_record_digest: sha256:0aa9117cfb8d4761f6b5966edd17e4c5dcf892df6eb0ed144d5e524ed6ce060f
---
Papel: worker Luna | especialista-telas; leia a definição e atue como tal. Modelo de partida: Haiku 5.5 `high`.
Papéis: supervisor | agentspec:architect:genai-architect; juiz | agentspec:python:code-reviewer.

# Tokenomics: cada centavo tem dono, cliques e chamadas na tela

## Pedido do dono
- P1 (24/12/2026 19:07, chat do dono): "adicione texto falando que os tokens da factory são gastos diretamente com supervisors e workers especialistas, e falar sobre isso, mostrar algo. isso mostra que o dinheiro foi mapeado desde a origem até o último centavo em tempo real."
- P2 (24/12/2026 18:26, chat do dono): "você mostra poucos números, gráficos interativos, especialmente em relação a números reais in and out que temos a cada layer até o mais granular."
- P3 (24/12/2026 19:30, chat do dono): "Em todas as apresentações de números, mediana é sim uma boa medida, porém o p90 e o p99 são muito importantes também"
- Pedido da execução (coordenador, 25/12/2026): "O botão "Ver as últimas chegando" não existe."

## Context
- A parte 1 (`T-20261222-centavo-primeiro-nivel`) entregou o bloco com o primeiro nível flat: as seis linhas de papel de uma vez. Esta folha troca isso por três cliques: dentro ou fora, papel ou bot, especialidade.
- Esta folha depende de `T-20261222-centavo-chegada`: a rota `GET /api/tokenomics/chamadas` e o campo `gastos.chegada` com medida real. Nos testes de tela, ambos vêm de mock.
- O bloco já é atualizado a cada 10 s pelo mesmo ciclo da página (`useBusca("/api/tokenomics", useBatida(10_000))`), e a pausa global é `pausaAoVivo` e `ouveAPausa` de `src/components/data.ts`. A folha reusa os dois, sem mudar o arquivo.
- A amostra (primeiro bloco) é o desenho da trilha: barra de 28 px, botões de 30 px, cunha de 18 px, a rampa de cores e a migalha. Ela tem um botão "Ver as últimas chegando" que NÃO entra aqui.
- Ponto de conflito com a parte 1: o primeiro nível deixa de ser o das seis linhas. A linha `[data-papel]` que a parte 1 mostrava de cara passa a aparecer só depois de "Dentro das factories". O teste CP-1 da parte 1 muda para isso (ver Testes, "Ajuste de CP-1").

## Ciclo anterior

- causa: o worker entregou 13 de 15: CL-10 e CL-11 caem por defeito do codigo
- correcao: partir do codigo guardado. CL-10: em chamadas.tsx a busca repetida com a mesma lista apaga data-nova; sair cedo quando os ids sao iguais aos anteriores, e a marca vale ate chegar outra chamada. CL-11: a regra .tk li max-width 42ch quebra a linha; max-width none em .tk .centavo .centavo-chamada
- skill: nenhuma mudanca de skill

## Goal
O bloco "Cada centavo tem dono" abre em três níveis, um clique cada: dentro ou fora das factories; o papel ou o bot; a especialidade. Cada nível soma o de cima, centavo por centavo. Embaixo, as últimas chamadas da fatia aberta (cinco, ou dez com "Ver 10"). O endereço guarda a fatia, Esc volta com foco, a chegada mostra mediana, p90, p99 e casos, a tela atualiza sozinha a cada 10 s sem piscar, e a pausa para tudo. Medidas da amostra em 1272, 984 e 390 px.

## Scope
**Dentro**
- Os três cliques, o endereço, o Esc e a migalha.
- Até seis fatias por nível, o resto em "outras N", e "sem especialidade" em linha própria.
- A lista de chamadas com cinco ou dez linhas, e a chegada com mediana, p90, p99 e casos.
- A atualização de 10 s sem piscar, a pausa e o foco preservado. Movimento reduzido, teclado e toque.
- As medidas da amostra nas três larguras, nos dois temas e nos três idiomas.

**Fora**
- O botão "Ver as últimas chegando": só existe na amostra, que está parada. No painel as chamadas chegam sozinhas.
- Mudar a rota, a conta de `gastos` ou a medida de chegada: são da folha `T-20261222-centavo-chegada`.
- Trocar `src/components/data.ts`, `format.ts`, `page.tsx` ou a conta do FinOps.

## Requirements
- **R-A (três cliques).** O total DEVE abrir em três níveis, um clique cada, e a lista DEVE mostrar as últimas chamadas da fatia aberta. [pedido: "gráficos interativos"] Prova: CL-1, CL-6.
- **R-B (soma em cada nível).** Em cada nível, a soma das fatias DEVE ser o número de cima, em centavos. [pedido: "até o último centavo em tempo real"] Prova: CK-1, CK-4, CL-2.
- **R-C (até seis e outras N).** Cada nível DEVE mostrar até seis fatias, e o resto em "outras N". [pedido: "até o mais granular"] Prova: CK-2, CK-3.
- **R-D (Esc, endereço).** Esc DEVE voltar um nível com foco na fatia fechada, e o endereço DEVE guardar a fatia aberta. [pedido: "gráficos interativos"] Prova: CL-4, CL-5, CK-5.
- **R-E (lista).** A lista DEVE ter cinco linhas, e "Ver 10" DEVE mostrar dez. [pedido: "números reais in and out"] Prova: CL-6.
- **R-F (chegada).** O bloco DEVE mostrar mediana, p90, p99 e casos; com menos de dez casos, mediana e maior; sem nenhum, "ainda medindo". [pedido: "o p90 e o p99 são muito importantes também"] Prova: CL-7.
- **R-G (atualização).** Uma chamada nova DEVE entrar no alto da lista e somar no total na atualização de 10 s, sem piscar, sem zerar e com o foco mantido. A pausa DEVE parar os dois. [pedido: "em tempo real"] Prova: CL-8, CL-9.
- **R-H (movimento).** Com movimento reduzido, nada DEVE animar. [pedido: "gráficos interativos"] Prova: CL-10.
- **R-I (medidas).** As medidas da amostra DEVEM valer em 1272, 984 e 390 px, com teclado e toque. [pedido: "gráficos interativos"] Prova: CL-11, CL-13.
- **R-J (sem botão).** O bloco NÃO DEVE ter o botão "Ver as últimas chegando" em nenhum idioma. [pedido: "O botão "Ver as últimas chegando" não existe."] Prova: CL-12.

## Behavior
- **B-1** três cliques. Clicar numa fatia abre o nível seguinte; o nível 1 é dentro ou fora, o nível 2 é o papel (dentro: Supervisores, Workers, Juízes, Outros agentes; fora: Conversas com os bots e Agentes sem factory), e o nível 3 é a especialidade (ou o nome do bot). [pedido: "gráficos interativos"] Prova: CL-1, CK-3.
- **B-2** soma que fecha. Cada nível é repartido do total do nível de cima com `centavosDe` (D-A, da parte 1). As fatias de um nível somam o número do pai, centavo por centavo. [pedido: "até o último centavo em tempo real"] Prova: CK-1, CK-4, CL-2.
- **B-3** até seis, outras N. Cada nível mostra até seis fatias da maior para a menor, e o resto em uma fatia "outras N" (ou "outro" com N = 1). "Sem especialidade" é sempre uma linha própria no fim, fora da conta de outras. [pedido: "até o mais granular"] Prova: CK-2, CK-3.
- **B-4** Esc. Esc fecha o nível mais fundo, e o foco vai para a fatia que foi fechada (a da amostra). [pedido: "gráficos interativos"] Prova: CL-4.
- **B-5** endereço. A fatia aberta fica em `?fatia=` (D-E). Recarregar abre no mesmo lugar. Um endereço inválido ou de um período que não tem a fatia abre no nível que existe e tira o parâmetro. [pedido: "gráficos interativos"] Prova: CL-5, CK-5.
- **B-6** lista. A lista mostra cinco chamadas, e "Ver 10" mostra dez; "Ver 5" volta. A lista é pedida com o `corte` de `gastos`, para ter só chamadas que já estão no total. [pedido: "números reais in and out"] Prova: CL-6.
- **B-7** chegada. A linha de chegada mostra "mediana X s; p90 de Y s e p99 de Z s, em N chamadas" com p90 e p99 só com dez casos ou mais; com menos, "mediana X s, maior Y s, em N chamadas"; com `null`, "ainda medindo". [pedido: "mediana é sim uma boa medida, porém o p90 e o p99 são muito importantes também"] Prova: CL-7.
- **B-8** atualização. A cada 10 s o bloco recebe `gastos` novo e pede a lista de novo. Nada desmonta, nada volta a zero, e o total mostrado é o anterior até o novo chegar. O foco e a fatia aberta ficam. [pedido: "em tempo real"] Prova: CL-8.
- **B-9** pausa e movimento. "Pausar atualização" (chave já existente em `ao-vivo.json`) para o total e a lista juntos, com `aria-pressed`; "Retomar atualização" volta. Com movimento reduzido, a linha nova aparece sem animação. [pedido: "em tempo real"] Prova: CL-9, CL-10.
- **B-10** medidas da amostra. Em 1272 px: título Fraunces 28/34 com até 600 px do título à primeira chamada; três números Fraunces 20/24 (`[data-numero]`); botões de 30 px (44 px no toque); barra de 28 px com 2 px entre fatias; cunha de 18 px; lista de linhas de 36 px. Abaixo de 560 px, cada chamada em duas linhas de 56 px (`[data-chamada]`). Cor "fora" é `--tk-fora`: `#6A72D0` no claro, `#7487D6` no escuro. A rampa é 100, 82, 67, 56, 49, 44, 40 e 37% (`data-ramp`; no nível de quatro papéis de dentro, 100 e 56 nas pontas). [pedido: "gráficos interativos"] Prova: CL-11.
- **B-11** idiomas, temas e largura. Pt, es e en; claro e escuro; 390, 984 e 1272 px; sem rolar para o lado. [pedido: "gráficos interativos"] Prova: CL-12.

## Decisões
- **D-A (centavos).** Total de cima: `Math.round(total / 1e7)` centavos. Nível 1: `centavosDe([dentro, fora], totalCentavos * 1e7)`. Cada nível seguinte: `centavosDe(filhos, centavosDoPai * 1e7)`. Só inteiros, como na parte 1.
- **D-B (fatias).** Uma função pura, `fatiasDoNivel(g, janela, caminho)`, em `src/lib/gastos.ts`, devolve as fatias de um nível: `{ tipo: "normal" | "outras" | "sem", chave: string | null, nano: number, cents: number, n: number }`. `n` é a contagem do resto (zero para as demais). A ordem é a do nano, da maior para a menor; empate, pelo nome.
- **D-C (papel).** Fora de factory, a fatia de nível 2 é `bot` (Conversas com os bots) ou `avulso` (Agentes sem factory, o resto com factory `null`). Dentro, `supervisor`, `worker`, `juiz`, `agente`. Bot de dentro de factory conta como bot (parte 1, D-C).
- **D-D (especialidade).** Nível 3 usa `quem` (parte 1, D-E). Para bot, o `quem` é o nome do bot: rótulo "outros N bots" no resto, "outro bot" com N = 1.
- **D-E (endereço).** `?fatia=` guarda o caminho separado por `/`, cada parte com `encodeURIComponent`. "Sem especialidade" é a parte vazia. `lerCaminho` recusa: mais de três partes, primeira parte fora de `dentro|fora`, segunda fora dos papéis do lado, terceira com mais de 64 caracteres, ou texto que `decodeURIComponent` não lê.
- **D-F (lista).** A lista é `/api/tokenomics/chamadas` com `de`, `ate`, `corte` (o de `gastos`), `lado`, `papel`, `quem` e `quantas`, do nível aberto. Sem `corte` (`gastos.corte` é `null`), a lista diz "Nenhuma chamada nesta fatia." e não pede nada.
- **D-G (tela sem zero).** Sem `gastos` na resposta (resposta antiga), o bloco mostra "sem dado" (parte 1, D-I). Sem chamada no período, a lista diz "Nenhuma chamada nesta fatia.", nunca zero.
- **D-H (texto).** "Ver as últimas chegando" é removido de qualquer idioma. Nada no bloco aparece como botão de atualização manual.

## Código (o que mudar, por arquivo)
Cinco caminhos de escrita, o limite de uma folha L. Os de teste não contam.
- `src/lib/gastos.ts`: `fatiasDoNivel`, `lerCaminho`, `escreveCaminho` e os tipos `Fatia` e `Janela`. Os exports da parte 1 (`centavosDe`, `resumo`, `parteDeN`, `todoCentavo`, `especialidadeDe`, `fatiasDe`) ficam como estão. A folha de servidor já mudou o tipo de `chegada`.
- `src/components/tokenomics/centavo.tsx`: o bloco. Trilha (migalha, total, barra, legenda com botões), Esc, endereço, chegada e pausa. Ganchos: `section#centavo`, `[data-total]`, `[data-trilha]`, `nav.migalha`, `button[data-fatia][data-chave][data-cent][data-tipo][data-ramp][data-nivel]`, em que `data-nivel` é o caminho do PAI separado por `/` ("" no nível 1, "dentro" no nível 2, "dentro/worker" no nível 3); os botões do nível 2 também têm `data-papel` (a chave do papel). `[data-barra]` no contêiner de cada barra (os segmentos são os filhos diretos), `[data-cor]` no quadrado, `[data-numero]` nos três números, `[data-chegada]`, `button[data-pausa]` (com `aria-pressed`), `button[data-mais]`. Sem cor fixa: `var(--tk-fact)` e `var(--tk-fora)`.
- `src/components/tokenomics/chamadas.tsx` (novo): a lista. Pede a rota com `useBusca` e `useBatida(10_000)`, mantém a lista anterior enquanto a nova chega, e marca cada linha `[data-chamada]` (e `[data-nova]` na que chegou agora). Preço com quatro casas, em "US$ 0,0000". Sem preço, "sem preço".
- `src/components/tokenomics.css`: o estilo do bloco dentro de `.tk`, com as medidas de B-10 e `prefers-reduced-motion`. `--tk-fora` declarado em `.tk`, claro e escuro (já está da parte 1).
- `src/i18n/tokenomics.json`: as chaves novas da tabela abaixo. Antes de acrescentar, procurar a chave nos outros JSON de `src/i18n`: se existe, reusa e não repete (`idioma.spec.ts` recusa a repetição). Já existem: "Pausar atualização" (em `ao-vivo.json`), "Papel" e "Modelo" (em `finops.json`), "Tudo" (em `conversa.json`), "ainda medindo" (parte 1).

## Textos (pt → es, en)
Os valores entre `{}` são os mesmos nos três idiomas.
- "Fora das factories" → "Fuera de las factories" · "Outside the factories"
- "Dentro das factories" → "Dentro de las factories" · "Inside the factories" (reusa se já existir)
- "total do período" → "total del período" · "total for the period"
- "Onde você está" → "Dónde estás" · "Where you are"
- "Clique numa fatia para seguir o dinheiro até uma chamada. Esc volta um nível." → "Haz clic en una porción para seguir el dinero hasta una llamada. Esc vuelve un nivel." · "Click a slice to follow the money down to a call. Esc goes back one level."
- "outras {n} especialidades" → "otras {n} especialidades" · "{n} other specialties"
- "outra especialidade" → "otra especialidad" · "one other specialty"
- "outros {n} bots" → "otros {n} bots" · "{n} other bots"
- "outro bot" → "otro bot" · "one other bot"
- "sem especialidade" → "sin especialidad" · "no specialty"
- "As últimas chamadas" → "Las últimas llamadas" · "The latest calls"
- "Hora" → "Hora" · "Time"
- "Especialidade" → "Especialidad" · "Specialty"
- "Preço" → "Precio" · "Price"
- "sem preço" → "sin precio" · "no price"
- "Ver 5" → "Ver 5" · "Show 5"
- "Ver 10" → "Ver 10" · "Show 10"
- "Retomar atualização" → "Reanudar actualización" · "Resume updates" (reusa se já existir em `ao-vivo.json`)
- "mediana {m} s; p90 de {p} s e p99 de {q} s, em {n} chamadas" → "mediana {m} s; p90 de {p} s y p99 de {q} s, en {n} llamadas" · "median {m} s; p90 of {p} s and p99 of {q} s, across {n} calls"
- "mediana {m} s, maior {x} s, em {n} chamadas" → "mediana {m} s, mayor {x} s, en {n} llamadas" · "median {m} s, slowest {x} s, across {n} calls"
- "Só as últimas {n} chamadas foram olhadas; as mais antigas não entram aqui." → "Solo se miraron las últimas {n} llamadas; las más antiguas no entran aquí." · "Only the latest {n} calls were checked; older ones are not shown here."
- "Nenhuma chamada nesta fatia." → "Ninguna llamada en esta porción." · "No calls in this slice."
- "De cada dólar gasto dentro das factories, {n} centavos vão para eles." (parte 1, já existe)

## Testes (dados inventados; a conta ao lado)
Dados: `tests/e2e/cliques-dados.ts` exporta `DADOS_CLIQUES` (a resposta da parte 1, com `gastos.chegada` e `corte`), `DADOS_CLIQUES_BOTS` (oito bots, para CL-3), `DADOS_CLIQUES_NOVO` e `CHAMADA_NOVA` (a atualização de CL-8 a CL-10), `CHAMADAS` (doze chamadas inventadas, da mais nova para a mais velha) e `chamadasDe(url, base)`, que filtra e corta como a rota faz (é o mock da lista). Padaria Aurora, Horta Vizinha, bot "atendimento-vale". Mesmas linhas da parte 1 (`GASTOS`), e chegada `{ casos: 120, mediana: 1.5, p90: 12, p99: 30, maior: 45 }`.

Contas da fixture (US$; `GASTOS` da parte 1, seis meses 18/12 a 24/12): total 17,60 = dentro 12,50 + fora 5,10. Dentro: Supervisores 9,00; Workers 3,00; Juízes 0,30; Agentes 0,20. Fora: bot 5,00; avulso 0,10. Supervisores: revisao-pedidos 9,00. Workers: tela-pedidos 2,50 + sem especialidade 0,50.

**Unidade, `tests/unit/cliques-conta.spec.ts`** (importa de `src/lib/gastos.ts`, com as linhas da parte 1 copiadas aqui):
- **CK-1 (B-2, soma):** `fatiasDoNivel` nos níveis `[]`, `["dentro"]`, `["fora"]`, `["dentro","supervisor"]`, `["dentro","worker"]`. Centavos: nível 1 = 1 250 e 510, soma 1 760; dentro = 900, 300, 30, 20, soma 1 250; fora = 500 e 10, soma 510; supervisor = 900; worker = 250 e 50, soma 300. Cada nível soma o do pai.
- **CK-2 (B-3, outras):** nove quem com especialidade sob supervisor: seis fatias e `outras` com `n: 3`. Sete: seis e `outras` com `n: 1`. Seis: nenhuma `outras`. Com "sem especialidade" junto, ela é `tipo: "sem"` no fim e não conta no `n`.
- **CK-3 (B-1, níveis e bots):** `["fora"]` dá `bot` e `avulso`, nessa ordem. Oito bots sob `["fora","bot"]`: seis e `outras` com `n: 2`. Empate de valor sai pelo nome.
- **CK-4 (B-2, centavo que sobra):** sete especialidades com valores que não dão centavo exato (ex.: 1 234 567 891 nano e similares), e os caminhos de todos os níveis: em cada um, a soma dos `cents` é igual ao `cents` do pai, sem diferença. Um caso com nove partes iguais de 1 111 111 111 nano sob total de 10 000 000 000 nano: `[112, 111, 111, 111, 111, 111, 111, 111, 111]`.
- **CK-5 (B-5, endereço):** `lerCaminho("dentro/worker/")` = `["dentro","worker",""]`. `lerCaminho("meio")`, `lerCaminho("dentro/worker/" + "x".repeat(65))`, `lerCaminho("dentro/supervisor/a/b")` (quatro partes), `lerCaminho("dentro/worker/%E0%A4%A")` = `null`. `escreveCaminho(["dentro","supervisor","a/b"])` = `"dentro/supervisor/a%2Fb"`, e o ida-e-volta devolve o mesmo caminho.

**Tela, `tests/e2e/cliques-primeiro-nivel.spec.ts`** (`abre()` como na parte 1, mais o mock de `/api/tokenomics/chamadas` por `chamadasDe`):
- **CL-0 (regressão da parte 1, B-1):** seis meses em pt. Antes de clicar, o nível 1 mostra "Dentro das factories" e "Fora das factories", e o total "US$ 17,60". Depois de clicar em "Dentro das factories", as linhas de papel mostram "US$ 9,00", "US$ 3,00", "US$ 0,30" e "US$ 0,20".
- **CL-1 (B-1, três cliques):** clique em "Dentro das factories", depois "Supervisores", depois "revisao-pedidos". A migalha tem quatro partes, a última com `aria-current`. A lista mostra cinco linhas, todas com papel "Supervisores" e especialidade "revisao-pedidos" (cinco chamadas: 1, 4, 7, 8 e 11 da fixture).
- **CL-2 (B-2, soma):** em `data-cent` dos botões, a soma do nível 1 é 1760 (1250 + 510), a soma dos papéis de dentro é 1250, e a soma dos de fora é 510. Em "Supervisores" a especialidade única tem 900 e em "Workers" 250 + 50 = 300.
- **CL-3 (B-3, outras):** com `DADOS_CLIQUES`, a fatia "outras" não aparece (são poucas especialidades). Com a fixture de oito bots (`DADOS_CLIQUES_BOTS`, a mesma conta de CK-3), o nível de bots mostra seis e "outros 2 bots".
- **CL-4 (B-4, Esc):** clique em "Workers" (nível 2 aberto), Esc: a migalha volta a duas partes, e `document.activeElement` é a fatia "Workers" (aquela que foi fechada).
- **CL-5 (B-5, endereço):** clique em "Supervisores": a URL tem `fatia=dentro/supervisor`. Recarregar a página mostra a migalha com "Supervisores" e a lista de supervisores. Um `?fatia=meio/x` cai no nível 1 e tira o parâmetro.
- **CL-6 (B-6, lista):** sem clique, a lista tem cinco linhas (`[data-chamada]`). "Ver 10" mostra dez (a fixture tem doze). A requisição sai com `quantas=10`. "Ver 5" volta a cinco.
- **CL-6b (B-6, falha):** a rota da lista responde 500: o total continua em "US$ 17,60" e a lista fica sem linha, sem zero no total.
- **CL-7 (B-7, chegada):** com `chegada` de 120 casos: o texto tem "1,5 s", "p90 de 12 s" e "p99 de 30 s" e "120". Com seis casos (mediana 2, maior 9, p90 e p99 `null`): "2 s", "9 s", "6 chamadas", e nenhum "p90" dentro de `#centavo`. Com `chegada: null`: "ainda medindo".
- **CL-8 (B-8, atualização sozinha):** a primeira resposta tem total "US$ 17,60". A segunda (a partir da primeira leitura) tem uma chamada a mais de 0,05 e `corte` mais novo. Em até 15 s: o total mostra "US$ 17,65", a primeira linha da lista tem "0,0500", e a fatia aberta e o foco continuam os mesmos. Antes da mudança, marcamos `#centavo` com um atributo; depois, o atributo continua, prova de que o bloco não foi recriado.
- **CL-9 (B-9, pausa):** clique em "Pausar atualização" (`aria-pressed="true"`). Com a fonte mudando, em 12 s nada muda. "Retomar atualização" e, em até 15 s, o total novo aparece.
- **CL-10 (B-9, movimento reduzido):** com `reducedMotion: "reduce"`, a linha nova tem `data-nova` e `animation-name` `none`; os segmentos da barra têm `transition-duration` `0s`.
- **CL-11 (B-10, medidas):** em 1272 px, claro: `#centavo h2` com fonte 28 e altura de linha 34; `[data-numero]` com fonte 20 e linha 24; topo do título até o topo da primeira `[data-chamada]` em até 600 px; `[data-chamada]` com 36 px; botão de fatia com 30 px e barra com 28 px. Em 390 px: `[data-chamada]` com 56 px. Em 984 px: 36 px. Em 1272 px, o `[data-cor]` da fatia "fora" tem `rgb(106, 114, 208)`; em escuro, `rgb(116, 135, 214)`. Os `data-ramp` do primeiro nível são 100, 82 (quando há dois ou mais segmentos).
- **CL-12 (B-11, idiomas e temas, B-10):** pt, es e en, em 390, 984 e 1272 px, claro, e em 390 px escuro: `document.documentElement.scrollWidth <= window.innerWidth` em todos. Nenhum botão do bloco contém "chegando", em nenhum idioma.
- **CL-13 (B-1, toque e teclado):** em 390 px com `hasTouch`, os botões de fatia têm altura de 44 px. Com teclado, Tab chega à primeira fatia da legenda, não aos segmentos da barra (`aria-hidden`), e Enter abre.

**Ajuste de CP-1 (`tests/e2e/centavo-primeiro-nivel.spec.ts`):** o teste CP-1 da parte 1 espera as seis linhas de papel de uma vez. Pelo R-A desta folha, o primeiro nível é dentro e fora: as quatro linhas de dentro (9,00, 3,00, 0,30, 0,20; soma 12,50) aparecem depois de um clique em "Dentro das factories"; as duas de fora (5,00 e 0,10; soma 5,10) depois de um clique em "Fora das factories". Os valores, o total de 17,60 e as demais asserções de CP-1 ficam como estão. CP-2 a CP-6 não mudam. O ajuste é o único em testes da parte 1, e o `[data-papel]` dos botões de nível 2 segue o mesmo gancho.

## Bordas
- entrada: `gastos` sem linhas, `corte` `null`, fatia de um período sem gasto, `?fatia=` malformado: `tests/unit/cliques-conta.spec.ts` (CK-5), e CL-5 com `?fatia=meio/x`.
- legado: resposta sem `gastos` (parte 1, D-I): "sem dado", sem zero: CL-0 com a resposta antiga da parte 1 (`tests/e2e/centavo-primeiro-nivel.spec.ts`, CP-4).
- colisao: mesmo `quem` em duas factories (sai em duas fatias de tela, a conta soma sem ajuste) e sub-worker com worker: `tests/unit/cliques-conta.spec.ts` (CK-1) e `tests/e2e/centavo-primeiro-nivel.spec.ts` (CP-1).
- tempo: chamada nova a cada 10 s e pausa durante a mudança (CL-8 e CL-9 em tests/e2e/cliques-primeiro-nivel.spec.ts).
- falha: a busca da lista responde 500 e a lista anterior fica (CL-6 em tests/e2e/cliques-primeiro-nivel.spec.ts).
- real: n/a — todos os nomes, valores e horários dos testes são inventados.

## Success Criteria

```bash
# eval_2: tela (CL-0 a CL-13). Uma só entrada na fila do navegador; build antes, fora da trava.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -20 || return 1
  git checkout -q -- next-env.d.ts || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/cliques-primeiro-nivel.spec.ts --reporter=line 2>&1 | tail -40
}
# eval_1: tipos e unidade, sem navegador; cada arquivo roda sozinho (um arquivo que existe não pode mascarar o outro)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/cliques-conta.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/centavo-conta.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/idioma.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, somas que fecham em cada nível (CK-1 a CK-4), endereço (CK-5), regressão da conta da parte 1 e textos (idioma)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-5]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "tela (CL-0 a CL-13): três cliques, soma, Esc, endereço, lista, chegada, atualização, pausa, movimento, medidas, idiomas, temas e sem o botão"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11]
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
- supervisor: Dalva | agentspec:architect:genai-architect
- worker: Luna | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan
Reverter os cinco arquivos de código e os quatro de teste (o commit inteiro, com `git revert`). A aba volta ao primeiro nível da parte 1, com as seis linhas de uma vez, e a lista e a chegada somem. Nenhum dado é gravado: a tela só lê a resposta.

## Observability Hooks
(none)

## Anti-Patterns
- trocar a lista por um "carregando" a cada atualização (pisca);
- recriar `#centavo` a cada 10 s (perde o foco);
- botão "Ver as últimas chegando" em qualquer idioma;
- cor fixa em `.ts` ou `.tsx`, ou `--tk-*` fora de `.tk`;
- `quem` ou o texto do endereço em HTML cru (sempre React);
- decidir teste com `grep -c` ou mandar saída para `/dev/null`;
- editar teste da parte 1 além do ajuste de CP-1;
- mexer em `data.ts` para criar uma pausa nova: a pausa é a que existe;
- nome real, valor real, factory real ou bot real em teste, contrato ou commit.

## Do-Not-Touch
Os arquivos abaixo não mudam nesta folha, um por linha:
- src/components/data.ts
- src/components/format.ts
- src/components/tokenomics/saiu.tsx
- src/components/tokenomics/engenheiro.tsx
- src/components/tokenomics/equipe.tsx
- src/components/tokenomics/filtro.ts
- src/lib/numero.ts
- src/lib/tokenomics.ts
- src/lib/period.ts
- src/app/tokenomics/page.tsx
- src/server/gastos.ts
- src/server/tokenomics.ts
- src/server/metrics.ts
- src/server/contas-tarefas.ts
- src/lib/medidas.ts
- src/app/api/tokenomics/chamadas/route.ts
- config/prices.json
- config/tokenomics.json
- tests/e2e/centavo-dados.ts
- tests/e2e/tokenomics-historia.spec.ts
- tests/e2e/tokenomics-equipe.spec.ts
- tests/e2e/tokenomics-acertos.spec.ts
- tests/e2e/tokenomics-dados.ts
- tests/unit/centavo-servidor.spec.ts
- tests/unit/chamadas-servidor.spec.ts
- tests/unit/medidas.spec.ts

## Open Questions
- Esforço L com backend `claude`: `taskspec validate` aceita, com aviso: a folha tem duas evals (unit e tela). Se o dono quiser uma eval só, divide em duas folhas S ou M.
- A parte 1 (`centavo-primeiro-nivel`) já está no `origin/painel-v1` quando esta folha roda? A conferência supõe que sim; se não, a folha espera.
- Sub-worker vira Worker na tela (parte 1, D-C). Se o dono quiser a linha própria, muda a conta, não a tela.
- Fora deste eval, `npm run e2e` do fechamento roda o arquivo da parte 1 (CP-1 já ajustado) e as seções de TH-1 e TE-1.
