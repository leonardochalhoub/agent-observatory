// Apoio das provas de /passos e /json (folha 1 do trace-em-passos): banco inventado (Loja Aurora), sem dado real.
// Chama o handler GET da rota, como a página faz; a rota ainda não existe na base, então a falha é a asserção de `chama`.
import { join } from "node:path";
import { expect } from "vitest";
import { openDb } from "../../src/server/db";
import { tmp } from "./helpers";

export const CWD = "/home/fake/loja-aurora";
const BASE = Date.UTC(2026, 11, 24, 10, 0, 0);
/** Instante de `s` segundos depois de 10:00 de 24/12/2026 (UTC). */
export const em = (s: number): string => new Date(BASE + s * 1000).toISOString();
export const ROTA_PASSOS = "../../src/app/api/traces/[id]/passos/route";
export const ROTA_JSON = "../../src/app/api/traces/[id]/json/route";

export function novoBanco(): any {
  return openDb(join(tmp(), "obs.db"));
}

export function run(db: any, id: number, name: string, source: string, start: string, end: string | null, o: { role?: string | null; cwd?: string; tool?: string | null } = {}) {
  return db.raw
    .prepare("INSERT INTO run (id, external_id, source, name, role, cwd, tool_use_id, project, started_at, ended_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
    .run(id, `r${id}`, source, name, o.role ?? null, o.cwd ?? CWD, o.tool ?? null, "loja-aurora", start, end);
}

export function edge(db: any, from: number, to: number, kind: string) {
  return db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,'x',0,'x')").run(from, to, kind);
}

export function judgment(db: any, runId: number, verdict: string | null, passes = 1, judgeType = "codigo") {
  return db.raw.prepare("INSERT INTO judgment (run_id, verdict, passes, judge_type, judge_temperature) VALUES (?,?,?,?,null)").run(runId, verdict, passes, judgeType);
}

/** Um evento; `ts` null é um passo sem hora. A linha do arquivo sai do id, para a fonte ser conferível. */
export function ev(db: any, id: number, runId: number, ts: string | null, type: string, name: string | null, ref: string | null, body: string | null, error = 0, truncated = 0) {
  return db.raw
    .prepare("INSERT INTO event (id, run_id, ts, type, name, ref, body, truncated, error, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,?,?,?,?,'t.jsonl',?,'x',?)")
    .run(id, runId, ts, type, name, ref, body, truncated, error, 100 + id, `k${id}`);
}

/** Uma chamada de modelo (a resposta que vem depois de `ts` até a próxima chamada). */
export function use(db: any, id: number, runId: number, ts: string, source = "claude-code") {
  return db.raw
    .prepare("INSERT INTO usage (id, source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins) VALUES (?,?,?,?,?,?,'claude-sonnet-5-5',1,1,'t.jsonl',1,'x','{}')")
    .run(id, source, `m${id}`, runId, ts, source === "codex" ? "codex" : "anthropic");
}

/** Chama o handler GET de `rota` com o banco dado, do jeito que o servidor chama. */
export async function chama(db: any, rota: string, id: string): Promise<Response> {
  (globalThis as any).observatory = { db, listeners: new Set() };
  const mod: any = await import(/* @vite-ignore */ rota).catch((e: unknown) => ({ erro: String(e) }));
  expect(typeof mod.GET, `GET de ${rota}`).toBe("function");
  return mod.GET(new Request(`http://127.0.0.1/api/traces/${id}`), { params: Promise.resolve({ id }) });
}
