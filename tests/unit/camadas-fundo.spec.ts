// T-20261222-camadas-fundo: os níveis de baixo da aba Tokenomics (tarefa, agente e chamada) e o gráfico no tempo (NV-1 a NV-9), num banco temporário com dados inventados.
// Nomes inventados: "Padaria Aurora" (factory padaria), "Horta Vizinha" (factory horta); tarefas "Cardápio da semana" (101), "Fornada de domingo" (102),
// "Estoque da horta" (103) e "Vitrine de sábado" (104). Nenhum dado real.
// Conta-base de cada chamada: entra 1.000 novos e 10.000 relidos do cache, sai 100 (30 de raciocínio) = 11.100 tokens.
// A chamada C1 grava 500 no cache (cache_write_short). Cada número abaixo traz a conta ao lado.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { VELHA_MS } from "../../src/server/prontas";
import { GET } from "../../src/app/api/tokenomics/camadas/route";
import { montaCamadas } from "../../src/server/camadas";
import { openDb, type Db } from "../../src/server/db";
import { SEM_FACTORY } from "../../src/server/factories";
import { tabelaDeTraces } from "../../src/server/traces";

const dir = mkdtempSync(join(tmpdir(), "camadas-fundo-"));
const AGORA = new Date("2026-12-24T21:30:00Z"); // 24/12 às 18h30 em São Paulo
const TODO = { periodo: "intervalo" as const, de: "2026-12-22", ate: "2026-12-23", agora: AGORA }; // 22 e 23/12, em São Paulo
const anteriores: Record<string, string | undefined> = {};

type Q = Parameters<typeof montaCamadas>[1] & { pagina?: number };
type Soma = { chamadas: number; ferramentas: number; nova: number; gravada: number; relida: number; sai: number; raciocinio: number; nanoUsd: number | null; semPreco: number };
type Resposta = {
  nivel: string;
  caminho: { nivel: string; id: string | number; nome: string }[];
  total: Soma;
  linhas: any[];
  quantas: number;
  pagina: number | null;
  paginas: number | null;
  noTempo: (Pick<Soma, "nova" | "gravada" | "relida" | "sai" | "chamadas"> & { chave: string; entra: number })[];
};

