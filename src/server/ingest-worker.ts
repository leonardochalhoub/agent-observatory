// Vigia fora do processo das requisições: própria conexão do SQLite (WAL: o leitor só vê transação concluída).
import { parentPort, workerData } from "node:worker_threads";
import type { Config } from "./config";
import { openDb } from "./db";
import { watch } from "./watch";

const { dbPath, config } = workerData as { dbPath: string; config: Config };
const db = openDb(dbPath);
watch(db, config, (ids) => parentPort!.postMessage(ids));
// o watch agenda o próximo ciclo com setTimeout().unref(); sem este intervalo a thread sai depois do primeiro ciclo
setInterval(() => {}, 2 ** 30);
