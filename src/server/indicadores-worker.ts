// Como trabalhamos: a linha à parte dos indicadores. Lê os casos no primeiro pedido, guarda e recorta deles. Só lê o banco.
// Sem `try`: qualquer falha derruba a linha, quem pediu recebe 500 e o próximo pedido abre outra.
import { parentPort, workerData } from "node:worker_threads";
import { casosDeIndicadores, recorta, type Casos, type Recorte } from "./agile/indicadores";
import type { Config } from "./config";
import { openDb } from "./db";
import { aquiMesmo } from "./runtime";

const VALIDADE_MS = 10 * 60_000;

const { dbPath, config } = workerData as { dbPath: string; config: Config };
const db = openDb(dbPath, { readOnly: true });
aquiMesmo(db, config);

let guardados: { casos: Casos; lidoEm: number } | undefined;
let relendo = false;

/** Lê todos os casos do banco e troca os guardados. `lidoEm` é a hora em que a leitura começou, não a em que terminou. */
function le(): { casos: Casos; lidoEm: number } {
  const lidoEm = Date.now();
  return (guardados = { casos: casosDeIndicadores(db), lidoEm });
}

parentPort!.on("message", ({ id, recorte }: { id: number; recorte: Recorte }) => {
  const { casos, lidoEm } = guardados ?? le();
  parentPort!.postMessage({ id, lidoEm, indicadores: recorta(casos, recorte) });
  if (relendo || Date.now() - lidoEm <= VALIDADE_MS) return;
  // depois da resposta: quem pediu fica com os guardados; o que chegar durante a releitura espera por ela na fila da linha
  relendo = true;
  setImmediate(() => {
    le();
    relendo = false;
  });
});
