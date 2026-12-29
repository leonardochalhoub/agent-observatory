// T-20261222-centavo-primeiro-nivel: `gastos` da resposta de montaContas (CS-1 a CS-3), num banco temporário com dados inventados.
// Nomes inventados: "padaria-aurora", "horta-vizinha", bot "atendimento-vale". Nenhum dado real.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { finops } from "../../src/server/metrics";
import { montaContas } from "../../src/server/tokenomics";

const dir = mkdtempSync(join(tmpdir(), "centavo-servidor-"));
const AGORA = new Date("2026-12-24T21:00:00Z"); // 24/12 às 18h em São Paulo
const anteriores: Record<string, string | undefined> = {};

let db: Db;
let resposta: ReturnType<typeof montaContas>;

beforeAll(() => {
  // a declaração de factories e as estimativas vêm de arquivos desta pasta, nunca do usuário
  writeFileSync(
    join(dir, "factories.yaml"),
    [
      "- id: padaria",
      "  nome: Padaria Aurora",
      "  resumo: Factory de teste.",
      "  repos: [padaria-aurora]",
      "- id: horta",
      "  nome: Horta Vizinha",
      "  resumo: Factory de teste.",
      "  repos: [horta-vizinha]",
      "",
    ].join("\n"),
  );
  for (const k of ["OBS_FACTORIES", "FABRICA_DESEMPENHO_DIR"]) anteriores[k] = process.env[k];
  process.env.OBS_FACTORIES = join(dir, "factories.yaml");
  process.env.FABRICA_DESEMPENHO_DIR = dir;

  db = openDb(join(dir, "obs.db"));
  const run = db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, papel, especialista, project, cwd, started_at, ended_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)");
  const padaria = "/t/orca/workspaces/padaria-aurora";
  // 1: supervisor; 2: worker (delegado do 1); 3: sub-worker (delegado do 2); 4: bot; 5: juiz; 6: fabrica_role com uma chamada
  run.run(1, "r1", "claude-code", "main", null, "supervisor", "agentspec:architect:genai-architect", "padaria-aurora", padaria, "2026-12-24T11:00:00Z", "2026-12-24T14:00:00Z");
  run.run(2, "r2", "claude-code", "subagent", null, null, "especialista-telas", "padaria-aurora", padaria, "2026-12-24T11:10:00Z", "2026-12-24T12:00:00Z");
  run.run(3, "r3", "claude-code", "subagent", null, null, "general-purpose", "padaria-aurora", padaria, "2026-12-24T11:20:00Z", "2026-12-24T11:30:00Z");
  run.run(4, "r4", "claude-code", "bot", null, null, null, "", "/t/.orca/bots/atendimento-vale", "2026-12-24T15:00:00Z", "2026-12-24T15:30:00Z");
  run.run(5, "r5", "claude-code", "subagent", "judge", null, "agentspec:python:code-reviewer", "horta-vizinha", "/t/orca/workspaces/horta-vizinha", "2026-12-24T16:00:00Z", "2026-12-24T16:10:00Z");
  run.run(6, "r6", "claude-code", "fabrica_role", null, null, null, "", "/t/fabrica", "2026-12-24T17:00:00Z", "2026-12-24T17:10:00Z");
  const edge = db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,?,?,?)");
  edge.run(1, 2, "spawn", "teste", 0, "teste");
  edge.run(2, 3, "spawn", "teste", 0, "teste");

  const uso = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, reasoning, speed, geo, effort, request_id, purpose, src_path, src_line, read_at, origins) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
  );
  let n = 0;
  const chamada = (runId: number, ts: string, model: string) =>
    uso.run("teste", `m${++n}`, runId, ts, "anthropic", model, 1_000_000, 100_000, 0, 0, 0, null, null, null, null, null, null, "teste.jsonl", n, "2026-12-24T21:00:00Z", "[]");
  chamada(1, "2026-12-24T12:00:00Z", "claude-sonnet-5-6");
  chamada(1, "2026-12-24T13:00:00Z", "claude-sonnet-5-6");
  chamada(2, "2026-12-24T11:30:00Z", "claude-sonnet-5-6");
  chamada(2, "2026-12-25T02:30:00Z", "claude-sonnet-5-6"); // 23h30 de 24/12 em São Paulo: dia 24
  chamada(3, "2026-12-24T11:25:00Z", "modelo-sem-preco"); // sem preço na tabela
  chamada(4, "2026-12-24T15:10:00Z", "claude-sonnet-5-6");
  chamada(5, "2026-12-24T16:05:00Z", "claude-haiku-5-5");
  chamada(6, "2026-12-24T17:05:00Z", "claude-sonnet-5-6");
  resposta = montaContas(db, AGORA);
});

