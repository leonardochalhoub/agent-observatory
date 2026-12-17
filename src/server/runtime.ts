// Um banco e um vigia por processo. No globalThis porque instrumentation e cada rota são empacotados à parte.
import { loadConfig } from "./config";
import { openDb, type Db } from "./db";
import { Worker } from "node:worker_threads";

type Listener = (runIds: number[]) => void;
interface Runtime {
  db: Db;
  listeners: Set<Listener>;
}

const store = globalThis as typeof globalThis & { observatory?: Runtime };

export function runtime(): Runtime {
  if (!store.observatory) {
    const config = loadConfig();
    const dbPath = process.env.OBS_DB || "data/obs.db";
    const db = openDb(dbPath);
    const listeners = new Set<Listener>();
    store.observatory = { db, listeners };
    let ending = false;
    process.once("exit", () => (ending = true));
    const start = () => {
      const worker = new Worker(new URL("./ingest-worker.ts", import.meta.url), { workerData: { dbPath, config } });
      worker.on("message", (ids: number[]) => listeners.forEach((l) => l(ids)));
      worker.unref();
      let restarted = false;
      const again = () => {
        if (restarted || ending) return;
        restarted = true;
        // sem a mensagem do erro: pode citar caminho
        console.error("ingestão parou; reiniciando");
        setTimeout(start, 1_000).unref();
      };
      worker.on("error", again);
      worker.on("exit", again);
    };
    start();
  }
  return store.observatory;
}

export const now = () => new Date(process.env.OBS_NOW || Date.now());

/** Resposta de rota: erro inesperado nunca leva mensagem, que pode citar caminho ou conteúdo. */
export function reply(make: (db: Db) => unknown): Response {
  try {
    const body = make(runtime().db);
    return body === undefined ? Response.json({ erro: "não encontrado" }, { status: 404 }) : Response.json(body);
  } catch {
    return Response.json({ erro: "falha interna" }, { status: 500 });
  }
}

export const badRequest = () => Response.json({ erro: "parâmetro inválido" }, { status: 400 });

/** Só dígitos; nenhum parâmetro vira caminho nem SQL. */
export const runId = (raw: string | null) => (raw && /^\d{1,15}$/.test(raw) ? Number(raw) : null);
