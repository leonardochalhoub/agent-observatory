// T308 agentes-conta: a conta por agente no servidor (src/server/agentes.ts) e a rota GET /api/agentes.
// Dados inventados e escritos à mão (Loja Aurora, Padaria Sol, planejador-aurora…); a conta de cada número está ao lado.
// Nenhum banco real, nenhum nome de projeto ou de agente do dono, nenhum caminho pessoal.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { finops } from "../../src/server/metrics";
// o módulo novo: se ainda não existe, cada teste cai com a razão (e não o arquivo inteiro)
let falta: string | null = null;
const M: any = await import("../../src/server/agentes").catch((e) => {
  falta = `src/server/agentes.ts não carrega: ${String(e?.message ?? e).split("\n")[0]}`;
  return {};
});
const pronto = () => {
  if (falta) throw new Error(falta);
};

// a rota lê o banco de OBS_DB: o teste abre o banco dele direto (como tests/unit/finops-projetos.spec.ts)
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  let db: any;
  return { ...real, reply: (make: any) => Response.json(make((db ??= abre(process.env.OBS_DB!)))) };
});

const DIR = mkdtempSync(join(tmpdir(), "t308-agentes-"));
afterAll(() => rmSync(DIR, { recursive: true, force: true }));

const PERIODO = { period: "intervalo" as const, from: "2026-12-01", to: "2026-12-31", now: new Date("2026-12-25T12:00:00.000Z") };

// o catálogo de mentira: só nome, especialidade (descrição) e fonte. Os dois últimos nunca foram chamados.
const CATALOGO = [
  { nome: "planejador-aurora", especialidade: "Planeja tarefas da loja (inventado)", fonte: "agentspec" },
  { nome: "programador-aurora", especialidade: "Escreve código da loja (inventado)", fonte: "agentspec" },
  { nome: "revisor-nunca", especialidade: "Revisa código (inventado)", fonte: "agentspec" },
  { nome: "auditor-nunca", especialidade: "Audita dados (inventado)", fonte: "wshobson" },
];
// runs 1 a 7 na factory-a; run 8 na factory-b; run 9 na factory-a
const DONA = new Map<number, string>([
  [1, "factory-a"], [2, "factory-a"], [3, "factory-a"], [4, "factory-a"], [5, "factory-a"], [6, "factory-a"], [7, "factory-a"], [8, "factory-b"], [9, "factory-a"],
]);
const PROJETOS = new Map<number, string>([
  [1, "Loja Aurora"], [2, "Loja Aurora"], [3, "Loja Aurora"], [4, "Loja Aurora"], [5, "Loja Aurora"], [6, "Padaria Sol"], [7, "Padaria Sol"], [8, "Padaria Sol"], [9, "Padaria Sol"],
]);
// tarefa 7 do Orca: as execuções 1, 2 e 3 trabalharam nela
const TAREFAS = [{ numero: 7, titulo: "Loja Aurora: tela de pedidos", execucoes: [1, 2, 3] }];
const APOIO = { dona: DONA, tarefas: TAREFAS, projetos: PROJETOS, catalogo: CATALOGO };

type Corrida = [id: number, kind: string, role: string | null, projeto: string, especialista: string | null, catalogo: string | null, inicio: string, fim: string];

function corridas(db: Db, lista: Corrida[]) {
  const ins = db.raw.prepare(
    "INSERT INTO run (id, external_id, source, kind, role, project, billing, started_at, ended_at, especialista, catalogo, inferred) VALUES (?, ?, 'claude-code', ?, ?, ?, 'unknown', ?, ?, ?, ?, 0)",
  );
  for (const [id, kind, role, projeto, especialista, catalogo, inicio, fim] of lista) ins.run(id, `ext-${id}`, kind, role, projeto, inicio, fim, especialista, catalogo);
}

type Chamada = [run: number, ts: string, modelo: string, effort: string | null, input: number, output: number, cacheLeitura: number];

function chamadas(db: Db, lista: Chamada[]) {
  const ins = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, effort, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', ?, ?, ?, 0, 0, ?, ?, 'teste.jsonl', 1, '2026-12-25T00:00:00.000Z', '[]')",
  );
  lista.forEach(([run, ts, modelo, effort, input, output, cache], i) => ins.run(`msg-${i}-${run}`, run, ts, modelo, input, output, cache, effort));
}

