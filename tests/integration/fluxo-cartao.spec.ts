// a resposta do fluxo no servidor compilado traz a lista de cartões e não traz a etapa supervisor (A-1, A-12). Dados inventados; pasta temporária. npm run build antes.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { config, tmp } from "../unit/helpers";
import { startServer } from "./server";

let server: Awaited<ReturnType<typeof startServer>>;

beforeAll(async () => {
  const dir = tmp();
  const agile = join(dir, "agile");
  mkdirSync(agile, { recursive: true });
  const factories = join(dir, "factories.yaml");
  writeFileSync(factories, "- id: loja-aurora\n  nome: Loja Aurora\n  resumo: Vitrines inventadas\n  repos:\n    - repo-aurora\n");
  server = await startServer(config(dir), { env: { OBS_AGILE: agile, OBS_FACTORIES: factories, FABRICA_DESEMPENHO_DIR: dir } });
}, 120_000);
afterAll(() => server?.stop());

test("B-4 a resposta do fluxo traz cartoes como lista (vazia sem tarefa viva)", async () => {
  const r = await server.json("/api/factories/fluxo?periodo=semana");
  expect(Array.isArray(r.cartoes)).toBe(true);
});

test("B-3 a resposta do fluxo não traz a chave supervisor em etapas", async () => {
  const r = await server.json("/api/factories/fluxo?periodo=semana");
  expect(r.etapas).not.toHaveProperty("supervisor");
});
