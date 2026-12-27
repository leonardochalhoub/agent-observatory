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

- **Interface `tempo`** — `runTree` retorna `tempo: TempoDoGrupo`; cada elemento de `tarefaArquitetura().despachos` também retorna `tempo: TempoDoGrupo`. Campos: `inicio`, `fim`, `decorridoMs`, `trabalhoMs`, `esperaMs`, `pausas` (null sem cobertura; caso contrário lista `{inicio,fim,duracaoMs,motivo}`) e `reinicios` (null sem cobertura; caso contrário lista de timestamps). Manter `runTree.total`, `DespachoArquitetura.total` e `Node.startedAt` sem mudança semântica.
- **B-1** [pedido: “eu quero saber início real”] O cabeçalho e a exportação usam `runTree.tempo` do mesmo grupo `totalRuns`. O início é o primeiro registro de trabalho observável, e o fim é o último registro do mesmo grupo ou a atualização quando ativo. Um `startedAt` do invólucro anterior ao primeiro evento não vale como início de trabalho. O decorrido é fim menos início e nunca excede o intervalo exibido; sem cobertura, campos temporais de `tempo` ficam null.
- **B-2** [pedido: “tempo em espera, tempo de processamento/trabalho”] Trabalho reutiliza a definição de Desempenho e une atividade concorrente antes da soma. Comando longo em execução cobre chamada até resultado. Espera pelo dono exige pergunta aberta e nenhum agente ativo; demais hiatos observáveis são espera sem causa. Agente-horas soma por agente e pode ultrapassar o decorrido.
- **B-3** [pedido: “quantidade de pausas”] Inferir pausas pelos horários dos eventos como hiatos na união dos intervalos de atividade de todos os agentes, usando a mesma definição de trabalho. Detalhar início/fim, duração e motivo. Motivo ausente: “sem registro”. Cobertura temporal insuficiente: quantidade/detalhe de pausas “sem registro”. Retomada após pausa ou nova sessão no mesmo papel com evidência de continuidade conta como reinício; novo WORKER paralelo não conta.
- **B-4** [pedido: “comparação com a aba Desempenho”] Reutilizar `medidas` e as mesmas linhas elegíveis de Desempenho. A seleção/visibilidade dos limiares n<8, 8–19, ≥20 pertence à folha visual subsequente.
- **B-5** [pedido: “eu quero saber início real”] Em cada despacho, `tempo` usa a janela do despacho e as suas atividades; manter `d.inicio`, `d.fim` e `d.total.durationMs` como campos legados separados. Nunca calcular o decorrido do despacho com a duração da vida das sessões.

## Provas sintéticas

- **A-1** Com fixture sintética na entrada real `runTree`, invólucro 17:00–20:00Z e primeiro evento de trabalho 18:15Z, a base falha porque apresenta 17:00Z como início e 180 min como duração. Após correção, apresenta 18:15Z, 20:00Z e 105 min; confere também duração ≤ fim − início.
- **A-2** Chama `trechosDe`/`duracaoUnida` com horários sintéticos paralelos e hiatos; cobre comando longo, pausa seguida de retomada, WORKER paralelo, sessão sem uso (sem cobertura) e despacho com `motivo: null` (sem causa). Sobreposição conta uma vez.
- **A-3** Chama `medidas` da produção com amostras de 8, 19 e 20 casos e usa os campos de mediana, p90 e p99 compartilhados com Desempenho; a apresentação omite caudas abaixo de 20 e comparação abaixo de 8.
- **A-4** Usa `tarefaArquitetura` sobre fixture sintética: `d.inicio` vem do despacho, `d.total.durationMs` continua das execuções, e o resumo novo não mistura as janelas. F4 registra a diferença de 11 min contra 13 h.

## Evidência observada

- **F4** `fotoDoDespacho` em `src/app/tarefas/[numero]/page.tsx` combina `d.inicio` (`dispatch.startedAt`) com `d.total.durationMs` (`metricOfRuns(d.execucoes)`). Medição: despacho de 11 min 31,941 s e execuções de 13 h 54 min 57,448 s, escopos distintos.
