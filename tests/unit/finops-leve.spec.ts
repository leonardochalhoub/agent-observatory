// F5f finops-leve: a primeira carga do FinOps leva só o que a tela mostra (30 agentes e 30 linhas do cost-state) e o cálculo
// não repete uma consulta por execução. Fixture sintética (tests/unit/finops-leve-fixture.ts), nenhum dado real.
// Mensagens esperadas na base: FLE-1 "bytes da primeira carga: expected 1.0xxxxxx to be less than or equal to 300000";
// FLE-2 "mediana de 5 (ms): expected 1xxx to be less than 1000"; FLE-3 "expected 2100 to be 30" (byAgent);
// FLE-4 "expected undefined to be 2100" (byAgentTotal); FLE-6 "expected 200 to be 400"; FLE-5 (hashes) já passa na base: é a guarda dos números.
import { createHash } from "node:crypto";
import { beforeAll, expect, test, vi } from "vitest";
import { openDb } from "../../src/server/db";
import { finops } from "../../src/server/metrics";
import { COM_COST_STATE, FILHOS, monta, N, PERIODO } from "./finops-leve-fixture";

// o vigia do runtime apagaria dados sintéticos: a rota roda com o banco aberto direto
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  let db: any;
  return { ...real, reply: (make: any) => Response.json(make((db ??= abre(process.env.OBS_DB!)))) };
});

const AGO = "2026-12-17T18:00:00.000Z";
let GET: (r: Request) => Promise<Response> | Response;

beforeAll(async () => {
  monta();
  process.env.OBS_NOW = AGO;
  ({ GET } = await import("../../src/app/api/finops/route"));
});

const get = async (qs = "") => {
  const r = await GET(new Request(`http://127.0.0.1/api/finops?${PERIODO}${qs}`));
  const text = await r.text();
  return { status: r.status, body: JSON.parse(text), bytes: Buffer.byteLength(text) };
};
const completo = () => {
  const q = new URLSearchParams(PERIODO);
  // pelo JSON, como a rota entrega (as datas viram texto)
  return JSON.parse(JSON.stringify(finops(openDb(process.env.OBS_DB!), { period: "intervalo", from: q.get("from")!, to: q.get("to")!, now: new Date(AGO) })));
};
const hash = (v: unknown) => createHash("sha1").update(JSON.stringify(v)).digest("hex").slice(0, 12);

test("FLE-1: a primeira carga com 2.000 execuções transfere até 300 KB de JSON (sem gzip)", async () => {
  const { status, bytes } = await get();
  expect(status).toBe(200);
  expect(bytes, "bytes da primeira carga").toBeLessThanOrEqual(300_000);
});

test("FLE-2: /api/finops responde em menos de 1 s (mediana de 5)", async () => {
  await get(); // abre o banco e aquece
  const ms: number[] = [];
  for (let i = 0; i < 5; i++) {
    const t = performance.now();
    await get();
    ms.push(performance.now() - t);
  }
  ms.sort((a, b) => a - b);
  expect(ms[2], `mediana de 5 (ms): ${ms.map(Math.round)}`).toBeLessThan(1000);
});

test("FLE-3: a primeira carga traz 30 agentes e 30 linhas do cost-state, com o total de cada um", async () => {
  const { body } = await get();
  expect(body.byAgent).toHaveLength(30);
  expect(body.byAgentTotal).toBe(N + FILHOS);
  expect(body.quality.costState.rows).toHaveLength(30);
  expect(body.quality.costState.rowsTotal).toBe(COM_COST_STATE);
  expect(body.quality.costStateDiffs).toBe(COM_COST_STATE);
});

test("FLE-4: as 30 primeiras mais o `more` são iguais, campo a campo, ao cálculo inteiro", async () => {
  const todo = completo();
  const { body } = await get();
  const agentes = await get("&more=agent");
  const linhas = await get("&more=costState");
  expect(agentes.status).toBe(200);
  expect([...body.byAgent, ...agentes.body.rows]).toEqual(todo.byAgent);
  expect([...body.quality.costState.rows, ...linhas.body.rows]).toEqual(todo.quality.costState.rows);
  // o que não é tabela longa não muda
  const { byAgent, byAgentTotal, quality, foto, tarefas: _t, ...resto } = body; // `tarefas` vem da rota, não de finops()
  const { byAgent: _a, quality: q2, operacoes: _o, ...restoTodo } = todo;
  expect(resto).toEqual(restoTodo);
  const { costState: c1, ...q1 } = quality;
  const { costState: c2, ...q2b } = q2;
  expect(q1).toEqual(q2b);
  const { rows: _r1, rowsTotal, ...somas1 } = c1;
  const { rows: _r2, ...somas2 } = c2;
  expect(somas1).toEqual(somas2);
  expect(rowsTotal).toBe(c2.rows.length);
});

