// WORKER que entregou não lê "Sem resultado": o agente em segundo plano vale pelo aviso de fim, e o executor do laço,
// enquanto o código é conferido, lê "Em teste". Dados sintéticos, relógio fixo.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { openDb } from "../../src/server/db";
import { runTree } from "../../src/server/metrics";

const AGORA = Date.parse("2026-12-22T12:00:00Z");
const iso = (s: number) => new Date(AGORA - s * 1000).toISOString();
const dirs: string[] = [];
beforeAll(() => {
  process.env.OBS_NOW = "2026-12-22T12:00:00Z";
});
afterAll(() => {
  delete process.env.OBS_NOW;
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

interface Run { ext?: string; source?: string; kind?: string; cwd?: string; task?: string; toolUse?: string; outcome?: string | null; mtime?: number }

function banco() {
  const d = mkdtempSync(join(tmpdir(), "obs-entregou-"));
  dirs.push(d);
  const db = openDb(join(d, "obs.db"));
  let n = 0;
  const run = (o: Run = {}, pai?: number): number => {
    const id = Number(
      db.raw
        .prepare("INSERT INTO run (external_id, source, kind, cwd, task_id, tool_use_id, outcome, mtime, started_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(o.ext ?? `sessao-${++n}`, o.source ?? "claude-code", o.kind ?? "main", o.cwd ?? null, o.task ?? null, o.toolUse ?? null, o.outcome === undefined ? "done" : o.outcome, AGORA - (o.mtime ?? 3600) * 1000, iso(7200 - ++n)).lastInsertRowid,
    );
    db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', 1, 1, 'sint', 1, ?, '{}')").run(`m${id}`, id, iso(3600), iso(0));
    if (pai !== undefined) db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'sintetico', 0, 'sintetico')").run(pai, id);
    return id;
  };
  const evento = (runId: number, type: string, name: string | null, body: string, ref: string | null = null) =>
    db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, ref, src_path, src_line, read_at, key) VALUES (?, NULL, ?, ?, ?, ?, 'sint', 1, ?, ?)").run(runId, type, name, body, ref, iso(0), `k${++n}`);
  /** agente chamado em segundo plano: a resposta da chamada só diz que foi lançado */
  const lancado = (pai: number, nome: string, o: Run = {}) => {
    evento(pai, "tool_result", null, "Async agent launched successfully.", `toolu_${nome}`);
    return run({ ext: `sessao:agent-${nome}`, kind: "subagent", toolUse: `toolu_${nome}`, ...o }, pai);
  };
  const aviso = (pai: number, corpo: string, forma: "blob" | "user" = "blob") => evento(pai, forma === "blob" ? "context" : "message", forma, corpo);
  const despacho = (ref: string, state: string) => {
    db.raw.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify({ items: [{ number: 7, title: "Tarefa sintética", status: "in_progress", bot: "bot-a", dispatches: [{ ref, latest: null, title: "d", state, startedAt: null, settledAt: null }] }] }));
  };
  const supervisor = (ref: string, o: Run = {}) => {
    const id = run(o);
    evento(id, "message", "user", `You are working inside Orca. You are a dispatched worker.\n--dispatch-id ${ref}\n=== TASK ===\nfaça`);
    return id;
  };
  const executor = (pai: number, o: Run = {}) => run({ cwd: "/w/cvg-wt-a", task: "T-20261222-folha-111", ...o }, pai);
  const gate = (corpo: string) => evento(run({ source: "fabrica", kind: "fabrica_role", task: "T-20261222-folha", outcome: null }), "gate", "run", corpo);
  const estado = (raiz: number, id: number) => runTree(db, raiz).nodes.find((x) => x.id === id)!.estado;
  return { db, run, lancado, aviso, despacho, supervisor, executor, gate, estado };
}

const bloco = (nome: string, status: string, tarefa = nome) =>
  `<task-notification>\n<task-id>${tarefa}</task-id>\n<tool-use-id>toolu_${nome}</tool-use-id>\n<output-file>/tmp/saida/${tarefa}.output</output-file>\n<status>${status}</status>\n<summary>fim</summary>\n</task-notification>`;
const CONCLUIDO = { codigo: "concluido", texto: "Concluído" };
const ERRO = { codigo: "falhou", texto: "Com erro" };
const SEM = { codigo: "sem-resultado", texto: "Sem resultado" };
const EM_TESTE = { codigo: "esperando", texto: "Em teste", motivo: null };

