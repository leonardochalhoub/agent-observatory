// Quem espera o teste do GitHub: o SUPERVISOR deixou em segundo plano um comando que espera o GitHub e encerrou o turno.
// A leitura diz "Esperando o teste do GitHub desde 18:40" (hora de São Paulo) até chegar o aviso de fim ou passar de 60 min.
// Dados sintéticos e relógio fixo: 19h de São Paulo.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { openDb } from "../../src/server/db";
import { runTree } from "../../src/server/metrics";
import { quadro } from "../../src/server/quadro";

const AGORA_ISO = "2026-12-23T22:00:00.000Z";
const AGORA = Date.parse(AGORA_ISO);
/** o instante de `min` minutos (e `s` segundos) antes de agora, em ISO */
const ha = (min: number, s = 0): string => new Date(AGORA - (min * 60 + s) * 1000).toISOString();

const REF = "ctx_aa1";
const espera = (texto: string) => ({ codigo: "esperando", texto });
const DESDE_1800 = espera("Esperando o teste do GitHub desde 18:00");
const DESDE_1810 = espera("Esperando o teste do GitHub desde 18:10");
const DESDE_1840 = espera("Esperando o teste do GitHub desde 18:40");
const OCIOSO = { codigo: "ocioso", texto: "Ocioso" };
const WORKER = { codigo: "esperando", texto: "Esperando WORKER" };
const ANDAMENTO = { codigo: "andamento", texto: "Em andamento" };
const CONCLUIDO = { codigo: "concluido", texto: "Concluído" };
const bg = (command: string) => JSON.stringify({ command, run_in_background: true });

const dirs: string[] = [];
beforeAll(() => {
  process.env.OBS_NOW = AGORA_ISO;
});
afterAll(() => {
  delete process.env.OBS_NOW;
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

interface Run {
  ext?: string;
  outcome?: string | null;
  /** segundos desde a última escrita; ausente = calado há uma hora */
  segundos?: number;
}

function banco() {
  const d = mkdtempSync(join(tmpdir(), "obs-espera-"));
  dirs.push(d);
  const db = openDb(join(d, "obs.db"));
  let n = 0;
  const run = (o: Run = {}, pai?: number): number => {
    const id = Number(
      db.raw
        .prepare("INSERT INTO run (external_id, source, kind, cwd, task_id, tool_use_id, outcome, mtime, started_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(o.ext ?? `sessao-${++n}`, "claude-code", "main", null, null, null, o.outcome === undefined ? "done" : o.outcome, AGORA - (o.segundos ?? 3600) * 1000, ha(300)).lastInsertRowid,
    );
    db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', 1, 1, 'sint', 1, ?, '{}')").run(`m${id}`, id, ha(60), AGORA_ISO);
    if (pai !== undefined) db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'sintetico', 0, 'sintetico')").run(pai, id);
    return id;
  };
  const evento = (runId: number, type: string, name: string | null, body: string, ref: string | null = null, ts: string | null = null) =>
    db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, ref, src_path, src_line, read_at, key) VALUES (?, ?, ?, ?, ?, ?, 'sint', 1, ?, ?)").run(runId, ts, type, name, body, ref, AGORA_ISO, `k${++n}`);
  /** o estado do Orca: uma tarefa com um despacho por par (ref, estado); cada despacho começou há 90 min */
  const orca = (despachos: [string, string][]) => {
    const dispatches = despachos.map(([ref, state]) => ({ ref, latest: null, title: "Despacho sintético", state, startedAt: ha(90), settledAt: state === "working" ? null : ha(5), pr: null }));
    db.raw.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('orca', ?)").run(
      JSON.stringify({ items: [{ uid: "u7", number: 7, title: "Tarefa sintética", description: null, status: "in_progress", bot: "bot-a", createdAt: ha(600), updatedAt: ha(5), closedAt: null, dispatches }] }),
    );
  };
  /** SUPERVISOR do despacho `ref`, filho de `pai`; o preâmbulo do Orca traz o `--dispatch-id` */
  const supervisor = (pai: number, ref: string, o: Run = {}) => {
    const id = run(o, pai);
    evento(id, "message", "user", `You are working inside Orca. You are a dispatched worker.\n--dispatch-id ${ref}\n=== TASK ===\nfaça`);
    return id;
  };
  /** comando Bash do SUPERVISOR: `ref` é o id da chamada; `corpo` é o JSON do comando, inteiro ou cortado */
  const comando = (sup: number, ref: string, ts: string, corpo: string) => evento(sup, "tool_call", "Bash", corpo, ref, ts);
  /** aviso de fim do comando `ref`, em contexto (`blob`) ou em mensagem do usuário (`user`) */
  const aviso = (sup: number, ref: string, forma: "blob" | "user" = "blob") =>
    evento(sup, forma === "blob" ? "context" : "message", forma, `<task-notification>\n<tool-use-id>${ref}</tool-use-id>\n<status>completed</status>\n</task-notification>`);
  /** agente filho do SUPERVISOR que escreveu há pouco: trabalha agora */
  const worker = (sup: number) => run({ outcome: null, segundos: 10 }, sup);
  const estado = (raiz: number, id: number) => runTree(db, raiz).nodes.find((x) => x.id === id)!.estado;
  return { db, run, supervisor, orca, comando, aviso, worker, estado };
}