function arestas(db: Db, pares: [number, number, string][]) {
  const ins = db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, ?, 'teste', 0, 'teste')");
  for (const [de, para, tipo] of pares) ins.run(de, para, tipo);
}

/** O banco da conta: 9 execuções (a 7 fica fora do período; a 9 não tem nenhuma chamada de modelo), 10 chamadas de modelo (uma fora do período), 1 cadeia supervisor -> worker -> sub-worker. */
function bancoA(): string {
  const path = join(DIR, `a-${Math.random().toString(36).slice(2)}.db`);
  const db = openDb(path);
  corridas(db, [
    [1, "main", null, "Loja Aurora", "agentspec:arquiteto:planejador-aurora", "AgentSpec", "2026-12-10T10:00:00.000Z", "2026-12-10T10:30:00.000Z"],
    [2, "subagent", null, "Loja Aurora", "programador-aurora", "outro", "2026-12-10T10:05:00.000Z", "2026-12-10T10:20:00.000Z"],
    [3, "subagent", null, "Loja Aurora", "agentspec:programador:programador-aurora", "AgentSpec", "2026-12-10T10:06:00.000Z", "2026-12-10T10:08:00.000Z"],
    [4, "main", null, "Loja Aurora", null, null, "2026-12-11T09:00:00.000Z", "2026-12-11T09:05:00.000Z"],
    [5, "main", "judge", "Loja Aurora", null, null, "2026-12-11T12:00:00.000Z", "2026-12-11T12:05:00.000Z"],
    [6, "main", null, "Padaria Sol", "Atendente Aurora", "outro", "2026-12-12T08:00:00.000Z", "2026-12-12T08:10:00.000Z"],
    [7, "main", null, "Padaria Sol", "programador-aurora", "outro", "2026-11-05T10:00:00.000Z", "2026-11-05T10:10:00.000Z"],
    [8, "main", null, "Padaria Sol", "Atendente Aurora", "outro", "2026-12-12T09:00:00.000Z", "2026-12-12T09:05:00.000Z"],
    [9, "main", null, "Padaria Sol", "sem-uso-aurora", "outro", "2026-12-12T11:00:00.000Z", "2026-12-12T11:05:00.000Z"], // sem chamada de modelo
  ]);
  arestas(db, [[1, 2, "spawn"], [2, 3, "spawn"]]);
  chamadas(db, [
    [1, "2026-12-10T10:01:00.000Z", "claude-opus-5-6", "high", 100, 50, 1000], // c1
    [1, "2026-12-10T10:10:00.000Z", "claude-opus-5-6", "high", 200, 80, 2000], // c2
    [2, "2026-12-10T10:06:00.000Z", "claude-haiku-5-5", "high", 10, 5, 100], // c3
    [2, "2026-12-10T10:15:00.000Z", "claude-haiku-5-5", null, 20, 10, 200], // c4: sem temperatura
    [3, "2026-12-10T10:07:00.000Z", "modelo-sem-preco", "high", 7, 3, 0], // c5: modelo sem preço
    [4, "2026-12-11T09:01:00.000Z", "claude-haiku-5-5", "low", 1, 1, 0], // c6
    [5, "2026-12-11T12:01:00.000Z", "claude-sonnet-5-6", "medium", 4, 2, 0], // c7
    [6, "2026-12-12T08:01:00.000Z", "claude-haiku-5-5", "low", 3, 3, 0], // c8
    [7, "2026-11-05T10:01:00.000Z", "claude-haiku-5-5", "high", 999, 999, 0], // c9: fora do período
    [8, "2026-12-12T09:01:00.000Z", "claude-haiku-5-5", "low", 50, 0, 0], // c10: factory-b
  ]);
  db.close();
  return path;
}