let db: Db;
const nivel = (camada?: string, extra: Partial<Q> = {}) => montaCamadas(db, { ...TODO, camada, ...extra }) as Resposta | undefined;
const ids = (r: Resposta | undefined) => r!.linhas.map((l) => l.id);
const usoDe = (run: number, ordem = "ts, id") => (db.raw.prepare(`SELECT id FROM usage WHERE run_id = ? ORDER BY ${ordem}`).all(run) as { id: number }[]).map((u) => u.id);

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
  // 1 supervisor da tarefa 101; 2 worker que 1 e 3 alcançam (vale a 102, despacho mais novo); 3 supervisor da 102; 4 supervisor da horta (103);
  // 5 execução da padaria sem tarefa e sem especialista declarado; 6 fabrica_role (sintética, com uma chamada); 7 supervisor da 104 (27 chamadas)
  run.run(1, "r1", "claude-code", "main", null, "supervisor", "agentspec:architect:genai-architect", "padaria-aurora", padaria, "2026-12-22T11:00:00Z", "2026-12-22T14:00:00Z");
  run.run(2, "r2", "claude-code", "subagent", null, "worker", "especialista-telas", "padaria-aurora", padaria, "2026-12-22T11:10:00Z", "2026-12-23T11:30:00Z");
  run.run(3, "r3", "claude-code", "main", null, "supervisor", "agentspec:architect:genai-architect", "padaria-aurora", padaria, "2026-12-23T10:00:00Z", "2026-12-23T11:00:00Z");
  run.run(4, "r4", "claude-code", "main", null, "supervisor", "agentspec:architect:genai-architect", "horta-vizinha", "/t/orca/workspaces/horta-vizinha", "2026-12-23T12:00:00Z", "2026-12-23T13:00:00Z");
  run.run(5, "r5", "claude-code", "main", null, null, null, "padaria-aurora", padaria, "2026-12-23T15:00:00Z", "2026-12-23T15:30:00Z");
  run.run(6, "r6", "claude-code", "fabrica_role", null, null, null, "", "/t/fabrica", "2026-12-23T17:00:00Z", "2026-12-23T17:10:00Z");
  run.run(7, "r7", "claude-code", "main", null, "supervisor", "agentspec:architect:genai-architect", "padaria-aurora", padaria, "2026-12-23T16:00:00Z", "2026-12-23T17:00:00Z");

  const edge = db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,?,?,?)");
  edge.run(1, 2, "spawn", "teste", 0, "teste");
  edge.run(3, 2, "spawn", "teste", 0, "teste");

  const pedido = (ref: string) => `You are working inside Orca.\n--dispatch-id ${ref}\n=== TASK ===\nfaça a tarefa`;
  const evento = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,?,?,?,?)");
  evento.run(1, "2026-12-22T11:00:00Z", "message", "user", pedido("ctx_a1"), "teste.jsonl", 1, "2026-12-24T21:00:00Z", "e-1");
  evento.run(3, "2026-12-23T10:00:00Z", "message", "user", pedido("ctx_b1"), "teste.jsonl", 2, "2026-12-24T21:00:00Z", "e-2");
  evento.run(4, "2026-12-23T12:00:00Z", "message", "user", pedido("ctx_c1"), "teste.jsonl", 3, "2026-12-24T21:00:00Z", "e-3");
  evento.run(7, "2026-12-23T16:00:00Z", "message", "user", pedido("ctx_d1"), "teste.jsonl", 4, "2026-12-24T21:00:00Z", "e-4");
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
      itemDo(104, "Vitrine de sábado", "ctx_d1", "2026-12-23T16:00:00Z", "2026-12-23T17:00:00Z"),
    ],
  };
  db.raw.prepare("INSERT INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify(orca));

  const uso = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, reasoning, speed, geo, effort, request_id, purpose, src_path, src_line, read_at, origins) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
  );
  let n = 0;
  const chamada = (runId: number, ts: string, modelo = "claude-sonnet-5-6", gravado = 0) =>
    uso.run("teste", `m${++n}`, runId, ts, "anthropic", modelo, 1000, 100, gravado, 0, 10000, 30, null, null, null, null, null, "teste.jsonl", n, "2026-12-24T21:00:00Z", "[]");
  chamada(1, "2026-12-22T12:00:00Z"); // A1: execução 1, tarefa 101
  chamada(1, "2026-12-22T13:00:00Z"); // A2: execução 1, tarefa 101
  chamada(1, "2026-12-10T12:00:00Z"); // A3: execução 1, fora do período
  chamada(2, "2026-12-22T11:30:00Z"); // B1: execução 2, vale a tarefa 102 (despacho mais novo)
  chamada(2, "2026-12-23T10:30:00Z"); // B2: execução 2, idem
  chamada(3, "2026-12-23T10:30:00Z", "claude-sonnet-5-6", 500); // C1: execução 3, tarefa 102; grava 500 no cache
  chamada(3, "2026-12-24T02:30:00Z"); // C2: 23/12 às 23h30 em São Paulo: conta no dia 23 pela hora dela
  chamada(3, "2026-12-24T03:30:00Z"); // G1: 24/12 às 00h30 em São Paulo: fora de 22 e 23
  chamada(4, "2026-12-23T12:30:00Z", "modelo-sem-preco-001"); // D1: sem preço na tabela
  chamada(4, "2026-12-23T12:40:00Z"); // D2: horta, tarefa 103
  chamada(5, "2026-12-23T15:10:00Z"); // E1: execução 5, sem tarefa: "fora"
  chamada(6, "2026-12-23T17:10:00Z"); // F1: fabrica_role: não é agente; conta só em "Sem factory"
  for (let i = 0; i < 27; i++) chamada(7, new Date(Date.parse("2026-12-23T16:00:00Z") + i * 60_000).toISOString().replace(".000", "")); // H1 a H27: 23/12, de 16h00 a 16h26 UTC

});

