// F5e execucao-sem-lista: /api/runs?id=N&limit=1 devolve só a execução pedida (RunTabs, grafo e linha do tempo não pedem mais a lista inteira).
// 2.000 execuções sintéticas (nenhum dado real). Mensagem esperada na base: "expected 50 to be 1" (o id é ignorado e vem a página).
import { join } from "node:path";
import { beforeAll, expect, test, vi } from "vitest";
import { openDb } from "../../src/server/db";
import { config, tmp } from "./helpers";

// o vigia do runtime apagaria as arestas sintéticas: a rota roda com o banco aberto direto
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  let db: any;
  return { ...real, reply: (make: any) => Response.json(make((db ??= abre(process.env.OBS_DB!)))) };
});

const N = 2000;
let GET: (r: Request) => Promise<Response> | Response;

beforeAll(async () => {
  const dir = tmp();
  process.env.OBS_CONFIG = config(dir);
  process.env.OBS_DB = join(dir, "obs.db");
  const db = openDb(process.env.OBS_DB);
  const run = db.raw.prepare(
    "INSERT INTO run (id, external_id, source, kind, title, project, cwd, branch, billing, started_at, ended_at, outcome, inferred, role) VALUES (?, ?, 'claude-code', ?, ?, ?, ?, 'main', 'unknown', ?, ?, 'done', 0, NULL)",
  );
  const use = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-sonnet-4', ?, 100, 0, 0, 0, 'x.jsonl', ?, '2026-12-01T00:00:00Z', '{}')",
  );
  const edge = db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'e', 0, 'o')");
  db.raw.exec("BEGIN");
  {
    for (let i = 0; i < N; i++) {
      const ts = new Date(Date.UTC(2026, 10, 1) + i * 3_600_000).toISOString();
      // a execução 3 (a mais antiga das que têm worker) fica fora da primeira página
      run.run(i + 1, `s${i}`, "main", i === 7 ? "Relatório de Ação" : `Tarefa ${i}`, `proj-${i % 20}`, `/home/fake/proj-${i % 20}`, ts, ts);
      for (let k = 0; k < 3; k++) use.run(`m${i}-${k}`, i + 1, ts, 1000 + k, i * 10 + k);
    }
    // 2 workers (subagentes) em cada uma das 5 execuções mais antigas
    for (let i = 0; i < 5; i++)
      for (let w = 0; w < 2; w++) {
        const id = N + 1 + i * 2 + w;
        run.run(id, `w${i}-${w}`, "subagent", `Worker ${i}-${w}`, `proj-${i % 20}`, `/home/fake/proj-${i % 20}`, "2026-11-01T00:00:00Z", "2026-11-01T00:00:00Z");
        edge.run(i + 1, id);
      }
  }
  db.raw.exec("COMMIT");
  db.raw.close();
  ({ GET } = await import("../../src/app/api/runs/route"));
});

const get = async (qs: string) => {
  const t = performance.now();
  const r = await GET(new Request(`http://127.0.0.1/api/runs${qs}`));
  const text = await r.text();
  return { status: r.status, body: JSON.parse(text), ms: performance.now() - t, bytes: Buffer.byteLength(text) };
};

test("RI-1: ?id=N&limit=1 devolve só a execução abrível N, no formato da lista, em menos de 1 s", async () => {
  const tempos: number[] = [];
  let ultima: Awaited<ReturnType<typeof get>> | undefined;
  for (let i = 0; i < 5; i++) {
    ultima = await get("?id=500&limit=1");
    tempos.push(ultima.ms);
  }
  const { body } = ultima!;
  expect(body.runs.length).toBe(1);
  expect(body.count).toBe(1);
  expect(body.runs[0]).toMatchObject({ id: 500, externalId: "s499", kind: "main", repo: "proj-19", workers: 0, judges: 0 });
  expect(body.runs[0].label).toBe("Tarefa 499");
  expect(body.runs[0].runIds).toContain(500);
  expect(body.runs[0]).toHaveProperty("nanoUsd");
  expect(ultima!.bytes).toBeLessThanOrEqual(5_000);
  expect(tempos.sort((a, b) => a - b)[2]).toBeLessThan(1000);
});

test("RI-2: a execução com workers volta com a contagem dos workers", async () => {
  const { body } = await get("?id=1&limit=1");
  expect(body.runs.map((r: any) => [r.id, r.workers])).toEqual([[1, 2]]);
});

test("RI-3: id inexistente e id malformado não casam nenhuma execução, sem erro", async () => {
  for (const id of ["999999", "abc", "1x", "-1", "0"]) {
    const r = await get(`?id=${id}&limit=1`);
    expect(r.status, id).toBe(200);
    expect(r.body.runs, id).toEqual([]);
    expect(r.body.count, id).toBe(0);
  }
});

// F9a: o worker tem mãe por spawn, então abre por id com `parte` (antes não casava nenhuma execução)
test("RI-5: o worker abre por id, com a mãe em `parte`; o juiz sem mãe por spawn segue sem linha", async () => {
  expect((await get(`?id=${N + 11}&limit=1`)).body.runs).toEqual([]);
  for (const id of [N + 1]) {
    const r = await get(`?id=${id}&limit=1`);
    expect(r.status, String(id)).toBe(200);
    expect(r.body.runs.map((x: any) => x.id), String(id)).toEqual([id]);
    expect(r.body.runs[0].parte, String(id)).toBeTruthy();
    expect(r.body.count, String(id)).toBe(1);
  }
});

test("RI-4: sem id nada muda (a página de 50) e a rota sem limit continua devolvendo a lista inteira", async () => {
  expect((await get("?limit=50")).body.runs.length).toBe(50);
  expect((await get("")).body.runs.length).toBe(N + 10);
});
