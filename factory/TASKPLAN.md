# TaskPlan: folhas do painel-v1 (manifesto: `taskplan-v1.json`)

Uma folha por worker, na ordem abaixo; cada uma é mergeada antes da próxima (PR para `painel-v1`). Teto: 15 min e 4 reprovações.
Antes de cada folha: Task-Spec próprio assinado (os caminhos são a previsão; confira), dataset dourado em `factory/golden/`, juiz só com diff e spec.
Folha que não couber é fatiada de novo. Ordem por prioridade do dono: FinOps, grafo, sem dado duplicado com um só agente (cartao-agente), spans, depois tabelas, gráfico e Designer. Toda lista nova usa `lista-30`; todo gráfico começa o eixo Y em 0; ausente = "não registrado".
Código antigo não aceito (branch `wip-tela`, stash 46378462) entra só pelas folhas. O spec `tela-c-execucoes` é substituído por estas folhas.

| # | Folha | Tam. | Depende de | Entrega | Requisitos |
|---|---|---|---|---|---|
| 1 | finops-usavel | S | — | FinOps por instantâneo com 'ver a fonte' no intervalo resolvido; eixo Y em 0; Ingestão ao vivo | S1-S4 D1 D5 D6 F1 F2 F4 F5 F6 P4 |
| 2 | finops-rotulos | XS | finops-usavel | rótulo do dia leva o ano quando o intervalo cruza anos; projeto chamado Todos não se confunde com o filtro vazio | F1 achados codex |
| 3 | grafo-layout | XS | finops-usavel | função pura: juízes em cima, supervisor, workers, sub-workers; um nó por agente; juiz aponta para supervisor | F G |
| 4 | exec-lista | S | finops-usavel | lista de execuções: busca, filtro inicial, nome curto, selos workers/juízes/>200k, filtros, voltar/avançar (base: branch wip-tela) | C1 H-historico P9 |
| 5 | grafo-tela | S | exec-lista, grafo-layout | React Flow desenha os nós; cabeçalho 1 supervisor, N workers, M juízes; delegação, retorno e avaliação distinguíveis sem cor | F G P6 C2 C3 C8 |
| 6 | grafo-zoom | XS | grafo-tela | aproximar, afastar, centralizar tudo por teclado; abre enquadrado | H |
| 7 | juiz-ledger | S | finops-usavel | veredito, passes, início/fim, judge_type e judge_temperature do ledger; linha encerrada nunca fica 'inativo'; juiz fora de filhos | I2 I3 E secao-3 |
| 8 | juiz-sessoes | S | juiz-ledger | tokens/modelo/effort/custo do juiz e executor pela sessão Codex/Claude casada (inferida, sem reuso) | I2 secao-3 |
| 9 | juiz-tela | S | grafo-tela, juiz-ledger | nó de juiz só se chamado e sempre ligado; linha Juízes separada no total | E I1 secao-3 |
| 10 | cartao-agente | S | grafo-tela | modelo, temperatura, effort, custo próprio e total, contexto máximo (selo >200k); sem coluna duplicada; suposições do Codex visíveis | D C4 P3 P5 P7 |
| 11 | spans-spec | XS | finops-usavel | DEFINE, DESIGN e EVALS de spans (nomes conferidos em MLflow e OpenTelemetry GenAI) | spans |
| 12 | spans-dados | S | spans-spec | árvore de spans redigida; tokens só em chamada de modelo; duração inferida marcada | spans |
| 13 | painel-detalhe | S | cartao-agente | abas, linha do tempo, ao vivo com reconexão; pensamento vazio = Não registrado | E-HISTUI P8 B3 |
| 14 | spans-tela | S | spans-dados, painel-detalhe | cascata, detalhe, filtro por tipo e erro, 30 visíveis, totais = soma | spans |
| 15 | lista-30 | XS | finops-usavel | componente único 30 visíveis + Mais N itens, totais de todos, busca antes do corte, números à direita | B2 B3 B4 |
| 16 | tabela-agentes | S | lista-30, exec-lista, juiz-ledger | colunas na ordem do HANDOFF; ler temperatura, effort e veredito | B1 B5 D |
| 17 | grafico-tokens | S | finops-usavel | balão no hover, legenda liga/desliga, clique na barra filtra, custo antes de tokens, tabelas em abas | A C5 F6 |
| 18 | arvore-estreita | XS | grafo-tela | árvore em lista abaixo de 900px | C6 |
| 19 | acabamento | XS | painel-detalhe | 'Não registrado' uma vez no cabeçalho; cartões duplicados em ?run=29; escopo dos números na Ingestão; aviso de cost-state com os dois valores | C7 C9 C10 C11 C12 |
| 20 | dados-reais | XS | juiz-sessoes, tabela-agentes, spans-tela | ingest + reconcile + API em 127.0.0.1 com dados reais, só local, nada no git | secao-4 |
