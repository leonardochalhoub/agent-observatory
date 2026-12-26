// Aba Agile, folha 1 (item B da SPEC_F86): GET /api/agile/trabalho no servidor de verdade (`npm run build` antes). Dados inventados.
// Com o registro da Factory inventado (um épico, sem história), a rota diz a entrada do épico e listas vazias de passagens e custos.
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
  // uma linha de épico, no formato que o registro da Factory aceita
  writeFileSync(join(agile, "factory.jsonl"), JSON.stringify({ tipo: "epico", chave: "EP-1", factory: "loja-aurora", nome: "Pão quente", objetivo: "Objetivo inventado", pronto_quando: "Pão pronto na hora certa", cor: "ocre" }) + "\n");
  server = await startServer(config(dir), { env: { OBS_AGILE: agile, FABRICA_DESEMPENHO_DIR: dir } });
}, 60_000);
afterAll(() => server?.stop());

test("AT-1 GET /api/agile/trabalho devolve passagens, custos e épicos, com a entrada do épico do registro", async () => {
  const r = await server.json("/api/agile/trabalho");
  expect(Object.keys(r).sort()).toEqual(["custos", "epicos", "parciais", "passagens", "tempos"]);
  // sem tarefa no banco de teste: nenhuma passagem nem custo; o épico do registro tem a sua entrada, com custo nulo (nunca zero)
  expect(r.passagens).toEqual({});
  expect(r.custos).toEqual({});
  expect(r.parciais).toEqual([]);
  expect(r.tempos).toEqual({});
  expect(r.epicos["EP-1"]).toEqual({ nanoUsd: null, semPreco: 0, agentes: 0, prontoQuando: "Pão pronto na hora certa" });
});

test("AT-2 a rota ignora a consulta: a mesma resposta com e sem ela", async () => {
  const sem = await server.get("/api/agile/trabalho");
  const com = await server.get("/api/agile/trabalho?qualquer=coisa");
  expect(com.status).toBe(200);
  expect(JSON.parse(com.body)).toEqual(JSON.parse(sem.body));
});
