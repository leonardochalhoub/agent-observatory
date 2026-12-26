// Folha agenda-na-hora (R-10): a Agenda sai da resposta pronta da árvore, no servidor de verdade (`npm run build` antes).
// Testes do supervisor, commitados antes do bind. Dados inventados ("Loja Aurora"); a pasta do registro é temporária.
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
  writeFileSync(join(agile, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: "loja-aurora", sigla: "LAU" }) + "\n");
  const factories = join(dir, "factories.yaml");
  writeFileSync(factories, "- id: loja-aurora\n  nome: Loja Aurora\n  resumo: Vitrines inventadas\n  repos:\n    - repo-aurora\n");
  server = await startServer(config(dir), { env: { OBS_AGILE: agile, OBS_FACTORIES: factories, FABRICA_DESEMPENHO_DIR: dir } });
}, 120_000);
afterAll(() => server?.stop());

// AN-1 (B-1, R-10): depois de a árvore estar pronta, a Agenda sai da resposta guardada: 200 e a hora da conta no cabeçalho, como as outras abas.
test("AN-1 B-1 GET /api/agile/rituais sai da resposta pronta da árvore, com x-dados-de", async () => {
  await server.json("/api/agile"); // a conta da árvore fica guardada
  const r = await server.get("/api/agile/rituais?factory=loja-aurora");
  expect(r.status).toBe(200);
  expect(r.headers["x-dados-de"]).toBeDefined();
  expect(JSON.parse(r.body)).toEqual(expect.any(Object));
});

// AN-2 (entrada): factory que o registro não tem segue 404 no servidor de verdade.
test("AN-2 entrada: factory desconhecida responde 404 no servidor", async () => {
  const r = await server.get("/api/agile/rituais?factory=nao-existe");
  expect(r.status).toBe(404);
});