/** Banco à parte para o tempo: 10 execuções com duração de 1 a 10 min, e 9 com 1 a 9 min. Cada execução tem duas chamadas. */
function bancoTempo(): string {
  const path = join(DIR, `t-${Math.random().toString(36).slice(2)}.db`);
  const db = openDb(path);
  const pad = (n: number) => String(n).padStart(2, "0");
  const lista: Corrida[] = [];
  const usos: Chamada[] = [];
  const junta = (id: number, especialista: string, base: string, minutos: number) => {
    lista.push([id, "main", null, "Loja Aurora", especialista, "outro", `${base}T10:${pad(id % 60)}:00.000Z`, `${base}T10:${pad(id % 60)}:00.000Z`]);
    const t0 = Date.parse(`${base}T10:${pad(id % 60)}:00.000Z`);
    usos.push([id, new Date(t0).toISOString(), "claude-haiku-5-5", "low", 1, 1, 0]);
    usos.push([id, new Date(t0 + minutos * 60_000).toISOString(), "claude-haiku-5-5", "low", 1, 1, 0]);
  };
  for (let i = 0; i < 10; i++) junta(101 + i, "lote-tempo", "2026-12-13", i + 1); // 1 a 10 min
  for (let i = 0; i < 9; i++) junta(201 + i, "lote-nove", "2026-12-14", i + 1); // 1 a 9 min
  corridas(db, lista);
  chamadas(db, usos);
  db.close();
  return path;
}

function catalogoEmArquivo(): string {
  const path = join(DIR, `indice-${Math.random().toString(36).slice(2)}.jsonl`);
  // o arquivo real tem mais campos (licença, aliases, caminho…); a leitura guarda só nome, especialidade e fonte
  writeFileSync(path, CATALOGO.map((e) => JSON.stringify({ ...e, licenca: "MIT", caminho: "agentes/x.md", aliases: [] })).join("\n") + "\n");
  return path;
}

// Linha: [especialidade, papel, chamadas (execuções que começam no período), chamadasModelo].
// Ordem: chamadas do maior para o menor; empate: nomeados antes dos sem especialidade, depois nome (localeCompare) e papel;
// catálogo nunca chamado (0 execuções) por último. A conta dos números está na AG-1, AG-3 e AG-8.
const LINHAS = [
  ["Atendente Aurora", "agente", 2, 2], // runs 6 e 8: chamadas de modelo c8 e c10
  ["planejador-aurora", "supervisor", 1, 2], // run 1: c1 e c2
  ["programador-aurora", "sub-worker", 1, 1], // run 3: c5
  ["programador-aurora", "worker", 1, 2], // run 2: c3 e c4 (a run 7 está fora do período)
  ["sem-uso-aurora", "agente", 1, 0], // run 9: nenhuma chamada de modelo registrada
  [null, "agente", 1, 1], // run 4: c6
  [null, "juiz", 1, 1], // run 5: c7
  ["auditor-nunca", null, 0, 0], // catálogo, nunca chamado no período: zero provado
  ["revisor-nunca", null, 0, 0], // catálogo, nunca chamado no período: zero provado
];

let banco: string;
let rows: any[];
beforeAll(() => {
  banco = bancoA();
  if (!falta && !M.contaDosAgentes) falta = "src/server/agentes.ts não exporta contaDosAgentes";
  if (falta) return;
  const db = openDb(banco, { readOnly: true });
  rows = M.contaDosAgentes(db, PERIODO, APOIO);
  db.close();
});
const linha = (especialidade: string | null, papel: string | null) => rows.find((r) => r.especialidade === especialidade && r.papel === papel);

