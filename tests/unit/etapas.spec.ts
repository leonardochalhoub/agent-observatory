// F58 desempenho-etapas: as etapas XS e S de cada tarefa, do medidor, ligadas pela sessão. Tudo inventado (Horta, Padaria).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { etapasPorTarefa } from "../../src/server/etapas";
import { tmp } from "./helpers";

const hora = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 20, h, m)).toISOString();
const despacho = (ref: string, de: number, ate: number | null, latest: string | null = null) => ({
  ref, latest, title: "", state: "completed", startedAt: hora(de), settledAt: ate === null ? null : hora(ate), pr: null,
});
const item = (number: number, ...dispatches: ReturnType<typeof despacho>[]) => ({
  uid: `u${number}`, number, title: `Horta ${number}`, description: null, status: "done", bot: "bot-a", createdAt: hora(8), updatedAt: hora(20), dispatches,
});

/** linha do medidor: folha, sessão da SUPERVISORA, início e fim em [hora, minuto] */
const linha = (folha: string, sessao: string | null, de: [number, number], ate: [number, number], mais: Record<string, unknown> = {}) => ({
  task: folha.toLowerCase(), task_id: folha, titulo: `Folha ${folha}`, size: "XS", accepted: true,
  started_at: hora(...de), ended_at: hora(...ate), ciclo_s: (Date.parse(hora(...ate)) - Date.parse(hora(...de))) / 1000,
  ...(sessao ? { supervisor_sessao: { claude: sessao } } : {}), ...mais,
});

interface Cena {
  items?: ReturnType<typeof item>[];
  /** sessão → id do despacho no 1º pedido (null = sessão sem despacho) */
  sessoes?: Record<string, string | null>;
  arestas?: [string, string][];
  /** um registro por pasta: repositório principal, `nome@principal` para um worktree, ou `nome!` para uma cópia sem git */
  registros?: Record<string, unknown[]>;
  sumidos?: string[];
}

function cena({ items, sessoes = {}, arestas = [], registros = {}, sumidos = [] }: Cena) {
  const raiz = tmp();
  const db = openDb(join(raiz, "obs.db"));
  if (items) db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items }));
  const id = new Map<string, number>();
  for (const [sessao, ctx] of Object.entries(sessoes)) {
    const n = Number(db.raw.prepare("INSERT INTO run (external_id, source) VALUES (?, 'claude-code')").run(sessao).lastInsertRowid);
    id.set(sessao, n);
    const pedido = ctx ? `You are working inside Orca. You are a dispatched worker.\n--task-id task_1 --dispatch-id ${ctx}` : "pedido solto";
    db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'message', 'user', ?, 'x', 1, ?, ?)").run(n, hora(9), pedido, hora(9), `k-${sessao}`);
  }
  for (const [de, para] of arestas) db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'teste', 0, 'fabrica')").run(id.get(de)!, id.get(para)!);
  for (const [nome, linhas] of Object.entries(registros)) {
    const semGit = nome.endsWith("!");
    const [pasta, principal] = nome.replace("!", "").split("@") as [string, string | undefined];
    const dir = join(raiz, pasta);
    mkdirSync(join(dir, "factory"), { recursive: true });
    if (principal) {
      mkdirSync(join(raiz, principal, ".git", "worktrees", pasta), { recursive: true });
      writeFileSync(join(dir, ".git"), `gitdir: ${join(raiz, principal, ".git", "worktrees", pasta)}\n`);
    } else if (!semGit) mkdirSync(join(dir, ".git"), { recursive: true });
    const arquivo = join(dir, "factory", "runs.jsonl");
    if (!sumidos.includes(nome)) writeFileSync(arquivo, linhas.map((l) => (typeof l === "string" ? l : JSON.stringify(l)) + "\n").join(""));
    db.raw.prepare(`INSERT INTO cursor (path, "offset", line, state, updated_at) VALUES (?, 0, 0, '{}', ?)`).run(arquivo, hora(9));
  }
  return db;
}

const folhas = (m: ReturnType<typeof etapasPorTarefa>) => Object.fromEntries([...m].map(([n, l]) => [n, l.map((e) => e.folha)]));

