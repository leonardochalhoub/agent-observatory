// Execução na hora (tarefa 243): a página de uma execução não espera na fila das contas pesadas.
// O servidor é o de verdade (`npm run build` antes). Dados 100% fictícios.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { asstRow, config, tmp, userRow, writeLines } from "../unit/helpers";
import { get, sleep, startServer } from "./server";

const SESSOES = 300;
const dia = (n: number) => String(n).padStart(2, "0");
let server: Awaited<ReturnType<typeof startServer>>;

beforeAll(async () => {
  const dir = tmp();
  const cfg = config(dir);
  const claude = join(dir, "claude");
  mkdirSync(claude, { recursive: true });
  for (let i = 0; i < SESSOES; i++) {
    const s = `sint-${i}`;
    const linhas: any[] = [];
    for (let n = 0; n < 30; n++) {
      const ts = `2026-12-${dia(1 + (i % 10))}T10:${dia(n)}:00.000Z`;
      linhas.push(userRow(s, ts, `pedido ${n}`, n), asstRow(s, ts, `m${i}_${n}`, "claude-sonnet-5-5", 100 + n, 20 + n));
    }
    writeLines(join(claude, `p${i % 6}`, `${s}.jsonl`), linhas);
  }
  server = await startServer(cfg);
  const fim = Date.now() + 90_000;
  while (Date.now() < fim && (await server.json("/api/runs?limit=1")).all < SESSOES) await sleep(300);
  await sleep(1_500);
}, 120_000);
afterAll(() => server?.stop());

test("EH-1 com 24 contas pesadas na fila, ?id= responde antes de metade delas ficar pronta, sem passar pela fila", async () => {
  let prontas = 0;
  const contas = Array.from({ length: 24 }, (_, i) =>
    get(server.port, `/api/finops?period=intervalo&from=2026-11-${dia(1 + i)}&to=2026-12-12`).then((r) => {
      expect(r.status).toBe(200);
      prontas++;
    }),
  );
  await sleep(40);
  const r = await get(server.port, "/api/runs?id=1&limit=1");
  const jaProntas = prontas;
  await Promise.all(contas);
  expect(r.status).toBe(200);
  expect(JSON.parse(r.body).runs.map((x: any) => x.id)).toEqual([1]);
  expect(r.headers["x-dados-de"], "resposta por id não é a resposta guardada da fila").toBeUndefined();
  expect(jaProntas, "contas que terminaram antes da execução responder").toBeLessThan(12);
}, 90_000);

test("EH-2 a lista sem id continua indo pela fila", async () => {
  const r = await get(server.port, "/api/runs?limit=50");
  expect(r.status).toBe(200);
  expect(Date.parse(r.headers["x-dados-de"] ?? "")).toBeGreaterThan(0);
}, 60_000);

test("EH-3 id malformado e id que não existe respondem como hoje: 200 e nenhuma execução", async () => {
  for (const id of ["abc", "999999"]) {
    const r = await get(server.port, `/api/runs?id=${id}&limit=1`);
    expect(r.status, id).toBe(200);
    expect(JSON.parse(r.body).runs, id).toEqual([]);
  }
}, 60_000);
