import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import * as metrics from "../../src/server/metrics";
import { tarefasDoOrca } from "../../src/server/tarefas";
import { config, ingest, tmp, writeLines, userRow, asstRow } from "./helpers";

const when = (n: number) => new Date(Date.UTC(2026, 11, 20, 10, 0, n)).toISOString();
const pedido = (dispatch = true, ref = "ctx_a10") => `You are working inside Orca. You are a dispatched worker.\n... --task-id task_1${dispatch ? ` --dispatch-id ${ref}` : ""}`;

function orcaStub(dir: string): string {
  const path = join(dir, "orca");
  const item = {
    uid: "u-sintetico", number: 7, owner: { botId: "id-bot-sintetico", name: "bot-sintetico" },
    title: "Tarefa sintética", description: "Resumo sintético", doneMeans: "feito", status: "planned",
    links: [
      { kind: "dispatch", ref: "ctx_a10", latest: null, title: "Despacho sintético", state: "working", agent: "claude", host: null, startedAt: 1, settledAt: null, report: null, reason: null, pr: null },
      { kind: "dispatch", ref: "ctx_b20", latest: null, title: "Outro despacho sintético", state: "working", agent: "claude", host: null, startedAt: 2, settledAt: null, report: null, reason: null, pr: null },
    ],
    createdAt: 1, updatedAt: 2, lastActivityAt: 2, closedAt: null,
  };
  writeFileSync(path, `#!/usr/bin/env node
const a = process.argv.slice(2);
const arg = (k) => { const i = a.indexOf(k); return i < 0 ? undefined : a[i + 1]; };
let result;
if (a[0] === "worktree") result = { worktrees: [] };
else if (a[1] === "item") result = { botName: arg("--bot"), items: arg("--bot") === "bot-sintetico" ? [${JSON.stringify(item)}] : [] };
else if (a[1] === "list") result = { bots: [{ id: "id-bot-sintetico", name: "bot-sintetico" }] };
else result = { chats: [] };
console.log(JSON.stringify({ ok: true, result }));
`);
  chmodSync(path, 0o755);
  return path;
}

type Transcript = { name: string; hasPedido: boolean; dispatch?: boolean };
async function cena(transcripts: Transcript[]) {
  const dir = tmp();
  for (const [i, t] of transcripts.entries()) {
    const rows = [
      ...(t.hasPedido ? [userRow(t.name, when(i + 1), pedido(t.dispatch !== false))] : []),
      asstRow(t.name, when(i + 2), `a${i + 1}`, "claude-sonnet-5-5", 1, 1),
    ];
    writeLines(`${dir}/claude/p/${t.name}.jsonl`, rows);
  }
  const configPath = config(dir, { orca_bin: orcaStub(dir) });
  const result = await ingest(configPath);
  return { dir, configPath, ...result };
}

/** Captura só a consulta feita pelo laço supervisorDe em tarefasDoOrca; outras contas podem chamar os mesmos exports. */
function espiaLaço() {
  const singular: unknown[][] = [];
  const lotesPrimeiros: unknown[][] = [];
  const primeiro = metrics.primeiroPedido;
  const primeiros = metrics.primeirosPedidos;
  const ehLaçoSupervisor = () => /\n\s+at tarefasDoOrca .*src\/server\/tarefas\.ts:\d+/.test(new Error().stack ?? "");
  vi.spyOn(metrics, "primeiroPedido").mockImplementation((...args) => {
    const pedidos = primeiro(...args);
    if (ehLaçoSupervisor()) {
      singular.push(args);
    }
    return pedidos;
  });
  vi.spyOn(metrics, "primeirosPedidos").mockImplementation((...args) => {
    const pedidos = primeiros(...args);
    if (ehLaçoSupervisor()) {
      lotesPrimeiros.push(args);
    }
    return pedidos;
  });
  return { singular, lotesPrimeiros };
}

const runIds = (db: any) => (db.raw.prepare("SELECT id FROM run ORDER BY id").all() as { id: number }[]).map((x) => x.id);
const association = (db: any) => tarefasDoOrca(db)[0]?.despachos[0]?.execucoes ?? [];