/** o cartão da tarefa 7 no quadro da semana, com a coluna dele */
const cartaoDo = (db: ReturnType<typeof banco>["db"]) =>
  quadro(db, "semana", new Date(AGORA))
    .colunas.flatMap((c) => c.cartoes.map((k) => ({ coluna: c.id, ...k })))
    .find((k) => k.numero === 7);

describe("espera do GitHub: o que o SUPERVISOR espera", () => {
  it("EG-1: com o despacho working e o turno encerrado, cada comando de espera do GitHub em segundo plano lê Esperando o teste do GitHub desde 18:40", () => {
    const casos: [string, string][] = [
      ["python entrega.py --espera-checks 1800", bg("python entrega.py --espera-checks 1800")],
      ["gh pr checks 12 --watch", bg("gh pr checks 12 --watch")],
      ["gh run watch 99", bg("gh run watch 99")],
      ["corpo cortado depois do run_in_background", '{"command":"gh run watch 99","run_in_background":true,"description":"espe'],
    ];
    for (const [nome, corpo] of casos) {
      const b = banco();
      const raiz = b.run();
      b.orca([[REF, "working"]]);
      const sup = b.supervisor(raiz, REF);
      b.comando(sup, "toolu_espera", ha(20), corpo);
      expect(b.estado(raiz, sup), nome).toMatchObject(DESDE_1840);
    }
  });

  it("EG-2: sem aviso de fim e dentro de 60 min, o comando de espera vale; com aviso, fora do prazo, sem --watch, em primeiro plano ou de outra coisa, volta para Ocioso", () => {
    const CASOS: { nome: string; corpo: string; ts?: string; aviso?: "blob" | "user"; quer: { codigo: string; texto: string } }[] = [
      { nome: "aviso de fim em context/blob", corpo: bg("gh run watch 99"), aviso: "blob", quer: OCIOSO },
      { nome: "aviso de fim em message/user", corpo: bg("gh run watch 99"), aviso: "user", quer: OCIOSO },
      { nome: "comando com 60 min e 1 s", corpo: bg("gh run watch 99"), ts: ha(60, 1), quer: OCIOSO },
      { nome: "gh pr checks sem --watch", corpo: bg("gh pr checks 12"), quer: OCIOSO },
      { nome: "comando em primeiro plano", corpo: '{"command":"gh run watch 99","run_in_background":false}', quer: OCIOSO },
      { nome: "comando que não é do GitHub", corpo: bg("npm test"), quer: OCIOSO },
      { nome: "comando com 60 min cravados ainda espera", corpo: bg("gh run watch 99"), ts: ha(60), quer: DESDE_1800 },
    ];
    for (const c of CASOS) {
      const b = banco();
      const raiz = b.run();
      b.orca([[REF, "working"]]);
      const sup = b.supervisor(raiz, REF);
      b.comando(sup, "toolu_espera", c.ts ?? ha(20), c.corpo);
      if (c.aviso) b.aviso(sup, "toolu_espera", c.aviso);
      expect(b.estado(raiz, sup), c.nome).toMatchObject(c.quer);
    }
  });

  it("EG-3: com WORKER ativo fica Esperando worker; com o turno aberto, Em andamento; com o despacho concluído, Concluído; com dois comandos, vale o mais antigo", () => {
    {
      // WORKER ativo e comando de espera ao mesmo tempo: o WORKER vale
      const b = banco();
      const raiz = b.run();
      b.orca([[REF, "working"]]);
      const sup = b.supervisor(raiz, REF);
      b.comando(sup, "toolu_espera", ha(20), bg("gh run watch 99"));
      b.worker(sup);
      expect(b.estado(raiz, sup), "com WORKER ativo").toMatchObject(WORKER);
    }
    {
      // turno aberto: o comando em segundo plano não muda a leitura
      const b = banco();
      const raiz = b.run();
      b.orca([[REF, "working"]]);
      const sup = b.supervisor(raiz, REF, { outcome: null, segundos: 10 });
      b.comando(sup, "toolu_espera", ha(20), bg("gh run watch 99"));
      expect(b.estado(raiz, sup), "turno aberto").toMatchObject(ANDAMENTO);
    }
    {
      // despacho concluído: a leitura é Concluído, sem espera
      const b = banco();
      const raiz = b.run();
      b.orca([[REF, "completed"]]);
      const sup = b.supervisor(raiz, REF);
      b.comando(sup, "toolu_espera", ha(20), bg("gh run watch 99"));
      expect(b.estado(raiz, sup), "despacho concluído").toMatchObject(CONCLUIDO);
    }
    {
      // dois comandos abertos: vale a hora do mais antigo
      const b = banco();
      const raiz = b.run();
      b.orca([[REF, "working"]]);
      const sup = b.supervisor(raiz, REF);
      b.comando(sup, "toolu_antigo", ha(50), bg("gh pr checks 12 --watch"));
      b.comando(sup, "toolu_novo", ha(20), bg("gh run watch 99"));
      expect(b.estado(raiz, sup), "dois comandos abertos").toMatchObject(DESDE_1810);
    }
  });

  it("EG-4: no quadro, a tarefa com o SUPERVISOR nessa espera fica em Em andamento com o texto da espera e a hora em que começou", () => {
    const b = banco();
    const raiz = b.run();
    b.orca([[REF, "working"]]);
    const sup = b.supervisor(raiz, REF);
    b.comando(sup, "toolu_espera", ha(20), bg("gh run watch 99"));
    expect(cartaoDo(b.db)).toMatchObject({ coluna: "andamento", estado: { codigo: "andamento", texto: "Esperando o teste do GitHub" }, desde: ha(20) });
  });

  it("EG-4b: no quadro, com um WORKER ativo a mesma tarefa fica como hoje: Em andamento, desde o início do despacho", () => {
    const b = banco();
    const raiz = b.run();
    b.orca([[REF, "working"]]);
    const sup = b.supervisor(raiz, REF);
    b.comando(sup, "toolu_espera", ha(20), bg("gh run watch 99"));
    b.worker(sup);
    expect(cartaoDo(b.db)).toMatchObject({ coluna: "andamento", estado: ANDAMENTO, workers: 1, desde: ha(90) });
  });

  it("EG-5: o resumo da coluna Esperando escreve só as partes maiores que zero", async () => {
    // `resumo` ainda não é exportada na base: o tipo é fraco de propósito, para o typecheck não quebrar
    const modulo = (await import("../../src/components/Quadro")) as unknown as { resumo?: (c: unknown, periodo: string) => string };
    expect(typeof modulo.resumo, "src/components/Quadro.tsx exporta resumo").toBe("function");
    const resumo = modulo.resumo!;
    const coluna = (voce: number, outra: number) => ({
      id: "esperando",
      nome: "Esperando",
      total: voce + outra,
      cartoes: [
        ...Array.from({ length: voce }, () => ({ esperaVoce: true, estado: { codigo: "esperando", texto: "Esperando você" } })),
        ...Array.from({ length: outra }, () => ({ esperaVoce: false, estado: { codigo: "esperando", texto: "Esperando" } })),
      ],
    });
    expect(resumo(coluna(0, 9), "semana"), "ninguém espera o dono: o número já está em cima").toBe("esperam outra coisa");
    expect(resumo(coluna(0, 1), "semana"), "um cartão, que não espera o dono").toBe("espera outra coisa");
    expect(resumo(coluna(1, 1), "semana"), "um de cada").toBe("1 espera você · 1 outra coisa");
    expect(resumo(coluna(1, 0), "semana"), "um espera o dono").toBe("1 espera você");
    expect(resumo(coluna(2, 3), "semana"), "dois e três").toBe("2 esperam você · 3 outra coisa");
  });

  it("EG-6: uma consulta com tool_call para todos os SUPERVISORES em condição, e nenhuma quando não há", () => {
    // marca: a consulta nova tem `run_in_background` no SQL (ela lê o corpo do tool_call); nenhuma outra consulta tem
    const marca = (espiao: { mock: { calls: unknown[][] } }) => espiao.mock.calls.filter(([sql]) => String(sql).includes("run_in_background")).length;

    const b = banco();
    const raiz = b.run();
    const parado = b.run({}, raiz); // filho sem despacho working: nenhum SUPERVISOR em condição
    const espiao = vi.spyOn(b.db.raw, "prepare");
    b.estado(raiz, parado);
    expect(marca(espiao), "sem SUPERVISOR em condição").toBe(0);
    espiao.mockRestore();

    const c = banco();
    const raiz2 = c.run();
    c.orca([[REF, "working"], ["ctx_bb2", "working"], ["ctx_cc3", "working"]]);
    const sups = [c.supervisor(raiz2, REF), c.supervisor(raiz2, "ctx_bb2"), c.supervisor(raiz2, "ctx_cc3")];
    sups.forEach((s, i) => c.comando(s, `toolu_bg${i}`, ha(20), bg("gh run watch 99")));
    const espiao2 = vi.spyOn(c.db.raw, "prepare");
    c.estado(raiz2, sups[0]!);
    expect(marca(espiao2), "uma consulta para os três SUPERVISORES").toBe(1);
    espiao2.mockRestore();
  });
});
