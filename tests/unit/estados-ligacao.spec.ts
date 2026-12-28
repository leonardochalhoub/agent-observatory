// F18a folha 1: o estado verdadeiro de cada agente chega a runTree().nodes[].estado e à arquitetura da tarefa.
// Só fixtures sintéticas: banco temporário com linhas escritas à mão, relógio fixo (OBS_NOW), nenhum transcript real.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openDb } from "../../src/server/db";
import { runTree } from "../../src/server/metrics";
import { tarefaArquitetura } from "../../src/server/tarefas";

const AGORA = Date.parse("2026-12-22T12:00:00Z");
const seg = (s: number) => AGORA - s * 1000;
const MIN = 60;
const HORA = 3600;
const iso = (s: number) => new Date(seg(s)).toISOString();
const dirs: string[] = [];
beforeAll(() => {
  process.env.OBS_NOW = "2026-12-22T12:00:00Z";
});
afterAll(() => {
  delete process.env.OBS_NOW;
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

interface Run {
  nome: string;
  source?: string;
  kind?: string;
  role?: string | null;
  cwd?: string | null;
  task?: string | null;
  toolUse?: string | null;
  /** null = turno aberto */
  outcome?: string | null;
  /** segundos atrás; null = sem mtime */
  mtime?: number | null;
  fim?: number | null;
  inicio?: number;
  /** chamada em usage: o modelo já respondeu */
  chamada?: boolean;
}

function banco() {
  const d = mkdtempSync(join(tmpdir(), "obs-estados-"));
  dirs.push(d);
  const db = openDb(join(d, "obs.db"));
  let n = 0;
  const ins = db.raw.prepare(
    "INSERT INTO run (external_id, source, kind, role, name, cwd, task_id, tool_use_id, outcome, mtime, ended_at, started_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  const ev = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, ref, error, src_path, src_line, read_at, key) VALUES (?, ?, ?, ?, ?, ?, ?, 'sint', 1, ?, ?)");
  const us = db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', 1, 1, 'sint', 1, ?, '{}')");
  const ed = db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'sintetico', 0, 'sintetico')");
  const run = (o: Run, pai?: number): number => {
    const mtime = o.mtime === undefined ? 5 : o.mtime;
    const id = Number(
      ins.run(
        `${o.nome}-${++n}`, o.source ?? "claude-code", o.kind ?? "main", o.role ?? null, o.nome, o.cwd ?? null, o.task ?? null, o.toolUse ?? null,
        o.outcome === undefined ? "ended" : o.outcome, mtime === null ? null : seg(mtime), o.fim === undefined || o.fim === null ? null : iso(o.fim), iso(o.inicio ?? 7200 - n),
      ).lastInsertRowid,
    );
    if (o.chamada !== false && (o.source ?? "claude-code") !== "fabrica") us.run(`m${id}`, id, iso(60), iso(0));
    if (pai !== undefined) ed.run(pai, id);
    return id;
  };
  const evento = (runId: number, type: string, name: string | null, body: string, ref: string | null = null, error = 0) => ev.run(runId, iso(30), type, name, body, ref, error, iso(0), `k${++n}`);
  const orca = (itens: unknown[]) => db.raw.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify({ items: itens }));
  const veredito = (runId: number, v: string) => db.raw.prepare("INSERT INTO judgment (run_id, verdict) VALUES (?, ?)").run(runId, v);
  /** resultado da folha no registro da Fábrica: execução `fabrica` com o mesmo task_id, fora da árvore */
  const gate = (folha: string, corpo: string) => evento(run({ nome: "registro", source: "fabrica", kind: "fabrica_role", task: folha, outcome: null }), "gate", "run", corpo);
  const raiz = () => run({ nome: "raiz", mtime: 2 });
  const estados = (r: number) => new Map(runTree(db, r).nodes.map((x: any) => [x.id as number, x.estado]));
  return { db, run, evento, orca, veredito, gate, raiz, estados };
}

const exe = (nome: string, task: string, inicio: number): Run => ({ nome, cwd: `/w/cvg-wt-${nome}`, task, inicio });
const pedido = (ref: string) => `You are working inside Orca. You are a dispatched worker.\n--task-id task_1 --dispatch-id ${ref}\n=== TASK ===\nfaça`;
const item = (ref: string, state: string, latest: string | null = null) => ({
  number: 7, title: "Tarefa sintética", description: null, status: "in_progress", bot: "bot-a", createdAt: null, updatedAt: null,
  dispatches: [{ ref, latest, title: "Despacho sintético", state, startedAt: null, settledAt: null }],
});

