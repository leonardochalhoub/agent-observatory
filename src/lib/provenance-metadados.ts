export const metadadosDoCusto = {
  rule: "Equivalente em API (estimativa): tokens × preço vigente na data da chamada, somando entrada, saída, escrita de cache e leitura de cache",
  source: "Registros de chamadas aos modelos no período",
};

/** Metadados de indicadores derivados das listas. Podem ser renderizados sem buscar a API. */
export const metadadosDaLista = {
  tarefas: {
    rule: "Cartões da coluna Concluída com término no período",
    note: "Vêm das tarefas do Orca e do registro da factory (factory/runs.jsonl). As linhas estão na lista; não há registro de chamada para este número.",
  },
  aceite: {
    rule: "Primeira tentativa de cada folha no período, aceita ou não",
    note: "Vêm do registro da factory (factory/runs.jsonl), uma linha por folha. As linhas estão na lista; não há registro de chamada para este número.",
  },
};
