// T345 bots-dados: a conta dos bots no servidor (src/server/bots.ts) e a rota GET /api/bots.
// Dados inventados (Balcão Aurora, Estoque Sol, Vitrine Parada, Loja Aurora, Padaria Sol). Nenhum banco, bot ou projeto real.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test, vi } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { calls } from "../../src/server/metrics";
// o módulo novo: se ainda não existe, cada teste cai com a razão (e não o arquivo inteiro)
let falta: string | null = null;
const M: any = await import("../../src/server/bots").catch((e) => {
  falta = `src/server/bots.ts não carrega: ${String(e?.message ?? e).split("\n")[0]}`;
  return {};
});
const pronto = () => {
  if (falta) throw new Error(falta);
};

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  let db: any;
  return { ...real, reply: (make: any) => Response.json(make((db ??= abre(process.env.OBS_DB!)))) };
});

const DIR = mkdtempSync(join(tmpdir(), "t345-bots-"));
afterAll(() => rmSync(DIR, { recursive: true, force: true }));

const PERIODO = { period: "intervalo" as const, from: "2026-12-01", to: "2026-12-31", now: new Date("2026-12-25T12:00:00.000Z") };
const FRASE = "FRASE-DE-CONVERSA-AURORA";

// execuções 1, 2, 3, 5 e 6 na factory-a; 9 na factory-b; a 4 sem factory e sem projeto declarado
const DONA = new Map<number, string>([[1, "factory-a"], [2, "factory-a"], [3, "factory-a"], [5, "factory-a"], [6, "factory-a"], [9, "factory-b"]]);
const PROJETOS = new Map<number, string>([
  [1, "bot balcao"], [2, "bot balcao"], [3, "Loja Aurora"], [5, "Loja Aurora"], [6, "bot estoque"], [7, "bot balcao"], [8, "Loja Aurora"], [9, "bot estoque"],
]);
const tarefa = (numero: number, bot: string, atualizadaEm: string, despachos: number) => ({
  numero, bot, titulo: `Loja Aurora: tarefa ${numero}`, estado: "in_progress", criadaEm: "2026-11-01T10:00:00.000Z", atualizadaEm,
  despachos: Array.from({ length: despachos }, () => ({})),
  resumo: FRASE, pergunta: { text: FRASE, gist: FRASE }, espera: { text: FRASE, instante: null },
});
const TAREFAS = [tarefa(13, "Balcão Aurora", "2026-11-20T10:00:00.000Z", 1), tarefa(12, "Balcão Aurora", "2026-12-12T10:00:00.000Z", 2)];
const APOIO = { dona: DONA, projetos: PROJETOS, tarefas: TAREFAS };

/**
 * Sessões: 1 e 7 (fora do período) do Balcão; 2 é subagente da 1; 6 e 9 do Estoque; 3 e 4 chamadas pelo Balcão (3 provada, 4 inferida);
 * 5 chamada pela 3 (provada) e pelo Estoque (inferida); 8 é uma conversa comum, de ninguém.
 */