test("FLE-5: os números do cálculo inteiro não mudam (hash de cada bloco, medido na base)", () => {
  // as operações têm teste próprio (finops-operacoes.spec.ts); aqui ficam os números que já existiam
  const { operacoes: _o, byFactory: _f, fontes: _s, ...r } = completo();
  // campos novos entram na lista de chaves; os antigos seguem com o mesmo hash abaixo
  expect(Object.keys(completo()).sort()).toEqual(["range", "projects", "total", "buckets", "byModel", "byAgent", "byProject", "byBilling", "byFactory", "fontes", "quality", "dataSince", "operacoes"].sort());
  // a ordem de byAgent é do FLE-7; aqui vale o conteúdo, na ordem em que o hash foi medido
  r.byAgent.sort((a: any, b: any) => a.key.localeCompare(b.key));
  const h = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, hash(v)]));
  expect(h).toEqual({
    range: "a12bc96d5b80", projects: "84631a472586", total: "c3f010a1a8e1", buckets: "2a62034ee321", byModel: "8367ea77b6f2",
    byAgent: "e034a56539d5", byProject: "2d96568e06f2", byBilling: "b115191b5f25", quality: "38b503182d3a", dataSince: "214cd6c7bdb0",
  });
});

test("FLE-6: `more` desconhecido é pedido inválido", async () => {
  expect((await get("&more=tudo")).status).toBe(400);
});

test("FLE-7: os agentes vêm do maior custo para o menor, sem custo no fim e empate pela chave: as 30 primeiras são as mais caras", async () => {
  const { body } = await get();
  const todo = completo().byAgent;
  const ordem = [...todo].sort((a: any, b: any) => (b.metric.nanoUsd ?? -1) - (a.metric.nanoUsd ?? -1) || a.key.localeCompare(b.key)).map((a: any) => a.key);
  expect(todo.map((a: any) => a.key)).toEqual(ordem);
  expect(body.byAgent.map((a: any) => a.key)).toEqual(ordem.slice(0, 30));
});

test("FLE-8: a lista de operações não vai na primeira carga; com a `foto` dela, vem inteira e sem ler o banco de novo", async () => {
  const { body } = await get();
  expect(body.foto, "foto da carga").toMatch(/^[0-9a-f-]{36}$/);
  expect(body.operacoes, "a lista não vai na carga").toBeUndefined();
  const ops = await get(`&more=operacoes&foto=${body.foto}`);
  expect(ops.status).toBe(200);
  expect(ops.body.rows).toHaveLength(N + FILHOS);
  expect(ops.body.rows).toEqual(completo().operacoes);
  // uma execução nova depois da carga: a foto continua a que está na tela, e sem foto a conta é refeita
  const db = openDb(process.env.OBS_DB!);
  db.raw.exec("INSERT INTO run (id, external_id, source, kind, title, project, cwd, branch, billing, started_at, ended_at, outcome, inferred) VALUES (9999, 'nova', 'claude-code', 'main', 'Nova', 'proj-0', '/home/fake/proj-0', 'main', 'unknown', '2026-12-10T00:00:00.000Z', '2026-12-10T00:00:00.000Z', 'done', 0)");
  db.raw.exec("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('claude-code', 'nova-0', 9999, '2026-12-10T00:00:00.000Z', 'anthropic', 'claude-sonnet-5-5', 1, 1, 0, 0, 0, 'x.jsonl', 1, '2026-12-10T00:00:00Z', '{}')");
  try {
    expect((await get(`&more=operacoes&foto=${body.foto}`)).body.rows, "mesma foto").toHaveLength(N + FILHOS);
    expect((await get("&more=operacoes")).body.rows, "sem foto").toHaveLength(N + FILHOS + 1);
    expect((await get("&more=operacoes&foto=nao-existe")).body.rows, "foto que não existe").toHaveLength(N + FILHOS + 1);
  } finally {
    db.raw.exec("DELETE FROM usage WHERE run_id = 9999; DELETE FROM run WHERE id = 9999");
    db.close();
  }
});

test("FLE-9: só as últimas cargas ficam na memória, e a que saiu ainda responde", async () => {
  const primeira = (await get()).body.foto;
  const outras = new Set([primeira]);
  for (let i = 0; i < 8; i++) outras.add((await get()).body.foto);
  expect(outras.size, "uma foto por carga").toBe(9);
  const guardadas = (globalThis as any).fotosDoFinops as Map<string, unknown>;
  expect(guardadas.size, "fotos na memória").toBeLessThanOrEqual(8);
  expect(guardadas.has(primeira)).toBe(false);
  expect((await get(`&more=operacoes&foto=${primeira}`)).body.rows).toHaveLength(N + FILHOS);
});