describe("etapasPorTarefa", () => {
  test("E-1 a etapa sai com todos os campos, na tarefa da SUPERVISORA", () => {
    const db = cena({
      items: [item(7, despacho("ctx_a1", 9, 12))],
      sessoes: { sup: "ctx_a1" },
      registros: { horta: [linha("T-20261220-canteiro", "sup", [10, 0], [10, 12], { size: "S", accepted: false })] },
    });
    expect(etapasPorTarefa(db).get(7)).toEqual([
      { folha: "T-20261220-canteiro", titulo: "Folha T-20261220-canteiro", tamanho: "S", minutos: 12, aceita: false, inicio: hora(10), fim: hora(10, 12), ciclo: 1, recusa: "preparo" },
    ]);
  });

  test("E-2 linha antiga, sem task_id nem título, ligada pela sessão do executor", () => {
    const db = cena({
      items: [item(7, despacho("ctx_a1", 9, 12))],
      sessoes: { sup: "ctx_a1", exec: null },
      arestas: [["sup", "exec"]],
      registros: { horta: [{ task: "regador", size: "XS", accepted: true, ts: hora(10, 5), wall_s: 300, executores: [{ sessao: "exec" }] }] },
    });
    expect(etapasPorTarefa(db).get(7)).toEqual([
      { folha: "regador", titulo: "regador", tamanho: "XS", minutos: 5, aceita: true, inicio: hora(10), fim: hora(10, 5), ciclo: 1, recusa: null },
    ]);
  });

  test("E-3 o ciclo repetido em dois worktrees conta uma vez, com a linha mais nova; cópia sem git não soma; outro projeto não se funde", () => {
    const velha = linha("T-20261220-muda", "sup", [10, 0], [10, 8], { accepted: false });
    const nova = linha("T-20261220-muda", "sup", [10, 0], [10, 9]);
    const segunda = linha("T-20261220-muda", "sup", [11, 0], [11, 4]);
    const db = cena({
      items: [item(7, despacho("ctx_a1", 9, 12))],
      sessoes: { sup: "ctx_a1" },
      registros: { "previa!": [velha, segunda], horta: [velha], "horta-wt@horta": [nova, segunda], padaria: [linha("T-20261220-muda", "sup", [10, 0], [10, 3])] },
    });
    const etapas = etapasPorTarefa(db).get(7)!;
    expect(etapas.map((e) => [e.minutos, e.aceita, e.ciclo]).sort()).toEqual([[3, true, 1], [4, true, 2], [9, true, 1]]);
  });

  test("E-4 as etapas vêm em ordem de início, o ciclo conta por folha e a recusa diz o motivo", () => {
    const db = cena({
      items: [item(7, despacho("ctx_a1", 9, 14))],
      sessoes: { sup: "ctx_a1" },
      registros: {
        horta: [
          linha("T-20261220-b", "sup", [11, 0], [11, 5], { accepted: false, verify: "UNPROVEN" }),
          linha("T-20261220-a", "sup", [10, 0], [10, 5], { accepted: false, verify: "REFUTED" }),
          linha("T-20261220-a", "sup", [12, 0], [12, 5], { accepted: false, state: "EXHAUSTED" }),
          linha("T-20261220-c", "sup", [13, 0], [13, 5], { verify: "REFUTED" }),
        ],
      },
    });
    expect(etapasPorTarefa(db).get(7)!.map((e) => [e.folha, e.ciclo, e.recusa])).toEqual([
      ["T-20261220-a", 1, "codigo"], ["T-20261220-b", 1, "preparo"], ["T-20261220-a", 2, "codigo"], ["T-20261220-c", 1, null],
    ]);
  });

  test("E-5 sessão que serviu duas tarefas: vale o despacho aberto quando a folha começou", () => {
    const db = cena({
      items: [item(7, despacho("ctx_a1", 9, 11)), item(8, despacho("ctx_b2", 12, null, "ctx_a1"))],
      sessoes: { sup: "ctx_a1" },
      registros: {
        horta: [linha("T-20261220-cedo", "sup", [10, 0], [10, 5]), linha("T-20261220-tarde", "sup", [13, 0], [13, 5]), linha("T-20261220-fora", "sup", [11, 30], [11, 35])],
      },
    });
    expect(folhas(etapasPorTarefa(db))).toEqual({ 7: ["T-20261220-cedo"], 8: ["T-20261220-tarde"] });
  });

  test("E-6 dois itens no mesmo despacho: o mais novo; no empate, o número maior", () => {
    const registros = { horta: [linha("T-20261220-estufa", "sup", [10, 0], [10, 5])] };
    const sessoes = { sup: "ctx_a1" };
    const empate = cena({ items: [item(9, despacho("ctx_a1", 9, 12)), item(8, despacho("ctx_a1", 9, 12))], sessoes, registros });
    expect(folhas(etapasPorTarefa(empate))).toEqual({ 9: ["T-20261220-estufa"] });
    const novo = cena({ items: [item(9, despacho("ctx_a1", 8, 12)), item(8, despacho("ctx_a1", 9, 12))], sessoes, registros });
    expect(folhas(etapasPorTarefa(novo))).toEqual({ 8: ["T-20261220-estufa"] });
  });

  test("E-7 o alcance não entra em outra SUPERVISORA; executor de duas vai pelo despacho aberto, ou fica de fora", () => {
    const doExecutor = (folha: string, h: number) => linha(folha, null, [h, 0], [h, 5], { executores: [{ sessao: "exec" }] });
    const db = cena({
      items: [item(7, despacho("ctx_a1", 9, 11)), item(8, despacho("ctx_b2", 10, null))],
      sessoes: { sa: "ctx_a1", sb: "ctx_b2", exec: null, "exec-b": null },
      arestas: [["sa", "sb"], ["sa", "exec"], ["sb", "exec"], ["sb", "exec-b"]],
      registros: { horta: [linha("T-20261220-sb", "sb", [10, 30], [10, 35]), doExecutor("T-20261220-so-a", 9), doExecutor("T-20261220-as-duas", 10), doExecutor("T-20261220-so-b", 13), linha("T-20261220-de-b", null, [10, 40], [10, 45], { executores: [{ sessao: "exec-b" }] })] },
    });
    expect(folhas(etapasPorTarefa(db))).toEqual({ 7: ["T-20261220-so-a"], 8: ["T-20261220-sb", "T-20261220-de-b", "T-20261220-so-b"] });
  });

  test("E-8 o que não serve fica de fora sem tirar o resto; sem Orca, nada", () => {
    const registros = {
      horta: [
        "{ quebrada",
        linha("T-20261220-media", "sup", [10, 0], [10, 5], { size: "M" }),
        linha("T-20261220-sem-hora", "sup", [10, 0], [10, 5], { started_at: undefined, ended_at: undefined }),
        linha("T-20261220-solta", null, [10, 0], [10, 5]),
        linha("T-20261220-boa", "sup", [10, 10], [10, 15]),
      ],
      sumida: [],
    };
    const base = { sessoes: { sup: "ctx_a1" }, registros, sumidos: ["sumida"] };
    expect(folhas(etapasPorTarefa(cena({ ...base, items: [item(7, despacho("ctx_a1", 9, 12))] })))).toEqual({ 7: ["T-20261220-boa"] });
    expect(etapasPorTarefa(cena(base)).size).toBe(0);
  });
});