afterAll(() => {
  db?.raw.close();
  for (const [k, v] of Object.entries(anteriores)) (v === undefined ? delete process.env[k] : (process.env[k] = v));
  rmSync(dir, { recursive: true, force: true });
});

describe("CS-1 (B-2): o total de `gastos` é o do FinOps no mesmo período", () => {
  test("total em nano, chamadas e sem preço iguais aos do FinOps (intervalo 12/12 a 24/12)", () => {
    // as chamadas: 8 no total; 1 sem preço (modelo fora da tabela). Execução fabrica_role entra também.
    const fin = finops(db, { period: "intervalo", from: "2026-12-12", to: "2026-12-24", now: AGORA });
    const g = resposta.gastos;
    const total = g.linhas.reduce((s, l) => s + l.nano, 0);
    const chamadas = g.linhas.reduce((s, l) => s + l.chamadas, 0);
    const semPreco = g.linhas.reduce((s, l) => s + l.semPreco, 0);
    expect(total).toBe(fin.total.nanoUsd);
    expect(chamadas).toBe(fin.total.calls);
    expect(chamadas).toBe(8);
    expect(semPreco).toBe(fin.total.missing);
    expect(semPreco).toBe(1);
  });
  test("o sub-worker sai como worker (D-C)", () => {
    const linhasDaSub = resposta.gastos.linhas.filter((l) => l.quem === "general-purpose");
    expect(linhasDaSub.length).toBe(1);
    expect(linhasDaSub[0]!.papel).toBe("worker");
  });
});

describe("CS-2 (B-3): papel, quem e dia", () => {
  test("bot sem factory: papel bot, factory null, quem é o nome que Execuções mostra", () => {
    const bot = resposta.gastos.linhas.find((l) => l.papel === "bot");
    expect(bot).toMatchObject({ factory: null, quem: "bot atendimento-vale", chamadas: 1 });
  });
  test("especialista vai com o identificador completo; juiz com role judge; supervisor e worker com a especialidade", () => {
    const quems = new Set(resposta.gastos.linhas.map((l) => `${l.papel}:${l.quem}`));
    expect(quems).toContain("supervisor:agentspec:architect:genai-architect");
    expect(quems).toContain("worker:especialista-telas");
    expect(quems).toContain("juiz:agentspec:python:code-reviewer");
  });
  test("chamada às 02h30 UTC de 25/12 conta no dia 24/12 (São Paulo)", () => {
    const dias = resposta.gastos.linhas.filter((l) => l.papel === "worker" && l.quem === "especialista-telas").map((l) => l.dia);
    expect(dias).toContain("2026-12-24");
    expect(dias).not.toContain("2026-12-25");
  });
});

describe("CS-3 (B-4, falha): corte, chegada e banco sem chamada", () => {
  test("corte é a chamada mais nova contada; chegada é null nesta folha", () => {
    // 02h30 UTC de 25/12 é a chamada mais nova: o formato do texto não importa, o instante sim
    expect(Date.parse(resposta.gastos.corte!)).toBe(Date.parse("2026-12-25T02:30:00Z"));
    expect(resposta.gastos.chegada).toBeNull();
  });
  test("banco sem chamada: linhas vazias, corte null, nada de zero inventado", () => {
    const vazio = openDb(join(dir, "vazio.db"));
    const r = montaContas(vazio, AGORA);
    vazio.raw.close();
    expect(r.gastos).toEqual({ corte: null, linhas: [], chegada: null });
  });
});