describe("agente em segundo plano: o aviso de fim", () => {
  it("WE-1: completed é Concluído, como contexto ou como mensagem, com texto antes, vários blocos e o último cortado", () => {
    const b = banco();
    const pai = b.run();
    const [a, c, d] = ["a", "c", "d"].map((n) => b.lancado(pai, n)) as [number, number, number];
    b.aviso(pai, bloco("a", "completed"));
    b.aviso(pai, `chegou um aviso\n${bloco("c", "completed")}\n${bloco("d", "completed").split("<summary>")[0]}`, "user");
    for (const id of [a, c, d]) expect(b.estado(pai, id)).toMatchObject(CONCLUIDO);
  });
  it("WE-2: failed, stopped e killed são Com erro, mesmo com o turno cortado no meio e sem escrita há mais de 30 min", () => {
    const b = banco();
    const pai = b.run();
    const casos = ["failed", "stopped", "killed"].map((s) => [s, b.lancado(pai, s, { outcome: s === "failed" ? "done" : null })] as const);
    for (const [s] of casos) b.aviso(pai, bloco(s, s));
    for (const [s, id] of casos) expect(b.estado(pai, id), s).toMatchObject(ERRO);
  });
  it("WE-3: chamado de novo pela mesma conversa, vale o último aviso, achado pelo task-id", () => {
    const b = banco();
    const pai = b.run();
    const a = b.lancado(pai, "a");
    b.aviso(pai, bloco("a", "completed"));
    b.aviso(pai, bloco("segunda", "failed", "a"));
    expect(b.estado(pai, a)).toMatchObject(ERRO);
    b.aviso(pai, bloco("terceira", "completed", "a"));
    expect(b.estado(pai, a)).toMatchObject(CONCLUIDO);
  });
  it("WE-4: sem aviso, com status desconhecido, sem tool-use-id ou em outra conversa, continua como antes", () => {
    const b = banco();
    const pai = b.run();
    const outro = b.run();
    const [a, c, d, f] = ["a", "c", "d", "f"].map((n) => b.lancado(pai, n)) as [number, number, number, number];
    b.aviso(pai, bloco("c", "resultado"));
    b.aviso(pai, "o formato é <task-notification> com <status>completed</status>");
    b.aviso(outro, bloco("d", "completed"));
    b.aviso(pai, bloco("f", "constructor"));
    for (const id of [a, c, d, f]) expect(b.estado(pai, id)).toMatchObject(SEM);
  });
  it("WE-5: chamado de novo e escrevendo agora segue Em andamento, depois de completed e depois de failed", () => {
    const b = banco();
    const pai = b.run();
    for (const status of ["completed", "failed"]) {
      const id = b.lancado(pai, status, { outcome: null, mtime: 10 });
      b.aviso(pai, bloco(status, status));
      expect(b.estado(pai, id), status).toMatchObject({ codigo: "andamento" });
    }
  });
  it("WE-11: as marcas entre o tool-use-id e o status não atrapalham: com arquivo de saída, sem ele e com outra marca", () => {
    const b = banco();
    const pai = b.run();
    const cheio = bloco("a", "completed");
    const formas: [string, string][] = [["a", cheio], ["c", bloco("c", "completed").replace(/<output-file>.*<\/output-file>\n/, "")], ["d", bloco("d", "completed").replace("<status>", "<outra>x</outra>\n<status>")]];
    for (const [nome, corpo] of formas) {
      const id = b.lancado(pai, nome);
      b.aviso(pai, corpo);
      expect(b.estado(pai, id), corpo).toMatchObject(CONCLUIDO);
    }
  });
  it("WE-6: uma consulta de avisos para todos os pais, e nenhuma sem agente em segundo plano", () => {
    const b = banco();
    const raiz = b.run();
    const semPlano = b.run({}, raiz);
    const espiao = vi.spyOn(b.db.raw, "prepare");
    const consultas = () => espiao.mock.calls.filter(([sql]) => sql.includes("<task-notification>")).length;
    b.estado(raiz, semPlano);
    expect(consultas()).toBe(0);
    const meio = b.run({}, raiz);
    b.lancado(raiz, "a");
    b.lancado(meio, "c");
    b.estado(raiz, meio);
    expect(consultas()).toBe(1);
    espiao.mockRestore();
  });
});

describe("executor do laço: Em teste", () => {
  it("WE-7: sem a linha do aceite e com o SUPERVISOR trabalhando pelo despacho, lê Em teste", () => {
    const b = banco();
    b.despacho("ctx_aa", "working");
    const sup = b.supervisor("ctx_aa");
    const e = b.executor(sup);
    expect(b.estado(sup, e)).toMatchObject(EM_TESTE);
  });
  it("WE-8: com o SUPERVISOR encerrado continua Sem resultado; sem despacho, vale o turno aberto e recente", () => {
    for (const [state, sessao, quer] of [
      ["completed", {}, SEM],
      ["completed", { outcome: null, mtime: 10 }, SEM],
      [null, { outcome: null, mtime: 10 }, EM_TESTE],
      [null, {}, SEM],
    ] as const) {
      const b = banco();
      if (state) b.despacho("ctx_aa", state);
      const sup = state ? b.supervisor("ctx_aa", sessao) : b.run(sessao);
      const e = b.executor(sup);
      expect(b.estado(sup, e), `${state} ${JSON.stringify(sessao)}`).toMatchObject(quer);
    }
  });
  it("WE-9: a linha do aceite decide, e quem ainda escreve segue Em andamento", () => {
    for (const [corpo, saida, quer] of [
      ['{"accepted":true}', {}, CONCLUIDO],
      ['{"accepted":false}', {}, ERRO],
      [null, { outcome: null, mtime: 10 }, { codigo: "andamento" }],
    ] as const) {
      const b = banco();
      b.despacho("ctx_aa", "working");
      const sup = b.supervisor("ctx_aa");
      const e = b.executor(sup, saida);
      if (corpo) b.gate(corpo);
      expect(b.estado(sup, e)).toMatchObject(quer);
    }
  });
});

it("WE-10: a altura guardada do cartão da coluna aberta não vale para a largura dele", () => {
  const regra = /\.quadro-lista \.quadro-cartao \{([^}]*)\}/.exec(readFileSync(join(__dirname, "../../src/components/quadro.css"), "utf8"))?.[1] ?? "";
  expect(regra).toMatch(/contain-intrinsic-height:\s*auto 150px/);
  expect(regra).not.toContain("contain-intrinsic-size");
});
