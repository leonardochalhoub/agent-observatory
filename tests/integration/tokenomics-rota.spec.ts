// Folha tokenomics-conta, B-1, B-8 e B-10: GET /api/tokenomics no servidor de verdade (`npm run build` antes).
// Dados 100% inventados (Loja Aurora). O marcador abaixo é um texto de conversa fictício: nunca pode sair na resposta.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { config, tmp, userRow, writeLines } from "../unit/helpers";
import { startServer } from "./server";

const MARCADOR = "MARCADOR-AURORA-NAO-PUBLICO";
// `times` saiu da config (folha equipe-na-tela): a resposta não traz mais essa chave, e `equipe` não vai ao servidor.
const CHAVES = ["janela", "factories", "dias", "tarefas", "dono", "cambio", "fontes"];

let server: Awaited<ReturnType<typeof startServer>>;
let dirEstimativas: string;

beforeAll(async () => {
  const dir = tmp();
  const cfg = config(dir);
  const pasta = join(dir, "claude", "-loja-aurora");
  mkdirSync(pasta, { recursive: true });
  writeLines(join(pasta, "sessao-aurora.jsonl"), [userRow("sessao-aurora", "2026-12-15T13:00:00.000Z", `${MARCADOR} pedido da Loja Aurora`)]);
  // sem o registro de estimativas: a resposta diz que falta, sem erro
  dirEstimativas = join(dir, "sem-estimativas");
  // relógio fixo depois do pedido da Loja Aurora: a rota passou a usar o relógio do painel (`OBS_NOW`)
  server = await startServer(cfg, { env: { FABRICA_DESEMPENHO_DIR: dirEstimativas, OBS_NOW: "2026-12-24T21:00:00.000Z" } });
}, 120_000);

afterAll(async () => {
  await server?.stop();
});

describe("GET /api/tokenomics (R-1, R-5, R-20, A-9)", () => {
  test("TK-R1 responde 200 no formato de contas.json, com a hora dos dados e sem o campo terceira", async () => {
    const r = await server.get("/api/tokenomics");
    expect(r.status).toBe(200);
    expect(r.headers["content-type"]).toContain("application/json");
    expect(Number.isNaN(Date.parse(r.headers["x-dados-de"]))).toBe(false);
    const corpo = JSON.parse(r.body);
    for (const chave of CHAVES) expect(corpo).toHaveProperty(chave);
    expect(corpo).not.toHaveProperty("terceira");
    expect(corpo).not.toHaveProperty("times");
    expect(corpo.janela.de).toBe("2026-12-12");
  });

  test("TK-R2 texto de conversa nunca sai na resposta; dono conta a fala", async () => {
    const r = await server.get("/api/tokenomics");
    expect(r.body).not.toContain(MARCADOR);
    const corpo = JSON.parse(r.body);
    expect(typeof corpo.dono.mensagens).toBe("number");
    expect(corpo.dono.mensagens).toBeGreaterThanOrEqual(1);
  });

  test("TK-R3 sem o registro de estimativas: janela.estimativas diz ausente, e as tarefas ficam sem pessoa", async () => {
    const corpo = JSON.parse((await server.get("/api/tokenomics")).body);
    expect(corpo.janela.estimativas).toBe("ausente");
    for (const t of corpo.tarefas) expect(t.pessoa ?? null).toBeNull();
  });

  test("TK-R4 a segunda chamada sai da resposta pronta em até 1 segundo", async () => {
    await server.get("/api/tokenomics");
    const inicio = Date.now();
    const r = await server.get("/api/tokenomics");
    expect(r.status).toBe(200);
    expect(Date.now() - inicio).toBeLessThanOrEqual(1_000);
  });
});
