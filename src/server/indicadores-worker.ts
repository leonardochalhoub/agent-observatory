// Como trabalhamos: a linha à parte dos indicadores. A cada "le", lê os casos, guarda no arquivo e devolve à rota. Só lê o banco.
// Sem `try`: qualquer falha derruba a linha e a rota abre outra num próximo pedido.
import { parentPort, workerData } from "node:worker_threads";
import { obj } from "./adapters/types";
import { casosDeIndicadores, type Casos } from "./agile/indicadores";
import type { Config } from "./config";
import { openDb } from "./db";
import { gravaArquivo } from "./respostas-arquivo";
import { aquiMesmo } from "./runtime";

const { dbPath, config, arquivo, versao } = workerData as { dbPath: string; config: Config; arquivo: string; versao: string };
const db = openDb(dbPath, { readOnly: true });
aquiMesmo(db, config);

type Dados = Casos["tarefas"][number]["eventos"][number]["dados"];

/**
 * Deixa nos dados de um acontecimento só o que `recorta` lê, sem o texto livre: das perguntas fica a quantidade, e de
 * `fields` em objeto ficam os nomes das chaves (em lista, a lista de nomes).
 */
function enxugaDados({ status, to, from, fields, answers, ask }: Dados): Dados {
  const { questions } = obj(ask);
  return {
    status,
    to,
    from,
    answers,
    fields: Array.isArray(fields) ? fields : fields && typeof fields === "object" ? Object.fromEntries(Object.keys(fields).map((c) => [c, null])) : undefined,
    ask: Array.isArray(questions) ? { questions: questions.map(() => null) } : undefined,
  };
}

/** Tira dos casos o que nenhuma conta usa, antes de guardar: texto livre dos acontecimentos, linha crua e sessões do medidor. */
function enxuga(casos: Casos): Casos {
  return {
    ...casos,
    tarefas: casos.tarefas.map((t) => ({ ...t, eventos: t.eventos.map((e) => ({ ...e, dados: enxugaDados(e.dados) })) })),
    ciclos: casos.ciclos.map((c) => ({ ...c, linha: {}, sessoes: [], campos: 0, tamanho: null })),
  };
}

parentPort!.on("message", () => {
  // a hora é a do começo da leitura, não a do fim
  const lidoEm = Date.now();
  const casos = enxuga(casosDeIndicadores(db));
  gravaArquivo(arquivo, versao, [{ url: "indicadores-casos", status: 200, corpo: JSON.stringify(casos), em: lidoEm }]);
  parentPort!.postMessage({ casos, lidoEm });
});
