// F5f runs-por-id: /api/runs?id=N&limit=1 busca a execução pelo id em vez de calcular a base de todas.
// 2.000 execuções sintéticas (nenhum dado real) com pedido (mensagem do usuário), workers, juiz com julgamento, contexto acima de 200k e execução viva.
// Mensagem esperada na base: RR-4 "linhas lidas do banco por ?id=1: expected 4xxxx to be less than 500" (o tempo, RR-2, passa na base nesta máquina: a base real, com 3.188 execuções e 178 mil eventos, leva 350 ms);
// F9a: os casos do worker e do juiz saíram dos hashes (agora abrem, com `parte`; o RI-5 de runs-por-id.spec.ts e o AT-1 de abrir-trace.spec.ts os cobrem).
// RR-1 (hashes das respostas) e RR-3 já passam na base: são a guarda de que a resposta não muda.
import { createHash } from "node:crypto";
import { join } from "node:path";
import { beforeAll, expect, test, vi } from "vitest";
import { openDb } from "../../src/server/db";
import { config, tmp } from "./helpers";

// o vigia do runtime apagaria as arestas sintéticas: a rota roda com o banco aberto direto
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  let db: any;
  // conta as linhas que cada consulta devolve: o custo de ?id=N é o quanto do banco ele lê
  const conta = (raw: any) => ({
    prepare: (sql: string) => {
      const st = raw.prepare(sql);
      return {
        all: (...a: any[]) => {
          const r = st.all(...a);
          (globalThis as any).__lidas += r.length;
          return r;
        },
        get: (...a: any[]) => {
          (globalThis as any).__lidas += 1;
          return st.get(...a);
        },
        run: (...a: any[]) => st.run(...a),
        iterate: function* (...a: any[]) {
          for (const r of st.iterate(...a)) {
            (globalThis as any).__lidas += 1;
            yield r;
          }
        },
      };
    },
    exec: (sql: string) => raw.exec(sql),
  });
  return {
    ...real,
    reply: (make: any) => {
      db ??= abre(process.env.OBS_DB!);
      return Response.json(make({ ...db, raw: conta(db.raw) }));
    },
  };
});

const N = 2000;
const TEXTO = "texto de enchimento sem dado real para dar peso ao nome e ao pedido da execução ".repeat(4);
let GET: (r: Request) => Promise<Response> | Response;

beforeAll(async () => {
  const dir = tmp();
  process.env.OBS_CONFIG = config(dir);
  process.env.OBS_DB = join(dir, "obs.db");
  process.env.OBS_NOW = "2026-12-17T18:00:00.000Z";
  const db = openDb(process.env.OBS_DB);
  const run = db.raw.prepare(
    "INSERT INTO run (id, external_id, source, kind, title, project, cwd, branch, billing, started_at, ended_at, outcome, inferred, role, mtime) VALUES (?, ?, 'claude-code', ?, ?, ?, ?, 'main', 'unknown', ?, ?, ?, 0, ?, ?)",
  );
  const use = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', ?, ?, 100, 0, 0, 0, 'x.jsonl', ?, '2026-12-01T00:00:00Z', '{}')",
  );
  const msg = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'message', 'user', ?, 'x.jsonl', ?, '2026-12-01T00:00:00Z', ?)");
  const edge = db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'e', 0, 'o')");
  const juiz = db.raw.prepare("INSERT INTO judgment (run_id, verdict, passes, judge_type, judge_temperature) VALUES (?, 'CONFIRMED', 1, 'code-reviewer', 0.2)");
  db.raw.exec("BEGIN");
  for (let i = 0; i < N; i++) {
    const ts = new Date(Date.UTC(2026, 10, 1) + i * 3_600_000).toISOString();
    // a 1999 está viva (sem desfecho, mtime recente); as demais terminaram
    const viva = i === N - 1;
    run.run(i + 1, `s${i}`, "main", i % 10 === 0 ? null : `Tarefa ${i} ${TEXTO}`, `proj-${i % 20}`, `/home/fake/proj-${i % 20}`, ts, viva ? null : ts, viva ? null : "done", null, viva ? Date.parse("2026-12-17T17:59:30.000Z") : null);
    for (let k = 0; k < 20; k++) use.run(`m${i}-${k}`, i + 1, ts, k % 3 ? "claude-opus-5-5" : "claude-sonnet-5-5", i === 1899 && k === 0 ? 250_000 : 1000 + k, i * 100 + k);
    for (let k = 0; k < 3; k++) msg.run(i + 1, new Date(Date.parse(ts) + k * 1000).toISOString(), `Pedido número ${i}.${k} da fixture ${TEXTO}`, i * 3 + k, `u${i}-${k}`);
  }
  // 2 workers e 1 juiz (com julgamento) nas 5 execuções mais antigas; um worker tem um neto
  let id = N;
  for (let i = 0; i < 5; i++)
    for (let w = 0; w < 2; w++) {
      id++;
      run.run(id, `w${i}-${w}`, "subagent", `Worker ${i}-${w}`, `proj-${i % 20}`, `/home/fake/proj-${i % 20}`, "2026-11-01T00:00:00Z", "2026-11-01T00:00:00Z", "done", null, null);
      use.run(`w${id}`, id, "2026-11-01T00:00:00Z", "claude-sonnet-5-5", 400, 8_000_000 + id);
      edge.run(i + 1, id);
    }
  run.run(id + 1, "juiz0", "subagent", "Juiz 0", "proj-0", "/home/fake/proj-0", "2026-11-01T00:00:00Z", "2026-11-01T00:00:00Z", "done", "judge", null);
  edge.run(1, id + 1);
  juiz.run(id + 1);
  run.run(id + 2, "neto", "subagent", "Neto", "proj-0", "/home/fake/proj-0", "2026-11-01T00:00:00Z", "2026-11-01T00:00:00Z", "done", null, null);
  edge.run(N + 1, id + 2);
  db.raw.exec("COMMIT");
  db.raw.close();
  ({ GET } = await import("../../src/app/api/runs/route"));
});