describe("agentes-conta (T308 parte 1, B-1 a B-14)", () => {
  test("AG-1 (B-1, B-3): uma linha por especialidade e papel; o prefixo de catálogo se junta; sem especialidade tem linha própria", () => {
    pronto();
    // conta: 9 execuções no grafo, 8 no período (a 7 está fora). 1, 2 e 3 (planejador, programador) e 6 e 8 (atendente) e 9 (sem-uso) no período; 4 e 5 sem especialidade.
    expect(rows.map((r) => [r.especialidade, r.papel, r.chamadas, r.chamadasModelo])).toEqual(LINHAS);
    // sem especialidade: duas linhas (agente e juiz), cada uma com a sua contagem, e nenhuma soma com um agente
    expect(rows.filter((r) => r.semEspecialidade).map((r) => r.papel).sort()).toEqual(["agente", "juiz"]);
  });

  test("AG-2 (B-2): catálogo nunca chamado tem zero provado: chamadas 0, chamadasModelo 0, tarefas 0, tokens 0 e custo 0", () => {
    pronto();
    const r = linha("revisor-nunca", null);
    // o catálogo tem o nome, mas nenhuma execução no período: zero provado, não falta de dado
    expect(r).toMatchObject({ chamadas: 0, chamadasModelo: 0, tarefas: [], formas: [], ultimaVez: null, tempo: null, nanoUsd: 0, origem: "agentspec" });
    // tokens zerados (zero provado), nunca null
    expect(r.tokens).toMatchObject({ input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0 });
    expect(linha("auditor-nunca", null).origem).toBe("wshobson");
  });

  test("AG-3 (B-3): o sem especialidade é contado pelo papel e nunca soma com um agente nomeado", () => {
    pronto();
    // conta: run 4 (agente, c6 = 1 chamada de modelo) e run 5 (juiz, c7 = 1 chamada de modelo); nenhuma das duas soma em planejador ou programador
    expect(linha(null, "agente")).toMatchObject({ chamadas: 1, chamadasModelo: 1, semEspecialidade: true, especialidade: null });
    expect(linha(null, "juiz")).toMatchObject({ chamadas: 1, chamadasModelo: 1, semEspecialidade: true });
    // planejador: 1 execução (run 1), 2 chamadas de modelo (c1 e c2)
    expect(linha("planejador-aurora", "supervisor")).toMatchObject({ chamadas: 1, chamadasModelo: 2 });
  });

  test("AG-4 (B-4): tokens somados por linha; tarefas com número e título do Orca; última vez é a última chamada do período", () => {
    pronto();
    // planejador: entrada 100 + 200 = 300; saída 50 + 80 = 130; cache de leitura 1000 + 2000 = 3000
    expect(linha("planejador-aurora", "supervisor").tokens).toMatchObject({ input: 300, output: 130, cacheRead: 3000, cacheWriteShort: 0, cacheWriteLong: 0 });
    // worker: entrada 10 + 20 = 30; saída 5 + 10 = 15; cache de leitura 100 + 200 = 300
    expect(linha("programador-aurora", "worker").tokens).toMatchObject({ input: 30, output: 15, cacheRead: 300 });
    // as três primeiras execuções trabalharam na tarefa 7 do Orca (planejador tem a 1); o atendente não tem nenhuma
    expect(linha("planejador-aurora", "supervisor").tarefas).toEqual([{ numero: 7, titulo: "Loja Aurora: tela de pedidos" }]);
    expect(linha("Atendente Aurora", "agente").tarefas).toEqual([]);
    // última chamada do planejador: c2 às 10:10
    expect(linha("planejador-aurora", "supervisor").ultimaVez).toBe("2026-12-10T10:10:00.000Z");
  });

  test("AG-5 (B-5): custo é null quando nenhuma chamada tem preço; execução sem chamada de modelo fica com tokens e custo null", () => {
    pronto();
    expect(linha("planejador-aurora", "supervisor").nanoUsd).toBeTypeOf("number"); // duas chamadas com preço
    // conta: só c5 (modelo sem preço): custo null e uma chamada sem preço, nunca zero
    expect(linha("programador-aurora", "sub-worker")).toMatchObject({ nanoUsd: null, semPreco: 1 });
    expect(linha("planejador-aurora", "supervisor").semPreco).toBe(0);
    // run 9: execução sem nenhuma chamada de modelo registrada: sem dado, não zero
    expect(linha("sem-uso-aurora", "agente")).toMatchObject({ chamadas: 1, chamadasModelo: 0, nanoUsd: null, tokens: null, ultimaVez: null });
  });

  test("AG-6 (B-6, B-7): modelos e temperaturas dividem a linha; chamada sem temperatura vai para a linha null", () => {
    pronto();
    expect(linha("planejador-aurora", "supervisor").modelos.map((m: any) => [m.modelo, m.chamadas])).toEqual([["claude-opus-5-6", 2]]);
    // conta: c3 (high) e c4 (sem temperatura), 1 + 1 = 2 chamadas do worker
    expect(linha("programador-aurora", "worker").temperaturas.map((t: any) => [t.temperatura, t.chamadas])).toEqual([["high", 1], [null, 1]]);
    for (const r of rows.filter((x) => x.chamadasModelo > 0)) {
      expect(r.modelos.reduce((s: number, m: any) => s + m.chamadas, 0)).toBe(r.chamadasModelo);
      expect(r.temperaturas.reduce((s: number, t: any) => s + t.chamadas, 0)).toBe(r.chamadasModelo);
    }
  });

  test("AG-7 (B-8): tempo de trabalho é medidas() sobre os segundos de cada execução; com menos de dez casos, sem p90 nem p99", async () => {
    pronto();
    const db = openDb(bancoTempo(), { readOnly: true });
    const lista = M.contaDosAgentes(db, PERIODO, { ...APOIO, tarefas: [] });
    db.close();
    // lote-tempo: execuções de 60 a 600 s (1 a 10 min). Posições: mediana (n-1)×0,5 = 4,5 -> 300 + 0,5 x 60 = 330;
    // p90 em 8,1 -> 540 + 0,1 x 60 = 546; p99 em 8,91 -> 540 + 0,91 x 60 = 594,6; maior 600. Casos 10.
    const dez = lista.find((r: any) => r.especialidade === "lote-tempo");
    expect(dez.tempo.casos).toBe(10);
    expect(dez.tempo.mediana).toBeCloseTo(330, 9);
    expect(dez.tempo.p90).toBeCloseTo(546, 9);
    expect(dez.tempo.p99).toBeCloseTo(594.6, 9);
    expect(dez.tempo.maior).toBe(600);
    // lote-nove: 60 a 540 s, nove casos. Mediana na posição 4 -> 300; sem p90 nem p99 (menos de dez); maior 540
    const nove = lista.find((r: any) => r.especialidade === "lote-nove");
    expect(nove.tempo).toEqual({ casos: 9, mediana: 300, p90: null, p99: null, maior: 540 });
    // a linha com uma só chamada de modelo não tem trabalho medido: null, nunca zero (a linha de sub-worker da AG-1)
    expect(linha("programador-aurora", "sub-worker").tempo).toBeNull();
  });

  test("AG-8 (B-9, B-10): total igual ao do FinOps no mesmo período e factory; fora do período e de outra factory, nada entra", () => {
    pronto();
    const soma = (campo: (r: any) => number | null) => rows.reduce((s: number, r: any) => s + (campo(r) ?? 0), 0);
    const db = openDb(banco, { readOnly: true });
    const fin = finops(db, { period: "intervalo", from: PERIODO.from, to: PERIODO.to, now: PERIODO.now }, () => DONA).total;
    // conta: execuções no período 1, 2, 3, 4, 5, 6, 8, 9 = 8 (a 7 está fora)
    expect(soma((r) => r.chamadas)).toBe(8);
    // chamadas de modelo: 2+2+1+1+1+2 = 9 (c1 a c8 e c10); entrada 100+200+10+20+7+1+4+3+50 = 395 (sem c9, que tem 999)
    expect(fin.calls).toBe(9);
    expect(soma((r) => r.chamadasModelo)).toBe(fin.calls);
    expect(soma((r) => r.tokens?.input ?? null)).toBe(395);
    expect(soma((r) => r.tokens?.input ?? null)).toBe(fin.tokens.input);
    expect(soma((r) => r.tokens?.output ?? null)).toBe(fin.tokens.output); // saída 154
    expect(soma((r) => r.tokens?.cacheRead ?? null)).toBe(fin.tokens.cacheRead); // leitura de cache 3300
    expect(soma((r) => r.nanoUsd)).toBeCloseTo(fin.nanoUsd!, 3);
    // a factory-a sozinha: a c10 (factory-b) sai, e a linha de Atendente Aurora fica com 1 execução e 1 chamada de modelo
    const daA = M.contaDosAgentes(db, { ...PERIODO, factory: "factory-a" }, APOIO);
    const finA = finops(db, { ...PERIODO, period: "intervalo", factory: "factory-a" }, () => DONA).total;
    db.close();
    expect(daA.find((r: any) => r.especialidade === "Atendente Aurora" && r.papel === "agente")).toMatchObject({ chamadas: 1, chamadasModelo: 1 });
    expect(daA.reduce((s: number, r: any) => s + r.chamadasModelo, 0)).toBe(8); // 9 - 1 (c10)
    expect(finA.calls).toBe(8);
    expect(daA.reduce((s: number, r: any) => s + (r.tokens?.input ?? 0), 0)).toBe(345); // 395 - 50 (c10)
  });

  test("AG-9 (B-11): a linha traz o que o filtro e o detalhe precisam: formas, descrição e origem do catálogo, projetos, factories e tarefas", () => {
    pronto();
    const p = linha("planejador-aurora", "supervisor");
    expect(p.formas).toEqual([{ nome: "agentspec:arquiteto:planejador-aurora", catalogo: "AgentSpec", chamadas: 1 }]);
    expect(p).toMatchObject({ descricao: "Planeja tarefas da loja (inventado)", origem: "agentspec", projetos: ["Loja Aurora"], factories: ["factory-a"] });
    // o atendente não está no catálogo: descrição e origem são null, e as duas factories aparecem
    const a = linha("Atendente Aurora", "agente");
    expect(a).toMatchObject({ descricao: null, origem: null, projetos: ["Padaria Sol"], factories: ["factory-a", "factory-b"] });
  });

  test("AG-10 (B-12): o catálogo sai de um arquivo com só nome, especialidade e fonte; sem arquivo, null e não lista vazia", () => {
    pronto();
    const arquivo = catalogoEmArquivo();
    const lido = M.lerCatalogo(arquivo);
    expect(lido?.map((e: any) => e.nome)).toEqual(["planejador-aurora", "programador-aurora", "revisor-nunca", "auditor-nunca"]);
    expect(Object.keys(lido![0]!).sort()).toEqual(["especialidade", "fonte", "nome"]);
    expect(M.lerCatalogo(join(DIR, "nao-existe.jsonl"))).toBeNull();
  });

  test("AG-11 (B-1): o prefixo de catálogo sai do nome; nome sem o padrão fica como está", () => {
    pronto();
    expect(M.nomeBase("agentspec:arquiteto:planejador-aurora")).toBe("planejador-aurora");
    expect(M.nomeBase("programador-aurora")).toBe("programador-aurora");
    expect(M.nomeBase("a:b")).toBe("a:b");
  });

  test("AG-12 (B-14): a ordem é a de LINHAS (chamadas do maior para o menor, nomeados antes dos sem especialidade, catálogo nunca chamado por último)", () => {
    pronto();
    expect(rows.map((r) => [r.especialidade, r.papel])).toEqual(LINHAS.map(([e, p]) => [e, p]));
  });
});