function banco(comOrca = true): string {
  const path = join(DIR, `${Math.random().toString(36).slice(2)}.db`);
  const db = openDb(path);
  const run = db.raw.prepare(
    "INSERT INTO run (id, external_id, source, kind, role, name, title, project, parent_ext, billing, started_at, ended_at, inferred) VALUES (?, ?, 'claude-code', ?, ?, ?, ?, '', ?, 'unknown', ?, ?, 0)",
  );
  // o fim da sessão é `fim` (padrão: o próprio início, duração zero); `null` = a sessão não tem hora de fim
  const sessao = (id: number, kind: string, role: string | null, pai: string | null, inicio: string, fim: string | null = inicio) =>
    run.run(id, `ext-${id}`, kind, role, FRASE, FRASE, pai, inicio, fim);
  sessao(1, "bot", "Balcão Aurora", null, "2026-12-10T10:00:00.000Z", "2026-12-10T10:40:00.000Z");
  sessao(2, "subagent", null, "ext-1", "2026-12-10T10:05:00.000Z");
  sessao(3, "main", null, null, "2026-12-10T10:06:00.000Z");
  sessao(4, "main", null, null, "2026-12-10T10:07:00.000Z");
  sessao(5, "main", null, null, "2026-12-10T10:08:00.000Z");
  sessao(6, "bot", "Estoque Sol", null, "2026-12-11T09:00:00.000Z", "2026-12-11T09:20:00.000Z");
  sessao(7, "bot", "Balcão Aurora", null, "2026-11-05T10:00:00.000Z");
  sessao(8, "main", null, null, "2026-12-11T12:00:00.000Z");
  sessao(9, "bot", "Estoque Sol", null, "2026-12-12T09:00:00.000Z", null);
  const aresta = db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'teste', ?, 'teste')");
  for (const [de, para, inferida] of [[1, 2, 0], [1, 3, 0], [1, 4, 1], [3, 5, 0], [6, 5, 1]]) aresta.run(de!, para!, inferida!);
  const uso = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', ?, ?, ?, 0, 0, ?, 'teste.jsonl', 1, '2026-12-25T00:00:00.000Z', '[]')",
  );
  (
    [
      [1, "2026-12-10T10:01:00.000Z", "claude-opus-5-6", 100, 50, 1000],
      [1, "2026-12-10T10:02:00.000Z", "modelo-sem-preco", 7, 3, 0],
      [2, "2026-12-10T10:30:00.000Z", "claude-haiku-5-5", 10, 5, 100],
      [3, "2026-12-10T10:09:00.000Z", "claude-haiku-5-5", 20, 10, 200],
      [4, "2026-12-10T10:10:00.000Z", "claude-sonnet-5-6", 30, 15, 0],
      [5, "2026-12-10T10:11:00.000Z", "claude-haiku-5-5", 40, 20, 0],
      [6, "2026-12-11T09:01:00.000Z", "claude-haiku-5-5", 1, 1, 0],
      [7, "2026-11-05T10:01:00.000Z", "claude-haiku-5-5", 999, 999, 0],
      [8, "2026-12-11T12:01:00.000Z", "claude-haiku-5-5", 500, 500, 0],
      [9, "2026-12-12T09:01:00.000Z", "claude-haiku-5-5", 2, 2, 0],
    ] as const
  ).forEach(([r, ts, modelo, entrada, saida, cache], i) => uso.run(`msg-${i}`, r, ts, modelo, entrada, saida, cache));
  const evento = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, ?, ?, ?, 'teste.jsonl', 1, '2026-12-25T00:00:00.000Z', ?)");
  (
    [
      [1, "2026-12-10T10:01:00.000Z", "tool_call", "Bash"],
      [1, "2026-12-10T10:02:00.000Z", "tool_call", "Bash"],
      [1, "2026-12-10T10:02:00.000Z", "tool_result", null],
      [1, "2026-12-10T10:00:00.000Z", "message", "user"],
      [2, "2026-12-10T10:31:00.000Z", "tool_call", "Read"],
      [3, "2026-12-10T10:09:00.000Z", "tool_call", "Bash"],
      [7, "2026-11-05T10:01:00.000Z", "tool_call", "Bash"],
    ] as const
  ).forEach(([r, ts, tipo, nome], i) => evento.run(r, ts, tipo, nome, FRASE, `k-${i}`));
  if (comOrca)
    db.raw.prepare("INSERT OR REPLACE INTO meta VALUES ('orca', ?)").run(
      JSON.stringify({ chats: {}, worktrees: [], bots: { b1: "Balcão Aurora", b2: "Estoque Sol", b3: "Vitrine Parada" } }),
    );
  db.close();
  return path;
}