const get = async (qs: string) => {
  (globalThis as any).__lidas = 0;
  const t = performance.now();
  const r = await GET(new Request(`http://127.0.0.1/api/runs${qs}`));
  const text = await r.text();
  return { status: r.status, text, body: JSON.parse(text), ms: performance.now() - t, lidas: (globalThis as any).__lidas as number };
};
// a folha supervisor-na-hora acrescenta `abertura` a cada execução; nenhuma daqui nasceu de despacho, então é sempre null. O resto segue igual ao de antes
const semAbertura = (s: string) => s.replaceAll(',"abertura":null', "");
const hash = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 12);

const CASOS: [string, string][] = [
  ["raiz com workers e juiz", "?id=1&limit=1"],
  ["raiz com worker e neto", "?id=2&limit=1"],
  ["execução sem título", "?id=11&limit=1"],
  ["execução comum", "?id=500&limit=1"],
  ["contexto acima de 200k", "?id=1900&limit=1"],
  ["execução viva", "?id=2000&limit=1"],
  ["id inexistente", "?id=999999&limit=1"],
  ["id malformado", "?id=12a&limit=1"],
  ["id com projeto certo", "?id=500&limit=1&project=proj-19"],
  ["id com projeto errado", "?id=500&limit=1&project=proj-3"],
  ["id com busca que casa", "?id=500&limit=1&q=tarefa%20499"],
  ["id com busca que não casa", "?id=500&limit=1&q=nada"],
  ["id com só workers: tem", "?id=1&limit=1&workers=1"],
  ["id com só workers: não tem", "?id=500&limit=1&workers=1"],
];

test("RR-1: a resposta de ?id=N é igual à de antes, campo a campo (hash de cada caso, medido na base)", async () => {
  const feitos: Record<string, string> = {};
  for (const [nome, qs] of CASOS) feitos[nome] = hash(semAbertura((await get(qs)).text));
  expect(feitos).toEqual(GOLDEN);
});

test("RR-2: ?id=N&limit=1 responde em menos de 100 ms (mediana de 5)", async () => {
  await get("?id=500&limit=1"); // abre o banco e aquece
  const ms: number[] = [];
  for (let i = 0; i < 5; i++) ms.push((await get("?id=500&limit=1")).ms);
  ms.sort((a, b) => a - b);
  expect(ms[2], `mediana de 5 (ms): ${ms.map(Math.round)}`).toBeLessThan(100);
});

test("RR-4: ?id=N&limit=1 lê só a execução, o alcance dela e o que precisa para os totais, não o banco todo", async () => {
  const { lidas, body } = await get("?id=1&limit=1");
  expect(body.runs[0].runIds.length, "a execução 1 alcança 2 workers, o juiz e o neto").toBe(5);
  expect(lidas, "linhas lidas do banco por ?id=1").toBeLessThan(500);
  expect((await get("?id=500&limit=1")).lidas, "linhas lidas do banco por ?id=500").toBeLessThan(500);
});

test("RR-3: a página sem id e a lista sem limit seguem como antes", async () => {
  const pagina = await get("?limit=50");
  expect(pagina.body.runs).toHaveLength(50);
  expect(pagina.body.all).toBe(N);
  // F12c: a página ganhou `grupos` (sem soltos nas fixtures: vazio); o resto segue igual ao de antes
  expect(pagina.body.grupos).toEqual([]);
  // factory-nas-contas: a página ganhou `porFactory` (números por factory)
  // F11 2c: a página ganhou `antigos` (também vazio nas fixtures)
  expect(pagina.body.antigos).toEqual([]);
  expect(hash(semAbertura(pagina.text).replace(',"grupos":[]', "").replace(',"antigos":[]', "").replace(/,"porFactory":\{[^}]*\}/, ""))).toBe(GOLDEN_PAGINA);
  const lista = await get("");
  expect(lista.body.runs.length).toBe(N + 12);
});

const GOLDEN: Record<string, string> = {
  "raiz com workers e juiz": "cc969f8cf603",
  "raiz com worker e neto": "9c4f0d091de5",
  "execução sem título": "e7dae8cbf046",
  "execução comum": "c93de92bcc9d",
  "contexto acima de 200k": "a9705e7d1950",
  "execução viva": "a01fa9be00ac",
  "id inexistente": "89f292413a38",
  "id malformado": "89f292413a38",
  "id com projeto certo": "c9d6b8da232c",
  "id com projeto errado": "5da35b6ea26d",
  "id com busca que casa": "c93de92bcc9d",
  "id com busca que não casa": "89f292413a38",
  "id com só workers: tem": "cc969f8cf603",
  "id com só workers: não tem": "89f292413a38",
};
const GOLDEN_PAGINA = "ce6d87288438";
