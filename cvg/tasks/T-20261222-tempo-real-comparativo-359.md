# Comparativo real de tempo no cabeçalho da arquitetura

Papel: worker task-architect | agentspec:architect:genai-architect.

## Pedido
[ pedido: "Comparação com a aba Desempenho usando o cálculo e os grupos existentes." ]

O resumo temporal da árvore deve preencher `tempo.comparacao` usando os casos do mesmo recorte do grupo e as medidas já compartilhadas com Desempenho. Não criar uma segunda regra de agrupamento nem uma conta estatística paralela. Trabalho e espera são distribuições independentes; cada par do mesmo caso permanece associado antes de ordenar cada medida.

## Comportamentos

- B-1: `runTree` devolve comparação para tarefa/grupo elegível e `null` quando não há recorte ou casos comparáveis.
- B-2: cada caso do comparativo é medido pelo mesmo caminho de trabalho e espera que alimenta `tempoDoGrupo`; seus intervalos de trabalho são unidos, e espera é a diferença do decorrido pelo trabalho.
- B-3: `casos` é o número exato de casos comparáveis; `mediana` contém `trabalhoMs` e `esperaMs` calculados pelo helper compartilhado `medidas`.
- B-4: com 20 casos, p90 e p99 estão presentes e iguais aos resultados do helper compartilhado; a partir de 8 e abaixo de 20, o dado da mediana e a contagem são suficientes para o consumidor escolher a apresentação; abaixo de 8, comparação é nula.
- B-5: o `href` aponta a `/desempenho` com os mesmos parâmetros de tarefa, período e factory usados para selecionar os casos.

## Bordas

- Vazio: sem dados do recorte, `comparacao` nula.
- Limites: conferir n=7, 8, 19 e 20.
- Paralelismo: intervalos sobrepostos contam uma vez no trabalho.
- Dados ausentes: caso sem medida necessária não entra em `casos`.
- Recorte: tarefa, factory e período filtram os dois lados da comparação igualmente.
- Compatibilidade: as medidas legadas de `runTree.total` não mudam.

## Prova

Teste de unidade backend com banco sintético e execuções distintas, invocando `runTree` e verificando o valor real de `tempo.comparacao`, o href e as medidas compartilhadas. A prova deve falhar na base porque `tempoDoGrupo` sempre preenche `comparacao: null`.
