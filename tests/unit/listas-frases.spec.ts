// F74 listas-em-tres: src/i18n/listas.json segue o anexo A da folha, letra por letra, em espanhol e inglês.
// O bloco ANEXO_A é o JSON do anexo A copiado por script (não redigitado). O que não se compara como está:
// - "{n} tarefa" é de desempenho.json, com a mesma tradução (a tabela não aceita chave repetida): fica de fora;
// - "{x} de {n}" no anexo é "{n} de {total}" no código (o lugar do total tem outro nome);
// - o título de grupo do código acrescenta " · {repo} · {dia}" ao texto do anexo.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const ANEXO_A: Record<string, [string, string]> = {
    "Estado": [
      "Estado",
      "Status"
    ],
    "Todos os estados": [
      "Todos los estados",
      "All statuses"
    ],
    "Todos os bots": [
      "Todos los bots",
      "All bots"
    ],
    "Todos os períodos": [
      "Todos los períodos",
      "All periods"
    ],
    "Ordem": [
      "Orden",
      "Order"
    ],
    "Por situação": [
      "Por estado",
      "By status"
    ],
    "Mais recentes": [
      "Más recientes",
      "Most recent"
    ],
    "Limpar filtros": [
      "Quitar filtros",
      "Clear filters"
    ],
    "Na fila": [
      "En la cola",
      "In the queue"
    ],
    "Esperando a primeira execução": [
      "Esperando la primera ejecución",
      "Waiting for the first run"
    ],
    "tempo não medido": [
      "tiempo sin medir",
      "time not measured"
    ],
    "custo não calculado: falta o preço deste modelo": [
      "coste sin calcular: falta el precio de este modelo",
      "cost not calculated: the price of this model is missing"
    ],
    "{n} tarefa": [
      "{n} tarea",
      "{n} task"
    ],
    "{x} de {n} tarefa": [
      "{x} de {n} tarea",
      "{x} of {n} task"
    ],
    "{x} de {n} tarefas": [
      "{x} de {n} tareas",
      "{x} of {n} tasks"
    ],
    "{n} tarefa desta factory": [
      "{n} tarea de esta factory",
      "{n} task in this factory"
    ],
    "{n} tarefas desta factory": [
      "{n} tareas de esta factory",
      "{n} tasks in this factory"
    ],
    "{x} de {n} tarefa desta factory": [
      "{x} de {n} tarea de esta factory",
      "{x} of {n} task in this factory"
    ],
    "{x} de {n} tarefas desta factory": [
      "{x} de {n} tareas de esta factory",
      "{x} of {n} tasks in this factory"
    ],
    "Nenhuma tarefa desta factory ainda.": [
      "Esta factory aún no tiene tareas.",
      "This factory has no tasks yet."
    ],
    "Nenhuma tarefa neste filtro": [
      "Ninguna tarea con este filtro",
      "No tasks match this filter"
    ],
    "Quantas tarefas mostrar": [
      "Cuántas tareas mostrar",
      "How many tasks to show"
    ],
    "Tudo ({n})": [
      "Todo ({n})",
      "All ({n})"
    ],
    "Buscar": [
      "Buscar",
      "Search"
    ],
    "Só com WORKERS": [
      "Solo con WORKERS",
      "With WORKERS only"
    ],
    "Todas as tarefas": [
      "Todas las tareas",
      "All tasks"
    ],
    "Abrir a tarefa": [
      "Abrir la tarea",
      "Open the task"
    ],
    "Tarefa: {titulo}": [
      "Tarea: {titulo}",
      "Task: {titulo}"
    ],
    "{n} execução": [
      "{n} ejecución",
      "{n} run"
    ],
    "{n} execuções": [
      "{n} ejecuciones",
      "{n} runs"
    ],
    "{x} de {n} execução": [
      "{x} de {n} ejecución",
      "{x} of {n} run"
    ],
    "{x} de {n} execuções": [
      "{x} de {n} ejecuciones",
      "{x} of {n} runs"
    ],
    "{n} execução desta tarefa": [
      "{n} ejecución de esta tarea",
      "{n} run in this task"
    ],
    "{n} execuções desta tarefa": [
      "{n} ejecuciones de esta tarea",
      "{n} runs in this task"
    ],
    "{n} execução desta factory": [
      "{n} ejecución de esta factory",
      "{n} run in this factory"
    ],
    "{n} execuções desta factory": [
      "{n} ejecuciones de esta factory",
      "{n} runs in this factory"
    ],
    "{n} trace": [
      "{n} trace",
      "{n} trace"
    ],
    "{n} traces": [
      "{n} traces",
      "{n} traces"
    ],
    "{n} WORKER": [
      "{n} WORKER",
      "{n} WORKER"
    ],
    "{n} WORKERS": [
      "{n} WORKERS",
      "{n} WORKERS"
    ],
    "{n} JUIZ": [
      "{n} JUEZ",
      "{n} JUDGE"
    ],
    "{n} JUÍZES": [
      "{n} JUECES",
      "{n} JUDGES"
    ],
    "{n} acima de 200k": [
      "{n} por encima de 200k",
      "{n} over 200k"
    ],
    "SUPERVISOR": [
      "SUPERVISOR",
      "SUPERVISOR"
    ],
    "WORKER": [
      "WORKER",
      "WORKER"
    ],
    "JUIZ": [
      "JUEZ",
      "JUDGE"
    ],
    "{n} WORKER sem SUPERVISOR": [
      "{n} WORKER sin SUPERVISOR",
      "{n} WORKER without a SUPERVISOR"
    ],
    "{n} WORKERS sem SUPERVISOR": [
      "{n} WORKERS sin SUPERVISOR",
      "{n} WORKERS without a SUPERVISOR"
    ],
    "De antes de 21/12/2026: {n} WORKER sem SUPERVISOR conhecido": [
      "De antes del 21/12/2026: {n} WORKER sin SUPERVISOR conocido",
      "From before 12/21/2026: {n} WORKER with no known SUPERVISOR"
    ],
    "De antes de 21/12/2026: {n} WORKERS sem SUPERVISOR conhecido": [
      "De antes del 21/12/2026: {n} WORKERS sin SUPERVISOR conocido",
      "From before 12/21/2026: {n} WORKERS with no known SUPERVISOR"
    ],
    "não ficou registrado quem chamou": [
      "no quedó registrado quién lo llamó",
      "no record of who called it"
    ],
    "duas conversas podem ter chamado": [
      "dos conversaciones pueden haberlo llamado",
      "two conversations could have called it"
    ],
    "começou antes de o painel registrar quem chama quem": [
      "empezó antes de que el panel registrara quién llama a quién",
      "it started before the dashboard recorded who calls whom"
    ],
    "Nenhuma execução para esta tarefa.": [
      "Esta tarea no tiene ejecuciones.",
      "This task has no runs."
    ],
    "Nenhuma execução neste filtro": [
      "Ninguna ejecución con este filtro",
      "No runs match this filter"
    ],
    "Nenhuma execução desta factory ainda.": [
      "Esta factory aún no tiene ejecuciones.",
      "This factory has no runs yet."
    ],
    "Nenhuma execução registrada.": [
      "No hay ejecuciones registradas.",
      "No runs recorded."
    ],
    "Atualizar": [
      "Actualizar",
      "Refresh"
    ],
    "Carregar mais ({n})": [
      "Cargar más ({n})",
      "Load more ({n})"
    ]
  };