describe("rota GET /api/agentes (B-13)", () => {
  test("AR-1: devolve as linhas do período com o catálogo lido", async () => {
    pronto();
    process.env.OBS_DB = banco;
    process.env.OBS_FACTORIES = join(DIR, "sem-factories.yaml"); // sem declaração: a rota não lê o ~/fabrica do dono
    process.env.OBS_AGENTES = catalogoEmArquivo();
    const { GET } = await import("../../src/app/api/agentes/route");
    const res = await GET(new Request("http://127.0.0.1:4317/api/agentes?period=intervalo&from=2026-12-01&to=2026-12-31"));
    const corpo: any = await res.json();
    expect(corpo.catalogoLido).toBe(true);
    expect(corpo.rows.map((r: any) => [r.especialidade, r.papel, r.chamadas])).toEqual(LINHAS.map(([e, p, x]) => [e, p, x]));
  });

  test("AR-2: período que não existe é 400, como no FinOps", async () => {
    pronto();
    process.env.OBS_DB = banco;
    process.env.OBS_FACTORIES = join(DIR, "sem-factories.yaml"); // sem declaração: a rota não lê o ~/fabrica do dono
    const { GET } = await import("../../src/app/api/agentes/route");
    const res = await GET(new Request("http://127.0.0.1:4317/api/agentes?period=ano"));
    expect(res.status).toBe(400);
  });
});
