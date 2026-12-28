// T-20261222-camadas-primeiro: a soma das camadas "tudo" e "factory" da aba Tokenomics (SOMA-1 a SOMA-5), num banco temporário com dados inventados.
// Nomes inventados: "Padaria Aurora" (factory padaria), "Horta Vizinha" (factory horta), "Cardápio da semana" e "Fornada de domingo" (tarefas). Nenhum dado real.
// Conta-base de cada chamada: entra 1.000 novos e 10.000 relidos do cache, sai 100 (30 de raciocínio) = 11.100 tokens.
// A chamada C1 grava 500 no cache (cache_write_short), então tem 11.600. Cada número abaixo traz a conta ao lado.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { montaCamadas } from "../../src/server/camadas";
import { openDb, type Db } from "../../src/server/db";
import { donasDe, SEM_FACTORY } from "../../src/server/factories";
import { finops } from "../../src/server/metrics";

const dir = mkdtempSync(join(tmpdir(), "camadas-primeiro-"));
const AGORA = new Date("2026-12-24T21:30:00Z"); // 24/12 às 18h30 em São Paulo
const PERIODO = { periodo: "intervalo" as const, de: "2026-12-22", ate: "2026-12-23", agora: AGORA };
const anteriores: Record<string, string | undefined> = {};

// o formato da resposta: a Soma de cada nível e as linhas (anexo B da spec)
type Soma = { chamadas: number; ferramentas: number; nova: number; gravada: number; relida: number; sai: number; raciocinio: number; nanoUsd: number | null; semPreco: number };
type Resposta = { nivel: string; caminho: { nivel: string; id: string | number; nome: string }[]; total: Soma; linhas: (Soma & { id: number | string; nome: string })[]; quantas: number };

let db: Db;
let resposta: Resposta;

const porId = (linhas: { id: unknown }[], id: unknown) => linhas.find((l) => l.id === id);