afterAll(() => {
  for (const [k, v] of Object.entries(anteriores)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  rmSync(dir, { recursive: true, force: true });
});

describe("camadas-fundo: os níveis tarefa, agente e chamada (NV-1 a NV-9)", () => {
  test("NV-1 (B-1, B-3): o nível da Padaria tem uma linha por tarefa e 'Fora de tarefa' por último; cada linha tem o seu nível de agentes", () => {
    const r = nivel("fpadaria")!;
    expect(r.nivel).toBe("factory");
    // as tarefas da padaria: 104 (297.000 entrou), 102 (44.500), 101 (22.000); "Fora de tarefa" (11.000) fica por último
    expect(ids(r)).toEqual([104, 102, 101, "fora"]);
    expect(r.linhas[0]).toMatchObject({ nome: "Vitrine de sábado", chamadas: 27 });
    // o nível de "Fora de tarefa" é o de agentes com o endereço f<id>.fora: a caminho tem tudo, factory e fora
    const fora = nivel("fpadaria.fora")!;
    expect(fora.nivel).toBe("tarefa");
    expect(fora.caminho.map((c) => c.nivel)).toEqual(["tudo", "factory", "fora"]);
    expect(ids(fora)).toEqual([5]);
    // a tarefa 102 tem caminho de três níveis, com o nome dela
    const t = nivel("t102")!;
    expect(t.nivel).toBe("tarefa");
    expect(t.caminho.map((c) => c.nivel)).toEqual(["tudo", "factory", "tarefa"]);
    expect(t.caminho[2]).toMatchObject({ id: 102, nome: "Fornada de domingo" });
  });

  test("NV-2 (B-1, B-2): a tarefa 102 lista os agentes com papel, nome, especialidade, modelo e link, e a soma de cada um", () => {
    const r = nivel("t102")!;
    // execuções 3 (entrou 22.500 = 2.000 novos + 500 gravados + 20.000 relidos) e 2 (entrou 22.000): ordem do que mais entrou
    expect(ids(r)).toEqual([3, 2]);
    // execução 3: supervisor; especialidade é o identificador completo ("agentspec:architect:genai-architect"); C1 e C2 = 2 chamadas
    expect(r.linhas[0]).toMatchObject({
      papel: "supervisor",
      especialista: "agentspec:architect:genai-architect",
      modelos: ["claude-sonnet-5-6"],
      trace: "/traces/3",
      chamadas: 2,
      ferramentas: 0,
      nova: 2000,
      gravada: 500,
      relida: 20000,
      sai: 200,
      raciocinio: 60,
    });
    expect(r.linhas[0].nome).toContain("Fornada de domingo");
    // execução 2: worker com especialista "especialista-telas"; B1 e B2 = 2 chamadas e 1 uso de ferramenta (t-4)
    expect(r.linhas[1]).toMatchObject({ papel: "worker", especialista: "especialista-telas", trace: "/traces/2", chamadas: 2, ferramentas: 1, nova: 2000, gravada: 0, relida: 20000, sai: 200 });
    expect(r.linhas[1].nome).toContain("especialista-telas");
    // o nível tem o total das duas linhas: chamadas 4; ferramentas 1; novos 4.000; gravados 500; relidos 40.000; saídos 400
    expect(r.total).toMatchObject({ chamadas: 4, ferramentas: 1, nova: 4000, gravada: 500, relida: 40000, sai: 400, raciocinio: 120 });
  });

  test("NV-3 (B-4): a soma de cada nível fecha com o de cima (tudo, factory, tarefa e agente), e um agente que esteve em duas tarefas conta em uma só", () => {
    const tudo = nivel("tudo", { periodo: "intervalo" })!;
    // factories: padaria 34 chamadas + horta 2 + sem factory 1 = 37; o total de tudo é 37
    expect(tudo.total.chamadas).toBe(37);
    expect(tudo.linhas.reduce((s, l) => s + l.chamadas, 0)).toBe(tudo.total.chamadas);
    // padaria: tarefas 104 (27) + 102 (4) + 101 (2) + fora (1) = 34; novos 27.000 + 4.000 + 2.000 + 1.000 = 34.000
    const padaria = nivel("fpadaria")!;
    expect(padaria.total).toMatchObject({ chamadas: 34, ferramentas: 4, nova: 34000, gravada: 500, relida: 340000, sai: 3400 });
    expect(padaria.linhas.reduce((s, l) => s + l.chamadas, 0)).toBe(34);
    expect(padaria.linhas.reduce((s, l) => s + l.nova, 0)).toBe(34000);
    // tarefa 102: agentes 3 (2) + 2 (2) = 4 chamadas; e o total do nível é o da linha de cima (4)
    const t102 = nivel("t102")!;
    expect(t102.linhas.reduce((s, l) => s + l.chamadas, 0)).toBe(4);
    expect(t102.total.chamadas).toBe(4);
    // agente 3: as duas chamadas (C1 e C2) somam 2 e 2.000 novos, e C1 grava 500
    const a3 = nivel("a3")!;
    expect(a3.linhas.reduce((s, l) => s + l.chamadas, 0)).toBe(2);
    expect(a3.total).toMatchObject({ chamadas: 2, nova: 2000, gravada: 500, relida: 20000 });
    // a execução 2 esteve nas tarefas 101 e 102 e conta só na 102 (despacho mais novo): a tarefa 101 não a lista
    expect(ids(nivel("t101")!)).toEqual([1]);
  });

  test("NV-4 (B-1, B-10): 'fabrica_role' não vira agente, falta de papel é null e de especialidade é 'não declarada' (não zero ou texto vazio), e execução inexistente não tem nível", () => {
    // execução 5, sem tarefa, sem papel e sem especialista declarados
    const fora = nivel("fpadaria.fora")!;
    expect(fora.linhas[0]).toMatchObject({ id: 5, papel: null, especialista: "especialidade não declarada", chamadas: 1, ferramentas: 1 });
    // a fabrica_role (id 6) não aparece em nenhuma lista de agentes
    for (const c of ["t101", "t102", "t104", "fpadaria.fora", "t103"]) expect(ids(nivel(c)!)).not.toContain(6);
    // e não tem nível próprio: não é execução de agente, então `a6` não existe (undefined), como uma execução que não existe
    expect(nivel("a6")).toBeUndefined();
    expect(nivel("a999")).toBeUndefined();
    // a chamada F1 continua no total de "Sem factory" (1 chamada, 11.100 tokens = 1.000 novos + 10.000 relidos + 100 saídos)
    expect(nivel("tudo")!.linhas.find((l) => l.id === SEM_FACTORY)).toMatchObject({ chamadas: 1, nova: 1000, relida: 10000, sai: 100 });
  });

  test("NV-5 (B-2): o nível do agente 7 traz 27 chamadas de 25 em 25, em ordem de hora, cada uma com modelo, custo e link ao texto na aba Traces", () => {
    const p1 = nivel("a7")!;
    // 27 chamadas (H1 a H27): a primeira página tem 25; a segunda, 2
    expect(p1.nivel).toBe("agente");
    expect(p1).toMatchObject({ pagina: 1, paginas: 2, quantas: 27 });
    expect(p1.linhas).toHaveLength(25);
    const p2 = nivel("a7", { pagina: 2 })!;
    expect(p2).toMatchObject({ pagina: 2, paginas: 2, quantas: 27 });
    expect(p2.linhas).toHaveLength(2);
    // soma das duas páginas: 27 × 1.000 novos = 27.000; o total do agente é o mesmo
    expect([...p1.linhas, ...p2.linhas].reduce((s, l) => s + l.nova, 0)).toBe(27000);
    expect(p1.total).toMatchObject({ chamadas: 27, nova: 27000, relida: 270000, sai: 2700 });
    // a hora sobe: a 25ª chamada (página 1) é 16h24 UTC; a primeira da página 2 é 16h25 UTC
    expect(Date.parse(p1.linhas[0].em)).toBeLessThan(Date.parse(p1.linhas[24].em));
    expect(Date.parse(p1.linhas[24].em)).toBeLessThan(Date.parse(p2.linhas[0].em));
    // cada chamada tem o modelo, a conta de tabela (positiva, porque o modelo tem preço) e o link ao passo "m<id da linha em usage>"
    const primeira = usoDe(7)[0]!;
    expect(p1.linhas[0]).toMatchObject({ id: primeira, modelo: "claude-sonnet-5-6", nova: 1000, relida: 10000, sai: 100, raciocinio: 30, semPreco: 0, trace: `/traces/7?span=m${primeira}` });
    expect(p1.linhas[0].nanoUsd).toBeGreaterThan(0);
  });

  test("NV-6 (B-6): o gráfico no tempo soma o total do nível; em Hoje são 24 horas com zero onde não houve chamada, e nos outros períodos, um balde por dia", () => {
    // 22/12: A1, A2 e B1 = 3 chamadas; 3 × 11.000 entrou (1.000 + 10.000) = 33.000; saiu 3 × 100 = 300
    // 23/12: B2, C1, C2 (23h30 SP), E1 e H1 a H27 = 31 chamadas; entrou 30 × 11.000 + 11.500 (C1 com 500 gravados) = 341.500; saiu 31 × 100 = 3.100
    const r = nivel("fpadaria")!;
    expect(r.noTempo).toEqual([
      { chave: "2026-12-22", entra: 33000, nova: 3000, gravada: 0, relida: 30000, sai: 300, chamadas: 3 },
      { chave: "2026-12-23", entra: 341500, nova: 31000, gravada: 500, relida: 310000, sai: 3100, chamadas: 31 },
    ]);
    // o gráfico fecha com o total do nível: entrou 374.500 e saiu 3.400 (34 chamadas)
    expect(r.noTempo.reduce((s, b) => s + b.entra, 0)).toBe(374500);
    expect(r.noTempo.reduce((s, b) => s + b.sai, 0)).toBe(3400);
    expect(r.noTempo.reduce((s, b) => s + b.chamadas, 0)).toBe(34);
    // Hoje (24/12 em São Paulo): 24 baldes por hora; a G1 (00h30 SP) cai no primeiro, e os outros 23 estão zerados
    const hoje = nivel("fpadaria", { periodo: "dia" })!;
    expect(hoje.noTempo).toHaveLength(24);
    expect(hoje.noTempo[0]).toEqual({ chave: expect.any(String), entra: 11000, nova: 1000, gravada: 0, relida: 10000, sai: 100, chamadas: 1 });
    expect(hoje.noTempo.slice(1).every((b) => b.chamadas === 0 && b.entra === 0 && b.sai === 0 && b.nova === 0 && b.gravada === 0 && b.relida === 0)).toBe(true);
  });

  test("NV-7 (B-8): um período sem dado devolve o mesmo nível vazio, com o caminho; com dado, o nível traz as linhas", () => {
    // 24/12 não tem chamada da tarefa 101 (só 22/12 e a de 10/12, fora do período): o nível existe, sem linha e com total zero
    const vazio = nivel("t101", { periodo: "intervalo", de: "2026-12-24", ate: "2026-12-24" })!;
    expect(vazio).toMatchObject({ nivel: "tarefa", linhas: [], quantas: 0, total: { chamadas: 0 } });
    expect(vazio.caminho.map((c) => c.nome)).toEqual(["Tudo", "Padaria Aurora", "Cardápio da semana"]);
    expect(vazio.noTempo).toEqual([{ chave: "2026-12-24", entra: 0, nova: 0, gravada: 0, relida: 0, sai: 0, chamadas: 0 }]);
    // com 22 e 23/12, a mesma tarefa tem a execução 1 e duas chamadas (A1 e A2): 2 × 11.100 = 22.200 tokens
    expect(ids(nivel("t101")!)).toEqual([1]);
    expect(nivel("t101")!.total).toMatchObject({ chamadas: 2, nova: 2000, relida: 20000, sai: 200 });
  });

  test("NV-8 (B-10): camada e página fora da forma pedida respondem 400, antes de qualquer conta", async () => {
    const ruins = ["t", "ta", "a", "a-1", "f.fora", "fpadaria.dentro", "tudo.fora", "tfora", "x1", "f"];
    for (const c of ruins) {
      const r = (await GET(new Request(`http://127.0.0.1:4317/api/tokenomics/camadas?periodo=mes&camada=${encodeURIComponent(c)}`))) as Response;
      expect(r.status, c).toBe(400);
    }
    // página 0 ou não numérica, com um `camada` válido (a base já rejeita o `camada` ruim; aqui só a página decide): 400
    for (const p of ["0", "abc"]) {
      const r = (await GET(new Request(`http://127.0.0.1:4317/api/tokenomics/camadas?periodo=mes&camada=fpadaria&pagina=${p}`))) as Response;
      expect(r.status, p).toBe(400);
    }
  });

  test("NV-9 (B-5): chamada sem preço de tabela tem custo null e conta em 'semPreco'; a linha da horta e o total da factory também dizem null, e a chamada com preço segue com número", () => {
    // D1 (modelo sem preço): nanoUsd null, semPreco 1; D2 (modelo com preço): nanoUsd número, semPreco 0
    const [d1, d2] = nivel("a4")!.linhas;
    expect(d1).toMatchObject({ id: usoDe(4)[0], nanoUsd: null, semPreco: 1, modelo: "modelo-sem-preco-001" });
    expect(d2).toMatchObject({ id: usoDe(4)[1], semPreco: 0 });
    expect(typeof d2.nanoUsd).toBe("number");
    // a tarefa 103 e a horta: uma chamada sem preço faz a soma do custo ser null, nunca zero
    expect(nivel("t103")!.linhas[0]).toMatchObject({ id: 4, semPreco: 1, nanoUsd: null, chamadas: 2 });
    expect(nivel("fhorta")!.linhas.find((l) => l.id === 103)).toMatchObject({ semPreco: 1, nanoUsd: null });
    expect(nivel("tudo")!.linhas.find((l) => l.id === "horta")).toMatchObject({ nanoUsd: null, semPreco: 1 });
    // a padaria não tem chamada sem preço: o custo dela é número
    expect(typeof nivel("tudo")!.linhas.find((l) => l.id === "padaria")!.nanoUsd).toBe("number");
  });
});

// Cena de tamanho real, num banco à parte (a cena pequena acima é para contar à mão): dezenas de tarefas, um nível com mais de
// 100 agentes e um agente com mais de 100 chamadas. Tudo inventado: "Tarefa inventada 201" etc.
// Conta: cada chamada entra 1.000 novos e 10.000 relidos, e sai 100 (30 de raciocínio) = 11.000 entrou.
// 40 tarefas (201 a 240), cada uma com a supervisora (1001 a 1040, 2 chamadas cada); a 201 tem também 120 workers (2001 a 2120):
// o 2001 tem 130 chamadas e os outros 119, uma cada. A execução 1500 não tem tarefa nem pai: "Fora de tarefa", 3 chamadas.
// Tarefa 201 = 2 + 119 + 130 = 251 chamadas. Fábrica = 251 + 39 × 2 + 3 = 332.
describe("camadas-fundo: escala de tamanho real (NV-10 a NV-12)", () => {
  const ESCALA = { periodo: "intervalo" as const, de: "2026-12-22", ate: "2026-12-23", agora: AGORA };
  let grande: Db;
  const escala = (camada?: string, extra: Partial<Q> = {}) => montaCamadas(grande, { ...ESCALA, camada, ...extra }) as Resposta;

  beforeAll(() => {
    grande = openDb(join(dir, "escala.db"));
    const padaria = "/t/orca/workspaces/padaria-aurora";
    const run = grande.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, papel, especialista, project, cwd, started_at, ended_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)");
    const edge = grande.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,?,?,?)");
    const evento = grande.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,?,?,?,?)");
    const uso = grande.raw.prepare(
      "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, reasoning, speed, geo, effort, request_id, purpose, src_path, src_line, read_at, origins) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    );
    let n = 0;
    const chamada = (runId: number, ts: string) => uso.run("teste", `e${++n}`, runId, ts, "anthropic", "claude-sonnet-5-6", 1000, 100, 0, 0, 10000, 30, null, null, null, null, null, "escala.jsonl", n, "2026-12-24T21:00:00Z", "[]");
    const pedido = (ref: string) => `You are working inside Orca.\n--dispatch-id ${ref}\n=== TASK ===\nfaça a tarefa`;
    const itens: unknown[] = [];

    for (let k = 1; k <= 40; k++) {
      const id = 1000 + k;
      run.run(id, `s${k}`, "claude-code", "main", null, "supervisor", "agentspec:architect:genai-architect", "padaria-aurora", padaria, "2026-12-23T08:00:00Z", "2026-12-23T09:00:00Z");
      evento.run(id, "2026-12-23T08:00:00Z", "message", "user", pedido(`ctx_e${k}`), "escala.jsonl", k, "2026-12-24T21:00:00Z", `e-s${k}`);
      itens.push({
        uid: `item-${200 + k}`, number: 200 + k, title: `Tarefa inventada ${200 + k}`, description: null, status: "done", bot: "bot-a",
        createdAt: "2026-12-23T07:00:00Z", updatedAt: "2026-12-23T09:00:00Z", closedAt: "2026-12-23T09:00:00Z",
        dispatches: [{ ref: `ctx_e${k}`, latest: null, title: "", state: "done", startedAt: "2026-12-23T08:00:00Z", settledAt: "2026-12-23T09:00:00Z", pr: null }],
      });
      chamada(id, "2026-12-23T08:10:00Z");
      chamada(id, "2026-12-23T08:20:00Z");
    }
    // os 120 workers da tarefa 201 (supervisora 1001); o 2001 tem 130 chamadas
    for (let i = 1; i <= 120; i++) {
      const id = 2000 + i;
      run.run(id, `w${i}`, "claude-code", "subagent", null, "worker", "especialista-telas", "padaria-aurora", padaria, "2026-12-23T08:30:00Z", "2026-12-23T09:30:00Z");
      edge.run(1001, id, "spawn", "teste", 0, "teste");
      const vezes = i === 1 ? 130 : 1;
      for (let j = 0; j < vezes; j++) chamada(id, new Date(Date.parse("2026-12-23T09:00:00Z") + (i - 1 + j) * 60_000).toISOString().replace(".000", ""));
    }
    // sem tarefa e sem pai: "Fora de tarefa" da padaria
    run.run(1500, "f1", "claude-code", "main", null, null, null, "padaria-aurora", padaria, "2026-12-23T10:00:00Z", "2026-12-23T10:30:00Z");
    for (let j = 0; j < 3; j++) chamada(1500, `2026-12-23T10:0${j}:00Z`);
    // ferramentas: três da execução 2001 dentro do período, e uma da 1500 em 10/12 (fora); os níveis só contam as pedidas
    for (let j = 0; j < 3; j++) evento.run(2001, `2026-12-23T09:3${j}:00Z`, "tool_call", "Bash", null, "escala.jsonl", j + 1, "2026-12-24T21:00:00Z", `t-a${j}`);
    evento.run(1500, "2026-12-10T09:00:00Z", "tool_call", "Bash", null, "escala.jsonl", 9, "2026-12-24T21:00:00Z", "t-a9");

    grande.raw.prepare("INSERT INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items: itens }));
  });

  test("NV-10 (B-1, B-4): 40 tarefas numa factory, cada uma com a sua linha, 'Fora de tarefa' por último, e a soma das linhas fecha com o total", () => {
    const r = escala("fpadaria");
    expect(r.nivel).toBe("factory");
    // 40 tarefas mais "Fora de tarefa"; a 201 primeiro (251 chamadas), as outras 39 com 2 cada
    expect(r.linhas).toHaveLength(41);
    expect(r.linhas[0]).toMatchObject({ id: 201, chamadas: 251 });
    expect(r.linhas[40]).toMatchObject({ id: "fora", chamadas: 3 });
    expect(r.linhas.slice(1, 40).every((l) => l.chamadas === 2)).toBe(true);
    // 251 + 39 × 2 + 3 = 332 chamadas; 332 × 1.000 = 332.000 novos
    expect(r.total.chamadas).toBe(332);
    expect(r.linhas.reduce((s, l) => s + l.chamadas, 0)).toBe(332);
    expect(r.linhas.reduce((s, l) => s + l.nova, 0)).toBe(332000);
  });

  test("NV-11 (B-1, B-2): a tarefa 201 tem 121 agentes (a supervisora e 120 workers) e o nível traz todos; o worker 2001 tem 130 chamadas", () => {
    const r = escala("t201");
    expect(r.nivel).toBe("tarefa");
    expect(r.linhas).toHaveLength(121);
    // 2 + 119 + 130 = 251 chamadas; 251 × 1.000 novos; 251 × 10.000 relidos; 251 × 100 saídos; 251 × 30 de raciocínio
    expect(r.total).toMatchObject({ chamadas: 251, nova: 251000, relida: 2510000, sai: 25100, raciocinio: 7530 });
    expect(r.linhas[0]).toMatchObject({ id: 2001, chamadas: 130, trace: "/traces/2001" });
    expect(r.linhas.filter((l) => l.id !== 2001 && l.id !== 1001).every((l) => l.chamadas === 1)).toBe(true);
    expect(r.linhas.find((l) => l.id === 1001)).toMatchObject({ chamadas: 2, papel: "supervisor" });
    expect(r.caminho.map((c) => c.nivel)).toEqual(["tudo", "factory", "tarefa"]);
    expect(r.caminho[2]).toMatchObject({ id: 201, nome: "Tarefa inventada 201" });
  });

  test("NV-12 (B-2, B-6): o agente com 130 chamadas tem seis páginas de 25 (a última, 5); as horas sobem de uma página para outra, e o gráfico fecha com o total", () => {
    const p1 = escala("a2001", { pagina: 1 });
    expect(p1).toMatchObject({ nivel: "agente", pagina: 1, paginas: 6, quantas: 130 });
    expect(p1.linhas).toHaveLength(25);
    const p6 = escala("a2001", { pagina: 6 });
    expect(p6).toMatchObject({ pagina: 6, paginas: 6, quantas: 130 });
    // 130 = 5 × 25 + 5
    expect(p6.linhas).toHaveLength(5);
    expect(Date.parse(p1.linhas[24].em)).toBeLessThan(Date.parse(p6.linhas[0].em));
    // o total é do agente inteiro, não da página: 130 × 1.000 novos; 130 × 10.000 relidos; 130 × 100 saídos
    expect(p1.total).toMatchObject({ chamadas: 130, nova: 130000, relida: 1300000, sai: 13000 });
    // o gráfico: um só dia (23/12), 130 chamadas; entrou 130 × 11.000 = 1.430.000
    expect(p1.noTempo).toEqual([{ chave: "2026-12-23", entra: 1430000, nova: 130000, gravada: 0, relida: 1300000, sai: 13000, chamadas: 130 }]);
  });

  test("NV-13 (B-12): nome, papel e especialidade dos agentes do nível são os da aba Traces, montados em lote", () => {
    // a aba Traces lista as mesmas execuções; a especialidade é o identificador completo, como na própria aba; a ausência da aba vira "não declarada"
    const traces = new Map(tabelaDeTraces(grande).linhas.map((l) => [l.id, l]));
    const linhas = escala("t201").linhas;
    expect(linhas).toHaveLength(121);
    for (const linha of linhas) {
      const t = traces.get(linha.id);
      expect(t, String(linha.id)).toBeDefined();
      expect(linha, String(linha.id)).toMatchObject({ nome: t!.name, papel: t!.papel, especialista: t!.especialista ?? "especialidade não declarada" });
    }
    expect(linhas.find((l) => l.id === 1001)).toMatchObject({ papel: "supervisor" });
  });

  test("NV-14 (B-13): a contagem de ferramentas do nível de tarefa e do agente só olha as execuções pedidas", () => {
    // as três ferramentas são da 2001 (dentro do período); a da 1500 é de 10/12 e fica de fora
    expect(escala("t201").total.ferramentas).toBe(3);
    expect(escala("t201").linhas.find((l) => l.id === 2001)).toMatchObject({ ferramentas: 3 });
    expect(escala("a2001", { pagina: 1 }).total.ferramentas).toBe(3);
    // o nível da factory (folha 1) segue contando o período inteiro: dá a mesma conta
    expect(escala("fpadaria").total.ferramentas).toBe(3);
  });

  test("NV-15 (B-13): a conta de donas guardada vale até VELHA_MS; depois disso, uma execução nova na tarefa 201 aparece", () => {
    // a execução 2121 é nova: entra na tarefa 201 pelo spawn da supervisora 1001 e tem uma chamada em 23/12
    const ins = (sql: string, ...v: (string | number | null)[]) => grande.raw.prepare(sql).run(...v);
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-25T12:00:00Z"));
      expect(escala("t201").linhas).toHaveLength(121); // a conta é feita e guardada agora
      ins("INSERT INTO run (id, external_id, source, kind, role, papel, especialista, project, cwd, started_at, ended_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)", 2121, "w121", "claude-code", "subagent", null, "worker", "especialista-telas", "padaria-aurora", "/t/orca/workspaces/padaria-aurora", "2026-12-23T08:30:00Z", "2026-12-23T09:30:00Z");
      ins("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,?,?,?)", 1001, 2121, "spawn", "teste", 0, "teste");
      ins("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, reasoning, speed, geo, effort, request_id, purpose, src_path, src_line, read_at, origins) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", "teste", "e-novo", 2121, "2026-12-23T09:40:00Z", "anthropic", "claude-sonnet-5-6", 1000, 100, 0, 0, 10000, 30, null, null, null, null, null, "escala.jsonl", 999, "2026-12-24T21:00:00Z", "[]");
      // dentro do prazo: a conta guardada não tem a 2121, e o nível segue com 121
      vi.setSystemTime(new Date(Date.parse("2026-12-25T12:00:00Z") + VELHA_MS - 1000));
      expect(escala("t201").linhas).toHaveLength(121);
      // passado o prazo, a conta é refeita e a 2121 aparece
      vi.setSystemTime(new Date(Date.parse("2026-12-25T12:00:00Z") + VELHA_MS + 1000));
      expect(escala("t201").linhas).toHaveLength(122);
    } finally {
      vi.useRealTimers();
      ins("DELETE FROM usage WHERE run_id = ?", 2121);
      ins("DELETE FROM edge WHERE to_id = ?", 2121);
      ins("DELETE FROM run WHERE id = ?", 2121);
    }
  });
});
