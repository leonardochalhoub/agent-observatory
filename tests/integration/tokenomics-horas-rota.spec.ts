// Folha tokenomics-horas, B-1, B-2, B-3: GET /api/tokenomics no servidor de verdade (`npm run build` antes).
// Dados 100% inventados (Loja Aurora). Relógio fixo por OBS_NOW: 24/12/2026 18:00 em São Paulo = 21:00Z.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { config, tmp, userRow, writeLines } from "../unit/helpers";
import { startServer } from "./server";

const SESSAO = "sessao-aurora-horas";
const ferramenta = (ts: string, id: string, nome: string): any => ({
  type: "assistant", uuid: `${SESSAO}-${id}`, sessionId: SESSAO, cwd: "/home/fake/p", gitBranch: "main", timestamp: ts,
  message: { id: `m-${id}`, type: "message", role: "assistant", model: "claude-sonnet-fake", content: [{ type: "tool_use", id, name: nome, input: {} }],
    usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } },
});
const resultado = (ts: string, id: string): any => ({
  type: "user", uuid: `${SESSAO}-r-${id}`, sessionId: SESSAO, cwd: "/home/fake/p", gitBranch: "main", timestamp: ts,
  message: { role: "user", content: [{ type: "tool_result", tool_use_id: id, content: "ok" }] },
});

let server: Awaited<ReturnType<typeof startServer>>;

beforeAll(async () => {
  const dir = tmp();
  const cfg = config(dir);
  const pasta = join(dir, "claude", "-loja-aurora");
  mkdirSync(pasta, { recursive: true });
  // 15/12 10:00 SP = 13:00Z. Comando Bash de 10:00 a 10:25 (25 min, janela de comando); pergunta de 11:00 a 14:00 (AskUserQuestion, 3 h).
  writeLines(join(pasta, "sessao-aurora-horas.jsonl"), [
    userRow(SESSAO, "2026-12-15T13:00:00.000Z", "Pedido da Loja Aurora", 0),
    ferramenta("2026-12-15T13:00:00.000Z", "t-bash", "Bash"),
    resultado("2026-12-15T13:25:00.000Z", "t-bash"),
    ferramenta("2026-12-15T14:00:00.000Z", "t-pergunta", "AskUserQuestion"),
    resultado("2026-12-15T17:00:00.000Z", "t-pergunta"),
  ]);
  server = await startServer(config(dir), { env: { OBS_NOW: "2026-12-24T21:00:00.000Z", FABRICA_DESEMPENHO_DIR: join(dir, "sem-estimativas") } });
}, 120_000);

afterAll(async () => {
  await server?.stop();
});

const soma = (corpo: any) => Object.values(corpo.horasDoDia).flatMap((d: any) => Object.values(d)).flat().reduce((s: number, x: any) => s + x, 0);

describe("GET /api/tokenomics: horas hora a hora e horas que passaram (B-1 a B-3, R-10)", () => {
  test("TK-I1 o comando de 25 min conta 25 min; a pergunta de 3 h conta zero", async () => {
    const corpo = JSON.parse((await server.get("/api/tokenomics")).body);
    // Bash 10:00 a 10:25 = 25 min; AskUserQuestion 11:00 a 14:00 = 0 min. Total 25.
    expect(soma(corpo)).toBe(25); // 25 min
  });

  test("TK-I2 horasDoDia: minutos por hora de São Paulo, 24 posições, dia sem trabalho não sai", async () => {
    const corpo = JSON.parse((await server.get("/api/tokenomics")).body);
    const dias = Object.values(corpo.horasDoDia).flatMap((d: any) => Object.entries(d));
    expect(dias.length).toBeGreaterThan(0);
    for (const [dia, horas] of dias) {
      expect(dia).toBe("2026-12-15"); // o único dia com trabalho
      expect((horas as number[]).length).toBe(24);
      expect((horas as number[])[10]).toBe(25); // 10:00 a 10:25 = 25 min na hora 10
    }
  });

  test("TK-I3 janela.horasPassadas: de 12/12 até 24/12 às 18h = 306 h", async () => {
    // 12/12 00:00 SP até 24/12 18:00 SP: 12 dias (288 h) + 18 h
    const corpo = JSON.parse((await server.get("/api/tokenomics")).body);
    expect(corpo.janela.horasPassadas).toBe(306); // 306 h
  });
});
