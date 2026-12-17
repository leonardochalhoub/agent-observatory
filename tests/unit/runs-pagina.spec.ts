// F5b api-runs-rapido: /api/runs?limit=N devolve uma página; busca e "só com workers" valem para todas as execuções.
// 2.000 execuções sintéticas (nenhum dado real). Mensagens esperadas na base: "expected 2100 to be 50" etc.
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

test("P-1: a primeira página tem 50 execuções, no máximo 200 KB e mediana de 5 chamadas abaixo de 1 s", async () => {
  const tempos: number[] = [];
  let ultima: Awaited<ReturnType<typeof get>> | undefined;
  for (let i = 0; i < 5; i++) {
    ultima = await get("?limit=50");
    tempos.push(ultima.ms);
  }
  expect(ultima!.body.runs.length).toBe(50);
  expect(ultima!.bytes).toBeLessThanOrEqual(200_000);
  expect(tempos.sort((a, b) => a - b)[2]).toBeLessThan(1000);
});

test("P-2: a página traz o total (count e all) e a mais recente vem primeiro", async () => {
  const { body } = await get("?limit=50");
  expect(body.all).toBe(N);
  expect(body.count).toBe(N);
  expect(body.runs[0].label).toBe(`Tarefa ${N - 1}`);
  expect(body.runs[0].runIds).toContain(body.runs[0].id);
});

test("P-3: 'só com workers' vale para todas, não só para a página (as 5 com worker são as mais antigas)", async () => {
  const { body } = await get("?limit=50&workers=1");
  expect(body.count).toBe(5);
  expect(body.all).toBe(N);
  expect(body.runs.length).toBe(5);
  expect(body.runs.every((r: any) => r.workers === 2)).toBe(true);
});

test("P-4: a busca vale para todas, sem acento nem caixa, e soma com 'só com workers'", async () => {
  const achou = await get(`?limit=50&q=${encodeURIComponent("RELATORIO DE ACAO")}`);
  expect(achou.body.count).toBe(1);
  expect(achou.body.runs[0].label).toBe("Relatório de Ação");
  const projeto = await get("?limit=50&q=proj-3");
  expect(projeto.body.count).toBe(N / 20);
  expect((await get("?limit=50&q=proj-3&workers=1")).body.count).toBe(1);
  expect((await get("?limit=50&q=nada-disso")).body.runs).toEqual([]);
});

test("P-5: limit maior mostra mais; limit inválido é 400; sem limit vem a lista inteira com total (compatível)", async () => {
  expect((await get("?limit=120")).body.runs.length).toBe(120);
  for (const ruim of ["?limit=0", "?limit=abc", "?limit=501", "?limit=-1"]) expect((await get(ruim)).status).toBe(400);
  const inteira = await get("");
  expect(inteira.body.runs.length).toBe(N + 10);
  expect(inteira.body.total.calls).toBe(N * 3);
});