beforeAll(() => {
  writeFileSync(
    join(dir, "factories.yaml"),
    ["- id: padaria", "  nome: Padaria Aurora", "  resumo: Factory de teste.", "  repos: [padaria-aurora]", "- id: horta", "  nome: Horta Vizinha", "  resumo: Factory de teste.", "  repos: [horta-vizinha]", ""].join("\n"),
  );
  for (const k of ["OBS_FACTORIES", "FABRICA_DESEMPENHO_DIR"]) anteriores[k] = process.env[k];
  process.env.OBS_FACTORIES = join(dir, "factories.yaml");
  process.env.FABRICA_DESEMPENHO_DIR = dir;

  db = openDb(join(dir, "obs.db"));
  const padaria = "/t/orca/workspaces/padaria-aurora";
  const run = db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, papel, especialista, project, cwd, started_at, ended_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)");
  // 1 supervisor da tarefa 101; 2 worker que o 1 e o 3 alcançam (duas tarefas); 3 supervisor da tarefa 102;
  // 4 supervisor da tarefa 103 (horta); 5 execução da padaria sem tarefa; 6 fabrica_role (sintética, com uma chamada)
  run.run(1, "r1", "claude-code", "main", null, "supervisor", "agentspec:architect:genai-architect", "padaria-aurora", padaria, "2026-12-22T11:00:00Z", "2026-12-22T14:00:00Z");
  run.run(2, "r2", "claude-code", "subagent", null, null, "especialista-telas", "padaria-aurora", padaria, "2026-12-22T11:10:00Z", "2026-12-23T11:30:00Z");
  run.run(3, "r3", "claude-code", "main", null, "supervisor", "agentspec:architect:genai-architect", "padaria-aurora", padaria, "2026-12-23T10:00:00Z", "2026-12-23T11:00:00Z");
  run.run(4, "r4", "claude-code", "main", null, "supervisor", "agentspec:architect:genai-architect", "horta-vizinha", "/t/orca/workspaces/horta-vizinha", "2026-12-23T12:00:00Z", "2026-12-23T13:00:00Z");
  run.run(5, "r5", "claude-code", "main", null, null, null, "padaria-aurora", padaria, "2026-12-23T15:00:00Z", "2026-12-23T15:30:00Z");
  run.run(6, "r6", "claude-code", "fabrica_role", null, null, null, "", "/t/fabrica", "2026-12-23T17:00:00Z", "2026-12-23T17:10:00Z");

  const edge = db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,?,?,?)");
  edge.run(1, 2, "spawn", "teste", 0, "teste");
  edge.run(3, 2, "spawn", "teste", 0, "teste");

  // o primeiro pedido de cada supervisor traz o `--dispatch-id` que liga a execução à tarefa do Orca
  const pedido = (ref: string) => `You are working inside Orca.\n--dispatch-id ${ref}\n=== TASK ===\nfaça a tarefa`;
  const evento = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,?,?,?,?)");
  evento.run(1, "2026-12-22T11:00:00Z", "message", "user", pedido("ctx_a1"), "teste.jsonl", 1, "2026-12-24T21:00:00Z", "e-1");
  evento.run(3, "2026-12-23T10:00:00Z", "message", "user", pedido("ctx_b1"), "teste.jsonl", 2, "2026-12-24T21:00:00Z", "e-2");
  evento.run(4, "2026-12-23T12:00:00Z", "message", "user", pedido("ctx_c1"), "teste.jsonl", 3, "2026-12-24T21:00:00Z", "e-3");
  // ferramentas: dentro do período contam; a de 10/12 e a de 24/12 03h10 UTC ficam de fora
  const ferramenta = (k: string, runId: number, ts: string) => evento.run(runId, ts, "tool_call", "Bash", null, "teste.jsonl", 9, "2026-12-24T21:00:00Z", k);
  ferramenta("t-1", 1, "2026-12-22T12:30:00Z"); // conta: execução 1
  ferramenta("t-2", 1, "2026-12-23T09:00:00Z"); // conta: execução 1
  ferramenta("t-3", 1, "2026-12-10T09:00:00Z"); // fora do período
  ferramenta("t-4", 2, "2026-12-23T11:00:00Z"); // conta: execução 2
  ferramenta("t-5", 5, "2026-12-23T15:20:00Z"); // conta: execução 5
  ferramenta("t-6", 3, "2026-12-24T03:10:00Z"); // fora do período

  const itemDo = (number: number, title: string, ref: string, inicio: string, fim: string) => ({
    uid: `item-${number}`,
    number,
    title,
    description: null,
    status: "done",
    bot: "bot-a",
    createdAt: "2026-12-22T10:00:00Z",
    updatedAt: fim,
    closedAt: fim,
    dispatches: [{ ref, latest: null, title: "", state: "done", startedAt: inicio, settledAt: fim, pr: null }],
  });
  const orca = {
    chats: {},
    worktrees: [],
    items: [
      itemDo(101, "Cardápio da semana", "ctx_a1", "2026-12-22T11:00:00Z", "2026-12-22T14:00:00Z"),
      itemDo(102, "Fornada de domingo", "ctx_b1", "2026-12-23T10:00:00Z", "2026-12-23T11:00:00Z"),
      itemDo(103, "Estoque da horta", "ctx_c1", "2026-12-23T12:00:00Z", "2026-12-23T13:00:00Z"),
    ],
  };
  db.raw.prepare("INSERT INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify(orca));

  const uso = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, reasoning, speed, geo, effort, request_id, purpose, src_path, src_line, read_at, origins) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
  );
  let n = 0;
  // entrada 1.000, saída 100, relido 10.000, raciocínio 30; `gravado` vai ao cache de escrita curta
  const chamada = (runId: number, ts: string, modelo = "claude-sonnet-5-6", gravado = 0) =>
    uso.run("teste", `m${++n}`, runId, ts, "anthropic", modelo, 1000, 100, gravado, 0, 10000, 30, null, null, null, null, null, "teste.jsonl", n, "2026-12-24T21:00:00Z", "[]");
  chamada(1, "2026-12-22T12:00:00Z"); // A1: execução 1, na tarefa 101
  chamada(1, "2026-12-22T13:00:00Z"); // A2: execução 1, na tarefa 101
  chamada(1, "2026-12-10T12:00:00Z"); // A3: execução 1, mas fora do período
  chamada(2, "2026-12-22T11:30:00Z"); // B1: execução 2, nas duas tarefas: vale a da tarefa 102 (despacho mais novo)
  chamada(2, "2026-12-23T10:30:00Z"); // B2: execução 2, idem
  chamada(3, "2026-12-23T10:30:00Z", "claude-sonnet-5-6", 500); // C1: execução 3, na tarefa 102; grava 500 no cache
  chamada(3, "2026-12-24T02:30:00Z"); // C2: 23/12 às 23h30 em São Paulo; a execução acabou antes, mas a chamada conta pela hora dela
  chamada(3, "2026-12-24T03:30:00Z"); // G1: 24/12 às 00h30 em São Paulo: fora do período
  chamada(4, "2026-12-23T12:30:00Z", "modelo-sem-preco-001"); // D1: sem preço na tabela: conta em semPreco
  chamada(4, "2026-12-23T12:40:00Z"); // D2: horta, tarefa 103
  chamada(5, "2026-12-23T15:10:00Z"); // E1: execução 5, sem tarefa: vai para "Fora de tarefa"
  chamada(6, "2026-12-23T17:10:00Z"); // F1: fabrica_role: não vira linha; conta na soma sem factory

  resposta = montaCamadas(db, PERIODO) as Resposta;
});

