// Aba de épicos, folha agile-registro-rota: GET /api/agile no servidor de verdade (`npm run build` antes). Dados inventados.
// Este arquivo cobre o formato, o aviso sem registro e o parâmetro ignorado. A factory pelo épico nas quatro rotas (A-9)
// precisa de tarefas com SUPERVISOR da fixture do teste: está no contrato como caso do worker, com as contas dele ao lado.
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { config, tmp } from "../unit/helpers";
import { startServer } from "./server";

let server: Awaited<ReturnType<typeof startServer>>;

beforeAll(async () => {
  const dir = tmp();
  // a pasta do registro não existe: o servidor diz "sem-registro" e nenhuma tarefa tem épico
  server = await startServer(config(dir), { env: { OBS_AGILE: join(dir, "agile-inexistente"), FABRICA_DESEMPENHO_DIR: dir } });
}, 60_000);
afterAll(() => server?.stop());

test("G-1 GET /api/agile devolve o formato Agile, com as quatro listas e os avisos", async () => {
  const r = await server.json("/api/agile");
  expect(Object.keys(r).sort()).toEqual(["avisos", "autoria", "epicos", "factories", "faixas", "historias", "ordem"]);
  expect(r.autoria).toEqual({ acoes: {}, antigos: [] });
  expect(Array.isArray(r.factories) && Array.isArray(r.epicos) && Array.isArray(r.historias)).toBe(true);
});

test("G-2 sem registro: aviso sem-registro, nenhum épico, e a aba segue com o resto", async () => {
  const r = await server.json("/api/agile");
  expect(r.avisos).toEqual([{ tipo: "sem-registro" }]);
  expect(r.epicos).toEqual([]);
  // sem registro cada história fica sem épico (a regra velha vale para a factory: a aba das factories não muda aqui)
  for (const h of r.historias) expect(h.epico).toBeNull();
});

test("G-3 o parâmetro de consulta é ignorado: a mesma resposta com e sem ele", async () => {
  const sem = await server.get("/api/agile");
  const com = await server.get("/api/agile?qualquer=coisa&limit=1");
  expect(com.status).toBe(200);
  expect(JSON.parse(com.body)).toEqual(JSON.parse(sem.body));
});