function conta(extra: Record<string, unknown> = {}, comOrca = true): any {
  pronto();
  const db: Db = openDb(banco(comOrca), { readOnly: true }); // só leitura: se a conta gravar algo, o SQLite recusa
  try {
    return M.contaDosBots(db, { ...PERIODO, ...extra }, APOIO);
  } finally {
    db.close();
  }
}
const linha = (r: any, nome: string) => r.linhas.find((l: any) => l.nome === nome);
/** o custo pelo mesmo `calls` do FinOps, só das execuções pedidas */
function custo(...ids: number[]): number {
  const db = openDb(banco(), { readOnly: true });
  const soma = calls(db, `run_id IN (${ids.join(",")})`).reduce((t, c) => t + (c.nanoUsd ?? 0), 0);
  db.close();
  return soma;
}

describe("conta dos bots", () => {
  test("BT-1 o gasto próprio soma as sessões do bot e os subagentes delas, no período", () => {
    const b = linha(conta(), "Balcão Aurora");
    // sessões: só a 1 (a 2 é subagente; a 7 é de novembro). Chamadas: duas da 1 e uma da 2
    expect(b.proprio).toMatchObject({ sessoes: 1, chamadasModelo: 3, semPreco: 1 });
    // entrada 100 + 7 + 10 = 117; saída 50 + 3 + 5 = 58; leitura de cache 1000 + 100 = 1100
    expect(b.proprio.tokens).toEqual({ input: 117, output: 58, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 1100 });
    expect(b.proprio.nanoUsd).toBeGreaterThan(0);
    expect(b.proprio.nanoUsd).toBe(custo(1, 2));
    expect(b.ultimaVez).toBe("2026-12-10T10:30:00.000Z");
  });

  test("BT-2 o que o bot chamou fica à parte, com a parte inferida contada", () => {
    const r = conta();
    const b = linha(r, "Balcão Aurora");
    // 3, 4 e 5: entrada 20 + 30 + 40 = 90; saída 10 + 15 + 20 = 45; só a 4 não tem caminho provado
    expect(b.chamou).toMatchObject({ sessoes: 3, chamadasModelo: 3, semPreco: 0, inferidas: 1 });
    expect(b.chamou.tokens).toMatchObject({ input: 90, output: 45, cacheRead: 200 });
    expect(b.chamou.nanoUsd).toBe(custo(3, 4, 5));
    // o Estoque só chegou na 5, por aresta inferida
    expect(linha(r, "Estoque Sol").chamou).toMatchObject({ sessoes: 1, inferidas: 1 });
    expect(linha(r, "Estoque Sol").chamou.tokens).toMatchObject({ input: 40 });
  });

  test("BT-3 o total não conta duas vezes a execução que dois bots alcançam", () => {
    const { total } = conta();
    // próprio: Balcão (1) + Estoque (6 e 9) = 3 sessões; chamadas 3 + 2 = 5; entrada 117 + 1 + 2 = 120; saída 58 + 1 + 2 = 61
    expect(total.proprio).toMatchObject({ sessoes: 3, chamadasModelo: 5 });
    expect(total.proprio.tokens).toMatchObject({ input: 120, output: 61 });
    // chamado: 3, 4 e 5, a 5 uma vez só; ela é provada pelo caminho do Balcão, então só a 4 é inferida
    expect(total.chamou).toMatchObject({ sessoes: 3, inferidas: 1 });
    expect(total.chamou.tokens).toMatchObject({ input: 90, output: 45 });
  });

  test("BT-4 por modelo: chamadas, tokens e custo do gasto próprio, do maior custo para o menor; sem preço fica sem custo, no fim", () => {
    const { modelos } = linha(conta(), "Balcão Aurora");
    // o opus custa mais que o haiku (da subagente 2); o modelo sem preço vai por último, mesmo com a mesma chamada
    expect(modelos.map((m: any) => [m.modelo, m.chamadas, m.tokens.input, m.semPreco])).toEqual([
      ["claude-opus-5-6", 1, 100, 0],
      ["claude-haiku-5-5", 1, 10, 0],
      ["modelo-sem-preco", 1, 7, 1],
    ]);
    expect(modelos[0].nanoUsd).toBeGreaterThan(modelos[1].nanoUsd);
    expect(modelos[2].nanoUsd).toBeNull();
  });

  test("BT-5 onde: os projetos dos agentes chamados direto, separando provado de inferido; sem projeto, fica fora (BT-14)", () => {
    const r = conta();
    // a 2 (subagente) não é agente chamado em outro lugar; a 5 é chamada pela 3, não direto pelo Balcão; a 4 não tem projeto
    expect(linha(r, "Balcão Aurora").onde).toEqual([{ projeto: "Loja Aurora", agentes: 1, provados: 1, inferidos: 0 }]);
    expect(linha(r, "Estoque Sol").onde).toEqual([{ projeto: "Loja Aurora", agentes: 1, provados: 0, inferidos: 1 }]);
  });

  test("BT-6 como: ferramentas das sessões do bot e tarefas dele no período", () => {
    const b = linha(conta(), "Balcão Aurora");
    // Bash 2 (a da 3 é do chamado, a da 7 é de novembro; o resultado não conta) e Read 1 (subagente)
    expect(b.ferramentas).toEqual([{ nome: "Bash", chamadas: 2 }, { nome: "Read", chamadas: 1 }]);
    // a 13 foi mexida pela última vez em novembro
    expect(b.tarefas).toEqual([{ numero: 12, titulo: "Loja Aurora: tarefa 12", estado: "in_progress", despachos: 2 }]);
  });

  test("BT-7 bot do cadastro sem nada no período: aparece sem dado, nunca com custo zero", () => {
    const r = conta();
    expect(linha(r, "Vitrine Parada")).toEqual({
      nome: "Vitrine Parada",
      proprio: { sessoes: 0, chamadasModelo: 0, tokens: null, nanoUsd: null, semPreco: 0 },
      chamou: { sessoes: 0, chamadasModelo: 0, tokens: null, nanoUsd: null, semPreco: 0, inferidas: 0 },
      modelos: [], ultimaVez: null, onde: [], ferramentas: [], tarefas: [],
      duracao: null, semFim: 0, semProjeto: 0, recentes: [],
    });
    expect(r.orcaLido).toBe(true);
    // maior custo próprio primeiro; quem não tem custo, no fim
    expect(r.linhas.map((l: any) => l.nome)).toEqual(["Balcão Aurora", "Estoque Sol", "Vitrine Parada"]);
  });

  test("BT-8 sem leitura do Orca, valem os bots das sessões e a resposta diz que o cadastro falta", () => {
    const r = conta({}, false);
    expect(r.orcaLido).toBe(false);
    expect(r.linhas.map((l: any) => l.nome)).toEqual(["Balcão Aurora", "Estoque Sol"]);
  });

  test("BT-9 com factory, só entram as execuções dela e o bot parado sai", () => {
    const r = conta({ factory: "factory-a" });
    expect(r.linhas.map((l: any) => l.nome)).toEqual(["Balcão Aurora", "Estoque Sol"]);
    expect(linha(r, "Balcão Aurora").chamou).toMatchObject({ sessoes: 2, inferidas: 0 });
    expect(linha(r, "Balcão Aurora").chamou.tokens).toMatchObject({ input: 60 });
    expect(linha(r, "Balcão Aurora").onde).toEqual([{ projeto: "Loja Aurora", agentes: 1, provados: 1, inferidos: 0 }]);
    expect(linha(r, "Estoque Sol").proprio).toMatchObject({ sessoes: 1 });
    expect(r.total.proprio.tokens).toMatchObject({ input: 118 }); // 117 + 1
  });

  test("BT-10 nenhum texto de conversa sai na resposta", () => {
    expect(JSON.stringify(conta())).not.toContain(FRASE);
  });

  test("BT-12 duração: fim menos início de cada sessão própria; sem fim não entra e a conta diz quantas faltaram", () => {
    const r = conta();
    // Balcão: a 1 dura 40 min (a 2, subagente, não conta). Estoque: a 6 dura 20 min; a 9 não tem fim
    expect(linha(r, "Balcão Aurora").duracao).toEqual({ casos: 1, mediana: 2_400_000, p90: null, p99: null, maior: 2_400_000 });
    expect(linha(r, "Balcão Aurora").semFim).toBe(0);
    expect(linha(r, "Estoque Sol").duracao).toEqual({ casos: 1, mediana: 1_200_000, p90: null, p99: null, maior: 1_200_000 });
    expect(linha(r, "Estoque Sol").semFim).toBe(1);
    expect(linha(r, "Vitrine Parada").duracao).toBeNull();
  });

  test("BT-13 últimas sessões: a mais nova primeiro, com os subagentes da sessão; sem chamada, custo e modelo sem dado", () => {
    const r = conta();
    // a 1 e a 2 (subagente): modelo do primeiro de "Por modelo" (opus, o de maior custo); três modelos distintos; custo = o do bot inteiro aqui
    expect(linha(r, "Balcão Aurora").recentes).toEqual([
      { inicio: "2026-12-10T10:00:00.000Z", duracaoMs: 2_400_000, modelo: "claude-opus-5-6", modelos: 3, nanoUsd: custo(1, 2), semPreco: 1 },
    ]);
    // a 9 (sem fim, com chamada de haiku) vem antes da 6 (20 min); a 7 é de novembro e não entra
    const estoque = linha(r, "Estoque Sol").recentes;
    expect(estoque.map((s: any) => s.inicio)).toEqual(["2026-12-12T09:00:00.000Z", "2026-12-11T09:00:00.000Z"]);
    expect(estoque[0]).toMatchObject({ duracaoMs: null, modelo: "claude-haiku-5-5", modelos: 1 });
    expect(estoque[1]).toMatchObject({ duracaoMs: 1_200_000, modelo: "claude-haiku-5-5", modelos: 1, nanoUsd: custo(6), semPreco: 0 });
    // a sessão da Vitrine não existe: lista vazia, nunca zero
    expect(linha(r, "Vitrine Parada").recentes).toEqual([]);
  });

  test("BT-14 agente sem projeto declarado: conta à parte (semProjeto), fora da lista de projetos", () => {
    const r = conta();
    // a 4 é chamada direta do Balcão e não tem projeto no registro; a 5 (do Estoque) tem projeto, por aresta inferida
    expect(linha(r, "Balcão Aurora").semProjeto).toBe(1);
    expect(linha(r, "Estoque Sol").semProjeto).toBe(0);
  });
});

describe("rota GET /api/bots", () => {
  test("BT-11 devolve a conta e recusa período inválido", async () => {
    pronto();
    process.env.OBS_DB = banco();
    process.env.OBS_AGILE = join(DIR, "agile");
    process.env.OBS_FACTORIES = join(DIR, "nao-existe.yaml");
    const { GET } = await import("../../src/app/api/bots/route");
    const pede = (q: string) => GET(new Request(`http://127.0.0.1:4317/api/bots?${q}`));
    const res = await pede("period=intervalo&from=2026-12-01&to=2026-12-31");
    expect(res.status).toBe(200);
    const corpo = await res.json();
    expect(corpo.linhas.map((l: any) => l.nome)).toEqual(["Balcão Aurora", "Estoque Sol", "Vitrine Parada"]);
    expect(corpo.total.proprio.sessoes).toBe(3);
    expect(JSON.stringify(corpo)).not.toContain(FRASE);
    expect((await pede("period=seculo")).status).toBe(400);
    expect((await pede("period=intervalo")).status).toBe(400);
  });
});
