// Vigia fora do processo das requisições: própria conexão do SQLite (WAL: o leitor só vê transação concluída).
import { parentPort, workerData } from "node:worker_threads";
import { atualizaCodigo } from "./codigo";
import type { Config } from "./config";
import { openDb } from "./db";
import { watch } from "./watch";
import { DE } from "./tokenomics";

const { dbPath, config } = workerData as { dbPath: string; config: Config };
const db = openDb(dbPath);
watch(db, config, (ids) => parentPort!.postMessage(ids));
// o watch agenda o próximo ciclo com setTimeout().unref(); sem este intervalo a thread sai depois do primeiro ciclo
setInterval(() => {}, 2 ** 30);
// a contagem de linhas por dia roda aqui, na thread do vigia: a resposta da página só lê a meta
/** Atualiza a contagem de linhas de código por dia; falha vai para o log só com o código do erro. */
const codigo = () => {
  try {
    atualizaCodigo(db, new Date(), DE);
  } catch (e) {
    console.error(`código por dia falhou (${(e as NodeJS.ErrnoException).code ?? "erro"})`);
  }
};
setTimeout(codigo, 5_000).unref();
setInterval(codigo, 600_000);
