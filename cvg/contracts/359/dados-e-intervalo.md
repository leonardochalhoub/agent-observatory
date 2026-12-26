Papel: worker dados | task-architect.

# Dados e intervalo

## Bordas

- Entrada: grupo de execução e registros de eventos disponíveis.
- Saída: intervalo de execução, trabalho, espera, pausas, agente-horas e comparação com Desempenho.
- Paralelismo: unir intervalos de todos os agentes antes de calcular trabalho e hiatos.
- Dados incompletos: não inferir atividade a partir da vida de uma sessão; quando não houver cobertura temporal suficiente, pausas = “sem registro”.
- Falhas: fim ausente em execução ativa usa instante de atualização; nenhum valor pode exceder o intervalo exibido.
- Compatibilidade: sem mudança de esquema, ingestão, banco ou produção.

## Comportamentos

- **B-1** [pedido: “eu quero saber início real”] O cabeçalho e a exportação usam a mesma resposta de `/api/runs/:id/tree` (`runTree` sobre `totalRuns`). O início do grupo é o primeiro registro de trabalho observável, e o fim é o último registro do mesmo grupo ou a atualização quando ativo. Um `startedAt` do invólucro anterior ao primeiro evento não vale como início de trabalho. O decorrido é fim menos início e nunca excede o intervalo exibido; sem cobertura de evento, início de trabalho fica “sem registro”.
- **B-2** [pedido: “tempo em espera, tempo de processamento/trabalho”] Trabalho reutiliza a definição de Desempenho e une atividade concorrente antes da soma. Comando longo em execução cobre chamada até resultado. Espera pelo dono exige pergunta aberta e nenhum agente ativo; demais hiatos observáveis são espera sem causa. Agente-horas soma por agente e pode ultrapassar o decorrido.
- **B-3** [pedido: “quantidade de pausas”] Inferir pausas pelos horários dos eventos como hiatos na união dos intervalos de atividade de todos os agentes, usando a mesma definição de trabalho. Detalhar início/fim, duração e motivo. Motivo ausente: “sem registro”. Cobertura temporal insuficiente: quantidade/detalhe de pausas “sem registro”. Retomada após pausa ou nova sessão no mesmo papel com evidência de continuidade conta como reinício; novo WORKER paralelo não conta.
- **B-4** [pedido: “comparação com a aba Desempenho”] Usar mesmo grupo e medidas existentes, separando trabalho e espera. Com n≥20 mostrar mediana, p90, p99 e n; n=8..19 mediana e n; n<8 omitir comparação. Usar as mesmas linhas elegíveis de Desempenho.

## Provas sintéticas

- **A-1** Com fixture sintética na entrada real `runTree`, invólucro 17:00–20:00Z e primeiro evento de trabalho 18:15Z, a base falha porque apresenta 17:00Z como início e 180 min como duração. Após correção, apresenta 18:15Z, 20:00Z e 105 min; confere também duração ≤ fim − início.
- **A-2** Cobre intervalos paralelos, comando longo, pergunta aberta sem agentes, hiato sem causa, retomada, outro WORKER paralelo, evidência temporal ausente e motivo ausente. Trabalho e espera não excedem o intervalo; agente-horas pode exceder.
- **A-3** Confere igualdade das medidas da aba Desempenho e transições n=7, 8, 19 e 20.