const DE_OUTRA_TABELA = new Set(["{n} tarefa"]);
const RENOMEADO: Record<string, string> = {
  "{x} de {n} tarefa": "{n} de {total} tarefa",
  "{x} de {n} tarefas": "{n} de {total} tarefas",
  "{x} de {n} execução": "{n} de {total} execução",
  "{x} de {n} execuções": "{n} de {total} execuções",
};
const COM_GRUPO = new Set(["{n} WORKER sem SUPERVISOR", "{n} WORKERS sem SUPERVISOR"]);
const SUFIXO_GRUPO = " · {repo} · {dia}";

const TABELA = JSON.parse(readFileSync(join(__dirname, "..", "..", "src", "i18n", "listas.json"), "utf8")) as Record<string, [string, string]>;

/** A chave como a tabela a escreve. */
const naTabela = (chave: string) => (COM_GRUPO.has(chave) ? chave + SUFIXO_GRUPO : (RENOMEADO[chave] ?? chave));
/** O par (espanhol, inglês) que o anexo pede, escrito com os nomes de lugar da tabela. */
const esperado = (chave: string, [es, en]: [string, string]): [string, string] => {
  const ren = (s: string) => (RENOMEADO[chave] ? s.replace(/\{n\}/g, "{total}").replace(/\{x\}/g, "{n}") : s);
  const sufixo = COM_GRUPO.has(chave) ? SUFIXO_GRUPO : "";
  return [ren(es) + sufixo, ren(en) + sufixo];
};

describe("F74 anexo A: src/i18n/listas.json segue a letra", () => {
  for (const [chave, par] of Object.entries(ANEXO_A)) {
    if (DE_OUTRA_TABELA.has(chave)) continue;
    test(`"${chave}" em espanhol e inglês`, () => {
      const nome = naTabela(chave);
      expect(Object.hasOwn(TABELA, nome), `falta a chave "${nome}"`).toBe(true);
      expect(TABELA[nome], nome).toEqual(esperado(chave, par));
    });
  }
  test("Só com WORKERS é a chave; Só com workers saiu", () => {
    expect(Object.hasOwn(TABELA, "Só com WORKERS")).toBe(true);
    expect(Object.hasOwn(TABELA, "Só com workers")).toBe(false);
  });
  // Frases que já existiam no código e não estão no anexo A; o código precisa delas.
  const JA_EXISTIAM = new Set(["{de} a {ate}", "{n}: {motivo}"]);
  test("a tabela não traz chave que o anexo não pede", () => {
    const pedidas = Object.keys(ANEXO_A).filter((c) => !DE_OUTRA_TABELA.has(c)).map(naTabela).sort();
    expect(Object.keys(TABELA).filter((c) => !JA_EXISTIAM.has(c)).sort()).toEqual(pedidas);
  });
});