afterAll(() => {
  for (const [k, v] of Object.entries(anteriores)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  rmSync(dir, { recursive: true, force: true });
});

describe("camadas: a soma de cada nível (SOMA-1 a SOMA-5)", () => {
  test("SOMA-1 (R-3, R-6, R-7): o nível tudo tem uma linha por factory e 'Sem factory' por último, com os números da conta", () => {
    expect(resposta.nivel).toBe("tudo");
    expect(resposta.caminho).toEqual([{ nivel: "tudo", id: "tudo", nome: "Tudo" }]);
    // ordem: do que mais entrou para o que menos entrou; "Sem factory" fica por último
    expect(resposta.linhas.map((l) => l.id)).toEqual(["padaria", "horta", SEM_FACTORY]);
    // Padaria: execuções 1, 2, 3 e 5 = A1, A2, B1, B2, C1, C2, E1 = 7 chamadas
    //   tokens 7 × 11.100 + 500 (C1) = 78.200; novos 7 × 1.000 = 7.000; gravados 500; relidos 7 × 10.000 = 70.000;
    //   saídos 7 × 100 = 700 (raciocínio 7 × 30 = 210); ferramentas: execução 1 (2) + execução 2 (1) + execução 5 (1) = 4
    expect(porId(resposta.linhas, "padaria")).toMatchObject({ nome: "Padaria Aurora", chamadas: 7, ferramentas: 4, nova: 7000, gravada: 500, relida: 70000, sai: 700, raciocinio: 210, semPreco: 0 });
    // Horta: D1 e D2 = 2 chamadas; tokens 2 × 11.100 = 22.200; novos 2.000; relidos 20.000; saídos 200 (raciocínio 60); D1 sem preço
    expect(porId(resposta.linhas, "horta")).toMatchObject({ nome: "Horta Vizinha", chamadas: 2, ferramentas: 0, nova: 2000, gravada: 0, relida: 20000, sai: 200, raciocinio: 60, semPreco: 1 });
    // Sem factory: só F1 (fabrica_role) = 1 chamada; tokens 11.100; novos 1.000; relidos 10.000; saídos 100 (raciocínio 30)
    expect(porId(resposta.linhas, SEM_FACTORY)).toMatchObject({ nome: "Sem factory", chamadas: 1, ferramentas: 0, nova: 1000, gravada: 0, relida: 10000, sai: 100, raciocinio: 30, semPreco: 0 });
    // o total é a soma das linhas: chamadas 7 + 2 + 1 = 10; novos 7.000 + 2.000 + 1.000 = 10.000; gravados 500; relidos 100.000; saídos 1.000; raciocínio 300; ferramentas 4 + 0 + 0 = 4; semPreco 1
    expect(resposta.total).toMatchObject({ chamadas: 10, ferramentas: 4, nova: 10000, gravada: 500, relida: 100000, sai: 1000, raciocinio: 300, semPreco: 1 });
    expect(resposta.quantas).toBe(3);
  });

  test("SOMA-2 (R-3): o total do nível tudo é o do FinOps no mesmo período, dígito por dígito, e a soma das linhas fecha com ele", () => {
    const fin = finops(db, { period: "intervalo", from: "2026-12-22", to: "2026-12-23", now: AGORA }, () => donasDe(db).dona, new Map([["padaria", "Padaria Aurora"], ["horta", "Horta Vizinha"]]));
    // FinOps: 10 chamadas; tokens 10 × 11.100 + 500 = 111.500 (entrada 10.000, gravado 500, relido 100.000, saída 1.000)
    expect(fin.total).toMatchObject({ calls: 10, tokens: { input: 10000, cacheWriteShort: 500, cacheRead: 100000, output: 1000, reasoning: 300, total: 111500 } });
    expect(resposta.total.chamadas).toBe(fin.total.calls);
    expect(resposta.total.nova + resposta.total.gravada + resposta.total.relida + resposta.total.sai).toBe(fin.total.tokens.total);
    const somaDasLinhas = resposta.linhas.reduce((s, l) => s + l.chamadas, 0);
    expect(somaDasLinhas).toBe(resposta.total.chamadas);
  });

  test("SOMA-3 (R-7, D2): a execução 2 está em duas tarefas e conta só na de despacho mais novo (102); a 101 fica com 2 chamadas", () => {
    const porFactoria = montaCamadas(db, { ...PERIODO, factory: "padaria" }) as Resposta;
    expect(porFactoria.nivel).toBe("factory");
    expect(porFactoria.caminho).toEqual([
      { nivel: "tudo", id: "tudo", nome: "Tudo" },
      { nivel: "factory", id: "padaria", nome: "Padaria Aurora" },
    ]);
    // tarefa 102 (despacho das 23/12 10h): execuções 3 e 2 = B1, B2, C1, C2 = 4 chamadas; 4 × 11.100 + 500 = 44.900; ferramentas: execução 2 = 1
    expect(porId(porFactoria.linhas, 102)).toMatchObject({ nome: "Fornada de domingo", chamadas: 4, ferramentas: 1, nova: 4000, gravada: 500, relida: 40000, sai: 400, raciocinio: 120 });
    // tarefa 101 (despacho das 22/12 11h): execução 1 = A1, A2 = 2 chamadas; 2 × 11.100 = 22.200; ferramentas: execução 1 = 2
    expect(porId(porFactoria.linhas, 101)).toMatchObject({ nome: "Cardápio da semana", chamadas: 2, ferramentas: 2, nova: 2000, gravada: 0, relida: 20000, sai: 200, raciocinio: 60 });
    expect(porFactoria.linhas.map((l) => l.id)).toEqual([102, 101, "fora"]);
  });

  test("SOMA-4 (R-7): execução sem tarefa vai para 'Fora de tarefa'; a soma das linhas da factory é o total dela", () => {
    const porFactoria = montaCamadas(db, { ...PERIODO, factory: "padaria" }) as Resposta;
    // Fora de tarefa: execução 5 = E1; 1 chamada; 1 × 11.100 = 11.100; ferramentas: 1 (23/12 15h20 UTC)
    expect(porId(porFactoria.linhas, "fora")).toMatchObject({ nome: "Fora de tarefa", chamadas: 1, ferramentas: 1, nova: 1000, relida: 10000, sai: 100, raciocinio: 30 });
    // 44.900 + 22.200 + 11.100 = 78.200, que é o total da Padaria no nível tudo
    const somaTarefas = porFactoria.linhas.reduce((s, l) => s + l.nova + l.gravada + l.relida + l.sai, 0);
    expect(somaTarefas).toBe(78200);
    expect(porFactoria.total).toMatchObject({ chamadas: 7, ferramentas: 4, nova: 7000, gravada: 500, relida: 70000, sai: 700 });
  });

  test("SOMA-5 (R-7): a chamada fora do período não conta, mesmo com a execução dentro; 'fabrica_role' não vira linha", () => {
    // A3 (10/12) e G1 (24/12 00h30 em SP) são de execuções que estão no período: não entram nos números acima
    expect(resposta.total.chamadas).toBe(10); // 12 chamadas no banco, 2 fora do período, 10 contadas
    const nomes = resposta.linhas.map((l) => l.nome);
    expect(nomes).not.toContain("fabrica_role");
    expect(nomes.filter((n) => n === "Sem factory")).toHaveLength(1);
    expect(resposta.linhas.some((l) => l.id === 6)).toBe(false); // o número da execução 6 não aparece como linha
  });
});
