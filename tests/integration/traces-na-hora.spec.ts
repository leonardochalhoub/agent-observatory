// traces-na-hora no servidor de verdade (`npm run build` antes): a tabela é feita na linha à parte, num endereço que o site
// não publica. Dados 100% fictícios.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { asstRow, config, tmp, userRow, writeLines } from "../unit/helpers";
import { get, sleep, startServer } from "./server";

const SESSOES = 4;
let server: Awaited<ReturnType<typeof startServer>>;

beforeAll(async () => {
  const dir = tmp();
  const cfg = config(dir);
  const claude = join(dir, "claude");
  mkdirSync(claude, { recursive: true });
  for (let i = 1; i <= SESSOES; i++) {
    const s = `aurora-${i}`;
    const ts = `2026-12-0${i}T10:00:00.000Z`;
    writeLines(join(claude, "p", `${s}.jsonl`), [userRow(s, ts, "pedido da Loja Aurora"), asstRow(s, ts, `m${i}`, "claude-sonnet-5-5", 100 * i, 10)]);
  }
  server = await startServer(cfg);
  const fim = Date.now() + 60_000;
  while (Date.now() < fim && (await server.json("/api/runs?limit=1")).all < SESSOES) await sleep(300);
  await sleep(1_500);
}, 120_000);
afterAll(() => server?.stop());

describe("traces-na-hora no servidor", () => {
  test("TNH-5a o endereço interno da tabela não existe para o site", async () => {
    for (const url of ["/api/interno/traces", "/interno/traces"]) expect((await get(server.port, url)).status, url).toBe(404);
  }, 30_000);

  test("TNH-5b dois filtros diferentes saem da mesma tabela, feita na linha à parte", async () => {
    let horas: (string | undefined)[] = [];
    // até três tentativas: uma conta nova pode terminar bem entre os dois pedidos
    for (let i = 0; i < 3 && (horas[0] === undefined || horas[0] !== horas[1]); i++) {
      await get(server.port, "/api/traces");
      await sleep(500);
      const a = await get(server.port, "/api/traces?sort=tokens&dir=asc&limit=2");
      const b = await get(server.port, "/api/traces?sort=nome&offset=1");
      expect([a.status, b.status]).toEqual([200, 200]);
      expect([JSON.parse(a.body).rows.length, JSON.parse(b.body).rows.length, JSON.parse(a.body).total]).toEqual([2, SESSOES - 1, SESSOES]);
      horas = [a.headers["x-dados-de"], b.headers["x-dados-de"]];
    }
    expect(horas[0]).toBeTruthy();
    expect(horas[1], "a hora dos números é a da tabela").toBe(horas[0]);
  }, 60_000);
});