describe("estado verdadeiro na árvore (runTree)", () => {
  it("1: três tentativas da mesma folha; o número final do loop não conta; só a última é concluída", () => {
    const b = banco();
    const r = b.raiz();
    const a = b.run(exe("ea", "T-20261222-folha-a-111", 3000), r);
    const c = b.run(exe("eb", "T-20261222-folha-a-111", 2000), r);
    const d = b.run(exe("ec", "T-20261222-folha-a-222", 1000), r);
    b.gate("T-20261222-folha-a", '{"accepted":true}');
    const e = b.estados(r);
    expect(e.get(a)).toMatchObject({ codigo: "falhou", motivo: "a tentativa foi substituída por outra" });
    expect(e.get(c)).toMatchObject({ codigo: "falhou", motivo: "a tentativa foi substituída por outra" });
    expect(e.get(d)).toMatchObject({ codigo: "concluido", texto: "Concluído" });
  });

  it("2: folha recusada com uma tentativa: falhou, a tentativa não foi aceita", () => {
    const b = banco();
    const r = b.raiz();
    const a = b.run(exe("ea", "T-20261222-folha-a-111", 1000), r);
    b.gate("T-20261222-folha-a", '{"accepted":false}');
    expect(b.estados(r).get(a)).toMatchObject({ codigo: "falhou", motivo: "a tentativa não foi aceita" });
  });

  it("3: folha com duas linhas, false e true: a última tentativa é concluída", () => {
    const b = banco();
    const r = b.raiz();
    const a = b.run(exe("ea", "T-20261222-folha-a-1", 2000), r);
    const c = b.run(exe("eb", "T-20261222-folha-a-2", 1000), r);
    b.gate("T-20261222-folha-a", '{"accepted":false}');
    b.gate("T-20261222-folha-a", '{"accepted":true}');
    const e = b.estados(r);
    expect(e.get(a)?.codigo).toBe("falhou");
    expect(e.get(c)?.codigo).toBe("concluido");
  });

  it("4: folha sem linha no registro e turno encerrado: sem resultado, nunca concluído", () => {
    const b = banco();
    const r = b.raiz();
    const a = b.run(exe("ea", "T-20261222-folha-a-1", 1000), r);
    expect(b.estados(r).get(a)).toMatchObject({ codigo: "sem-resultado", texto: "Sem resultado" });
  });

  it("5: a folha e a folha -c2 não se misturam", () => {
    const b = banco();
    const r = b.raiz();
    const a = b.run(exe("ea", "T-20261222-folha-b-7", 2000), r);
    const c = b.run(exe("eb", "T-20261222-folha-b-c2-5", 1000), r);
    b.gate("T-20261222-folha-b-c2", '{"accepted":true}');
    const e = b.estados(r);
    expect(e.get(a)?.codigo).toBe("sem-resultado");
    expect(e.get(c)?.codigo).toBe("concluido");
  });

  it("6: linha do registro: done, recusada, substituída e sem nada", () => {
    const b = banco();
    const r = b.raiz();
    const reg = (task: string, outcome: string | null) => b.run({ nome: "linha", source: "fabrica", kind: "fabrica_role", task, outcome }, r);
    const feita = reg("T-20261222-r1", "done");
    const recusada = reg("T-20261222-r2", null);
    b.gate("T-20261222-r2", '{"accepted":false}');
    const velha = reg("T-20261222-r3", null);
    reg("T-20261222-r3", "done");
    const nada = reg("T-20261222-r4", null);
    const e = b.estados(r);
    expect(e.get(feita)?.codigo).toBe("concluido");
    expect(e.get(recusada)).toMatchObject({ codigo: "falhou", motivo: "a tentativa não foi aceita" });
    expect(e.get(velha)).toMatchObject({ codigo: "falhou", motivo: "a tentativa foi substituída por outra" });
    expect(e.get(nada)?.codigo).toBe("sem-resultado");
  });

  it("7: supervisor despachado: completed, failed, stopped, working ocioso e working esperando executor", () => {
    const b = banco();
    const r = b.raiz();
    const sup = (ref: string) => {
      const id = b.run({ nome: `sup-${ref}` }, r);
      b.evento(id, "message", "user", pedido(ref));
      return id;
    };
    const [ok, falha, parou, ocioso, espera] = ["ctx_a1", "ctx_a2", "ctx_a3", "ctx_a4", "ctx_a5"].map(sup) as [number, number, number, number, number];
    b.run({ nome: "worker", outcome: null, mtime: 5 * MIN }, espera);
    b.orca([1, 2, 3, 4, 5].map((i) => ({ ...item(`ctx_a${i}`, ["completed", "failed", "stopped", "working", "working"][i - 1]!), number: i })));
    const e = b.estados(r);
    expect(e.get(ok)?.codigo).toBe("concluido");
    expect(e.get(falha)).toMatchObject({ codigo: "falhou", motivo: "o despacho terminou com falha" });
    expect(e.get(parou)).toMatchObject({ codigo: "falhou", motivo: "o despacho foi interrompido" });
    expect(e.get(ocioso)?.codigo).toBe("ocioso");
    expect(e.get(espera)?.codigo).toBe("esperando");
  });

  it("8: latest diferente de ref: acha o despacho pelos dois", () => {
    const b = banco();
    const r = b.raiz();
    const porLatest = b.run({ nome: "sup-latest" }, r);
    b.evento(porLatest, "message", "user", pedido("ctx_b2"));
    b.orca([item("ctx_b1", "completed", "ctx_b2")]);
    expect(b.estados(r).get(porLatest)?.codigo).toBe("concluido");
  });

  it("9: agente aberto por outro: resultado normal, com erro e só 'lançado'", () => {
    const b = banco();
    const r = b.raiz();
    const filho = (ref: string, corpo: string, erro = 0) => {
      const id = b.run({ nome: `ag-${ref}`, toolUse: ref }, r);
      b.evento(r, "tool_result", null, corpo, ref, erro);
      return id;
    };
    const ok = filho("toolu_1", "pronto");
    const mal = filho("toolu_2", "deu erro", 1);
    const lancado = filho("toolu_3", "Async agent launched successfully. agentId: x");
    const e = b.estados(r);
    expect(e.get(ok)?.codigo).toBe("concluido");
    expect(e.get(mal)).toMatchObject({ codigo: "falhou", motivo: "o pai recebeu erro deste agente" });
    expect(e.get(lancado)?.codigo).toBe("sem-resultado");
  });

  it("10: juiz com UPHELD, REFUTED e sem veredito", () => {
    const b = banco();
    const r = b.raiz();
    const juiz = (v: string | null) => {
      const id = b.run({ nome: "juiz", role: "judge" }, r);
      if (v) b.veredito(id, v);
      return id;
    };
    const [a, c, d] = [juiz("UPHELD"), juiz("REFUTED"), juiz(null)] as [number, number, number];
    const e = b.estados(r);
    expect(e.get(a)).toMatchObject({ codigo: "concluido", texto: "Aceito" });
    expect(e.get(c)).toMatchObject({ codigo: "falhou", texto: "Refutado" });
    expect(e.get(d)?.codigo).toBe("sem-resultado");
  });

  it("11: conversa de bot encerrada é ociosa; com descendente de segundo nível ativo, esperando", () => {
    const b = banco();
    const bot = b.run({ nome: "bot", kind: "bot" });
    expect(b.estados(bot).get(bot)?.codigo).toBe("ocioso");
    const filho = b.run({ nome: "filho" }, bot);
    b.run({ nome: "neto", outcome: null, mtime: 5 * MIN }, filho);
    expect(b.estados(bot).get(bot)?.codigo).toBe("esperando");
  });

  it("12: turno aberto: andamento e as três unidades de tempo", () => {
    const b = banco();
    const r = b.raiz();
    const aberto = (mtime: number) => b.run({ nome: "aberto", outcome: null, mtime }, r);
    const [a, c, d, f] = [aberto(10), aberto(45 * MIN), aberto(13 * HORA), aberto(3 * 24 * HORA + 5 * HORA)] as [number, number, number, number];
    const e = b.estados(r);
    expect(e.get(a)).toMatchObject({ codigo: "andamento", texto: "Em andamento" });
    expect(e.get(c)?.texto).toBe("Sem sinal há 45 min");
    expect(e.get(d)?.texto).toBe("Sem sinal há 13 h");
    expect(e.get(f)?.texto).toBe("Sem sinal há 3 dias");
    expect(e.get(f)?.codigo).toBe("sem-sinal");
  });

  it("13: bordas: mtime nulo usa ended_at; sem meta.orca; corpo que não é JSON; banco sem a tabela judgment", () => {
    const b = banco();
    const r = b.raiz();
    const semMtime = b.run({ nome: "sem-mtime", outcome: null, mtime: null, fim: 45 * MIN }, r);
    const ruim = b.run(exe("ea", "T-20261222-folha-c-1", 1000), r);
    b.gate("T-20261222-folha-c", "isto não é json {");
    b.db.raw.exec("DROP TABLE judgment");
    const e = b.estados(r);
    expect(e.get(semMtime)?.texto).toBe("Sem sinal há 45 min");
    expect(e.get(ruim)?.codigo).toBe("sem-resultado");
  });

  it("14: a origem de cada prova está em português simples, sem código interno", () => {
    const b = banco();
    const r = b.raiz();
    const reg = b.run(exe("ea", "T-20261222-folha-d-1", 1000), r);
    b.gate("T-20261222-folha-d", '{"accepted":true}');
    const juiz = b.run({ nome: "juiz", role: "judge" }, r);
    b.veredito(juiz, "UPHELD");
    const sup = b.run({ nome: "sup" }, r);
    b.evento(sup, "message", "user", pedido("ctx_c1"));
    b.orca([item("ctx_c1", "completed")]);
    const pai = b.run({ nome: "ag", toolUse: "toolu_9" }, r);
    b.evento(r, "tool_result", null, "pronto", "toolu_9");
    const sessao = b.run({ nome: "aberto", outcome: null, mtime: 5 }, r);
    const e = b.estados(r);
    expect(e.get(juiz)?.prova).toContain("veredito do JUIZ no registro da Factory");
    expect(e.get(reg)?.prova).toContain("registro da Factory");
    expect(e.get(sup)?.prova).toContain("registro da Orca");
    expect(e.get(pai)?.prova).toContain("resposta recebida por quem o chamou");
    expect(e.get(sessao)?.prova).toContain("transcrição da sessão");
    for (const id of [juiz, reg, sup, pai, sessao]) expect(e.get(id)?.prova).not.toMatch(/T-\d{8}|ctx_|toolu_|cvg-wt|\bgate\b|\bworking\b|accepted/);
  });

  it("15: o topo da tarefa traz o mesmo objeto da caixa do supervisor; sem sessão, null", () => {
    const b = banco();
    const sup = b.run({ nome: "sup", outcome: "ended" });
    b.evento(sup, "message", "user", pedido("ctx_d1"));
    b.run({ nome: "worker", outcome: null, mtime: 5 * MIN }, sup);
    const base = item("ctx_d1", "working");
    b.orca([{ ...base, dispatches: [...base.dispatches, { ...base.dispatches[0]!, ref: "ctx_zz", latest: null }] }]);
    const arq = tarefaArquitetura(b.db, 7)!;
    const daCaixa = runTree(b.db, sup).nodes.find((x: any) => x.id === sup)!.estado;
    expect(daCaixa?.codigo).toBe("esperando");
    expect(arq.despachos[0]!.estadoAgente).toEqual(daCaixa);
    expect(arq.despachos[1]!.estadoAgente).toBeNull();
  });

  it("16: uma árvore de 300 execuções não faz uma consulta por execução", () => {
    const conta = (quantas: number) => {
      const b = banco();
      const r = b.raiz();
      for (let i = 0; i < quantas; i++) b.run(exe(`e${i}`, `T-20261222-folha-${i % 7}-${i}`, 5000 - i), r);
      b.gate("T-20261222-folha-1", '{"accepted":true}');
      const original = b.db.raw.prepare.bind(b.db.raw);
      let n = 0;
      (b.db.raw as any).prepare = (sql: string) => (n++, original(sql));
      runTree(b.db, r);
      return n;
    };
    expect(conta(300)).toBeLessThanOrEqual(conta(10) + 4);
  });
});
