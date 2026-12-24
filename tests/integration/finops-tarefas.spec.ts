// Folha tempo-e-custo-na-resposta: a rota. /api/finops traz o bloco `tarefas`; /api/finops/tarefas responde a lista ou 400.
// Precisa do servidor compilado (npm run build). As contas de cada número estão em tests/unit/finops-tarefas.spec.ts.
import { afterAll, beforeAll, expect, test } from "vitest";
import { fixtures } from "../unit/helpers";
import { startServer } from "./server";

let server: Awaited<ReturnType<typeof startServer>>;
beforeAll(async () => {
  server = await startServer(fixtures().configPath);
}, 120_000);
afterAll(() => server?.stop());

test("IT-1: /api/finops traz o bloco tarefas, com periodo, atual e porFactory", async () => {
  const r: any = await server.json("/api/finops?period=mes");
  expect(Object.keys(r.tarefas).sort()).toEqual(["atual", "periodo", "porFactory"]);
  expect(r.tarefas.porFactory.at(-1).factory).toBe("sem-factory");
});

test("IT-2: a lista responde 200 para uma medida conhecida e 400 para uma que não existe", async () => {
  const ok = await server.get("/api/finops/tarefas?period=mes&medida=tempo");
  expect(ok.status).toBe(200);
  expect(Array.isArray(JSON.parse(ok.body).linhas)).toBe(true);
  expect((await server.get("/api/finops/tarefas?period=mes&medida=nada")).status).toBe(400);
});

test("IT-3: factory que não existe responde 200 com lista vazia (zeros, não erro)", async () => {
  const r = await server.get("/api/finops/tarefas?period=mes&medida=tempo&factory=nao-existe");
  expect(r.status).toBe(200);
  expect(JSON.parse(r.body).linhas).toEqual([]);
});