describe("despacho lembrado", () => {
  test("B-1 a segunda chamada não consulta ids conhecidos", async () => {
    const { db } = await cena([{ name: "sessao", hasPedido: true }]);
    const ids = runIds(db);
    const spy = espiaLaço();
    try {
      expect(association(db)).toEqual(ids); // a chamada medida prova a ligação e preenche o cache
      tarefasDoOrca(db);
      expect(spy.singular).toHaveLength(0);
      expect(spy.lotesPrimeiros.map(([, consultados]) => consultados)).toEqual([ids, []]);
    } finally { vi.restoreAllMocks(); }
  });

  test("B-2 após aquecer uma conexão, três execuções novas consultam só seus três ids", async () => {
    const a = await cena([{ name: "conhecida", hasPedido: true }]);
    const idsConhecidos = runIds(a.db);
    const spy = espiaLaço();
    try {
      expect(association(a.db)).toEqual(idsConhecidos); // aquece a conexão antes de acrescentar execuções
      for (const [i, name] of ["nova-1", "nova-2", "nova-3"].entries()) {
        writeLines(`${a.dir}/claude/p/${name}.jsonl`, [
          userRow(name, when(10 + i), pedido()),
          asstRow(name, when(20 + i), `novo-${i}`, "claude-sonnet-5-5", 1, 1),
        ]);
      }
      await ingest(a.configPath, a.dbPath);
      const idsTodos = runIds(a.db);
      const idsNovos = idsTodos.filter((id) => !idsConhecidos.includes(id));
      expect(idsNovos).toHaveLength(3);
      expect(idsNovos).toEqual([2, 3, 4]);
      expect(association(a.db)).toEqual([idsConhecidos[0]]); // os novos pedidos não roubam o menor id
      tarefasDoOrca(a.db);
      // Lotes de ids passados ao helper por tarefasDoOrca; [] é uma chamada sem ids, não uma leitura SQL.
      const lotes = spy.lotesPrimeiros.filter(([db]) => db === a.db).map(([, ids]) => ids as number[]);
      expect(lotes.map((ids) => ids.length)).toEqual([1, 3, 0]);
      expect(lotes).toEqual([idsConhecidos, idsNovos, []]);
    } finally { vi.restoreAllMocks(); }
  });

  test("B-3 pedido válido sem despacho é lembrado; execução sem pedido não é consultada outra vez até a fonte mudar", async () => {
    const { db } = await cena([
      { name: "sem-despacho", hasPedido: true, dispatch: false },
      { name: "sem-pedido", hasPedido: false },
    ]);
    const ids = runIds(db);
    const spy = espiaLaço();
    try {
      expect(association(db)).toEqual([]); // a chamada medida confirma que não inventa uma sessão
      tarefasDoOrca(db);
      expect(spy.singular).toHaveLength(0);
      expect(spy.lotesPrimeiros.map(([, consultados]) => consultados)).toEqual([ids, []]);
    } finally { vi.restoreAllMocks(); }
  });

  test("B-4 ingest liga o despacho ao menor id quando dois pedidos o mencionam", async () => {
    const { db } = await cena([
      { name: "primeira", hasPedido: true },
      { name: "segunda", hasPedido: true },
    ]);
    const ids = runIds(db);
    expect(ids).toHaveLength(2);
    expect(association(db)).toEqual([ids[0]]);
  });

  test("B-5 remoção e releitura size -1 atualizam a associação na conexão aquecida", async () => {
    const { db, dir, configPath, dbPath } = await cena([{ name: "sessao", hasPedido: true }]);
    const ids = runIds(db);
    expect(tarefasDoOrca(db)[0]?.despachos.find((d) => d.ref === "ctx_a10")?.execucoes).toEqual(ids); // aquece a conexão leitora
    db.raw.prepare("DELETE FROM event").run();
    db.raw.prepare("UPDATE cursor SET size = -1").run();
    writeLines(`${dir}/claude/p/sessao.jsonl`, [
      userRow("sessao", when(1), pedido(true, "ctx_b20")),
      asstRow("sessao", when(2), "a1", "claude-sonnet-5-5", 1, 1),
    ]);
    await ingest(configPath, dbPath);
    expect(runIds(db)).toEqual(ids); // a execução continua existindo com o mesmo id
    const tarefa = tarefasDoOrca(db)[0];
    expect(tarefa?.despachos.find((d) => d.ref === "ctx_a10")?.execucoes).toEqual([]);
    expect(tarefa?.despachos.find((d) => d.ref === "ctx_b20")?.execucoes).toEqual(ids);
  });

  test("B-6 execução sem pedido é consultada de novo quando a fonte muda, e liga o despacho do pedido que aparece", async () => {
    const { db, dir, configPath, dbPath } = await cena([{ name: "sem-pedido", hasPedido: false }]);
    const ids = runIds(db);
    const spy = espiaLaço();
    try {
      tarefasDoOrca(db); // a 1ª chamada consulta a execução sem pedido
      tarefasDoOrca(db); // a fonte não mudou: a segunda não consulta
      writeLines(`${dir}/claude/p/sem-pedido.jsonl`, [
        asstRow("sem-pedido", when(2), "a1", "claude-sonnet-5-5", 1, 1),
        asstRow("sem-pedido", when(3), "a2", "claude-sonnet-5-5", 1, 1),
        userRow("sem-pedido", when(4), pedido(true, "ctx_b20")),
      ]);
      await ingest(configPath, dbPath);
      const tarefa = tarefasDoOrca(db)[0]; // a fonte mudou: consulta de novo, uma vez, e liga o despacho do pedido novo
      expect(tarefa?.despachos.find((d) => d.ref === "ctx_b20")?.execucoes).toEqual(ids);
      tarefasDoOrca(db); // e lembra de novo
      const lotes = spy.lotesPrimeiros.filter(([d]) => d === db).map(([, consultados]) => consultados);
      expect(lotes).toEqual([ids, [], ids, []]);
    } finally { vi.restoreAllMocks(); }
  });
});
