// F5e finops-sem-lista: o /api/finops devolve os nomes de projeto do filtro (antes a tela pedia a lista inteira de /api/runs).
// 2.000 execuções sintéticas + 300 cópias temporárias (nenhum dado real). Mensagem esperada na base: "expected undefined to deeply equal [...]".
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { beforeAll, expect, test, vi } from "vitest";
import { openDb } from "../../src/server/db";
import { config, tmp } from "./helpers";

// o vigia do runtime apagaria dados sintéticos: a rota roda com o banco aberto direto
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  let db: any;
  return { ...real, reply: (make: any) => Response.json(make((db ??= abre(process.env.OBS_DB!)))) };
});

const N = 2000;
const TEMP = 300;
let GET: (r: Request) => Promise<Response> | Response;

beforeAll(async () => {
  const dir = tmp();
  process.env.OBS_CONFIG = config(dir);
  process.env.OBS_DB = join(dir, "obs.db");
  const db = openDb(process.env.OBS_DB);
  const run = db.raw.prepare(
    "INSERT INTO run (id, external_id, source, kind, title, project, cwd, branch, billing, started_at, ended_at, outcome, inferred, role) VALUES (?, ?, 'claude-code', 'main', ?, ?, ?, 'main', 'unknown', ?, ?, 'done', 0, NULL)",
  );
  const use = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-sonnet-4', ?, 100, 0, 0, 0, 'x.jsonl', ?, '2026-12-01T00:00:00Z', '{}')",
  );
  db.raw.exec("BEGIN");
  for (let i = 0; i < N + TEMP; i++) {
    const ts = new Date(Date.UTC(2026, 10, 1) + i * 3_600_000).toISOString();
    const pasta = i < N ? `/home/fake/proj-${i % 20}` : `/tmp/cvg-wt-${i}x/app`;
    run.run(i + 1, `s${i}`, `Tarefa ${i}`, i < N ? `proj-${i % 20}` : `/tmp/cvg-wt-${i}x`, pasta, ts, ts);
    if (i < N) for (let k = 0; k < 3; k++) use.run(`m${i}-${k}`, i + 1, ts, 1000 + k, i * 10 + k);
  }
  db.raw.exec("COMMIT");
  db.raw.close();
  ({ GET } = await import("../../src/app/api/finops/route"));
});

const PERIODO = "period=intervalo&from=2026-10-30&to=2027-03-01";
const get = async (qs: string) => {
  const r = await GET(new Request(`http://127.0.0.1/api/finops?${PERIODO}${qs}`));
  const text = await r.text();
  return { status: r.status, body: JSON.parse(text), bytes: Buffer.byteLength(text) };
};

test("FP-1: projects traz um item por projeto, ordenado, com as cópias temporárias juntas e sem caminho", async () => {
  const { status, body } = await get("");
  expect(status).toBe(200);
  const esperado = [...Array.from({ length: 20 }, (_, i) => `proj-${i}`), "cópia temporária"].sort();
  expect(body.projects).toEqual(esperado);
});

test("FP-2: a primeira carga do FinOps com 2.000 execuções transfere até 300 KB (gzip, como o next start serve) e os totais não mudam", async () => {
  const r = await GET(new Request(`http://127.0.0.1/api/finops?${PERIODO}`));
  const text = await r.text();
  const body = JSON.parse(text);
  expect(gzipSync(text).length, "bytes transferidos com gzip").toBeLessThanOrEqual(300_000);
  expect(body.total.calls).toBe(N * 3);
});

test("FP-3: filtrar por projeto muda os totais, mas a lista de projetos continua inteira", async () => {
  const { body } = await get("&project=proj-3");
  expect(body.total.calls).toBe((N / 20) * 3);
  expect(body.projects, "projects em /api/finops").toBeInstanceOf(Array);
  expect(body.projects).toHaveLength(21);
});
