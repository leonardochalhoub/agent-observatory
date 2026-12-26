// Servidor compilado (`npm run build` antes): a rota do comentário recusa e grava de verdade, com a origem e o corpo de verdade. Texto inventado ("Loja Aurora").
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { config, tmp } from "../unit/helpers";
import { startServer } from "./server";

let srv: Awaited<ReturnType<typeof startServer>>;
let agile = "";
const arquivo = () => join(agile, "painel.jsonl");

beforeAll(async () => {
  agile = tmp();
  srv = await startServer(config(tmp(), { orca_bin: null }), { env: { OBS_AGILE: agile } });
}, 120_000);
afterAll(async () => {
  await srv?.stop();
});

/** POST cru, com a origem dada (ou sem ela). */
function envia(corpo: string, cabecalhos: Record<string, string | null>): Promise<{ status: number; corpo: string }> {
  const h: Record<string, string> = { "content-type": "application/json", origin: `http://127.0.0.1:${srv.port}`, "content-length": String(Buffer.byteLength(corpo)) };
  for (const [k, v] of Object.entries(cabecalhos)) {
    if (v === null) delete h[k];
    else h[k] = v;
  }
  return new Promise((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port: srv.port, path: "/api/tarefas/77/comentarios", method: "POST", headers: h }, (res) => {
      let texto = "";
      res.setEncoding("utf8");
      res.on("data", (c) => (texto += c));
      res.on("end", () => resolve({ status: res.statusCode!, corpo: texto }));
    });
    req.on("error", reject);
    req.end(corpo);
  });
}

test("R-2 (A-2, real): origem de outro site recusa com 403 e não cria o arquivo; o pedido local com o mesmo corpo passa (200)", async () => {
  // o 403 sozinho já vale hoje (o middleware recusa a origem); o que ainda não existe é a rota: o pedido local precisa passar
  const corpo = JSON.stringify({ texto: "Loja Aurora: não deve entrar.", avisar: false });
  const r = await envia(corpo, { origin: "http://evil.example" });
  expect(r.status).toBe(403);
  expect(existsSync(arquivo()), "nada gravado").toBe(false);
  const local = await envia(corpo, {});
  expect(local.status, "o pedido local é aceito").toBe(200);
});

test("R-1 (A-1, real): pedido local grava uma linha e responde 200 com o motivo nao-pedido", async () => {
  // arquivo novo para esta conta: o teste anterior já gravou um pedido local
  rmSync(arquivo(), { force: true });
  const r = await envia(JSON.stringify({ texto: "Loja Aurora: comentário real do servidor.", avisar: false }), {});
  expect(r.status).toBe(200);
  expect(JSON.parse(r.corpo)).toEqual({ versao: 1, avisado: false, motivo: "nao-pedido" });
  const linhas = readFileSync(arquivo(), "utf8").trimEnd().split("\n");
  expect(linhas).toHaveLength(1);
  expect(JSON.parse(linhas[0]!)).toMatchObject({ tipo: "comentario", tarefa: 77, quem: "dono", texto: "Loja Aurora: comentário real do servidor." });
});

test("R-2 (A-2, real): corpo acima de 16 KiB recusa com 413 e o arquivo fica igual", async () => {
  // a linha de partida é escrita aqui, para o teste não depender do anterior
  writeFileSync(arquivo(), '{"v":1,"id":"x","em":"2026-12-24T01:27:00.000Z","quem":"dono","tipo":"ordem","moveu":101,"lista":[101]}\n');
  const antes = readFileSync(arquivo(), "utf8");
  const r = await envia(JSON.stringify({ texto: "a".repeat(16_500), avisar: false }), {});
  expect(r.status).toBe(413);
  expect(readFileSync(arquivo(), "utf8")).toBe(antes);
});
