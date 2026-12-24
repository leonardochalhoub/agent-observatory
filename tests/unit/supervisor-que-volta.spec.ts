// F48 SUPERVISOR que volta: um despacho que o Orca fechou (failed, stopped ou completed) segue trabalhando quando o
// SUPERVISOR respondeu depois do fim. A falha continua no histórico. Dados sintéticos; relógio fixo.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, expect, test, vi } from "vitest";
import { type Db, openDb } from "../../src/server/db";
import { factories } from "../../src/server/factories";
import { alcance, runTree } from "../../src/server/metrics";
import { quadro } from "../../src/server/quadro";
import { tarefasDoOrca } from "../../src/server/tarefas";

const AGORA = Date.parse("2026-12-22T19:00:00-03:00"); // terça-feira
const ha = (min: number, s = 0) => AGORA - (min * 60 + s) * 1000;
const iso = (t: number) => new Date(t).toISOString();
const REF = "ctx_5e1c";
const MOTIVO_FALHA = "A última tentativa falhou";
const MOTIVO_PARADA = "A última tentativa foi parada antes de terminar";
const FALHA_ORCA = "Faltou uma coluna na tabela.";

const bancos: Db[] = [];
const pastas: string[] = [];
beforeEach(() => vi.stubEnv("OBS_NOW", iso(AGORA)));
afterEach(() => vi.unstubAllEnvs());
afterAll(() => {
  for (const db of bancos.splice(0)) db.raw.close();
  for (const p of pastas.splice(0)) rmSync(p, { recursive: true, force: true });
});

let n = 0;
const maximo = (xs: number[]) => (xs.length ? Math.max(...xs) : null);

function banco(): Db {
  const dir = mkdtempSync(join(tmpdir(), "obs-volta-"));
  pastas.push(dir);
  const db = openDb(join(dir, "obs.db"));
  bancos.push(db);
  return db;
}

/** Uma execução do claude-code. `turno` `undefined` = encerrado (`done`); `null` = aberto. */
function execucao(db: Db, ext: string, o: { turno?: string | null; mtime: number | null; kind?: string }): number {
  const turno = o.turno === undefined ? "done" : o.turno;
  return Number(
    db.raw
      .prepare("INSERT INTO run (external_id, source, kind, outcome, mtime, started_at) VALUES (?, 'claude-code', ?, ?, ?, ?)")
      .run(ext, o.kind ?? "main", turno, o.mtime, iso(ha(180))).lastInsertRowid,
  );
}

/** Uma resposta do modelo, com a hora dela (`usage.ts`). */
function resposta(db: Db, id: number, quando: number): void {
  db.raw
    .prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', 1, 1, 'sint', 1, ?, '{}')")
    .run(`m${++n}`, id, iso(quando), iso(AGORA));
}

interface Filho {
  turno?: string | null;
  respostas: number[];
}
interface Sessao {
  turno?: string | null;
  respostas?: number[];
  filhos?: Filho[];
}

/** O SUPERVISOR do despacho `ref`: o preâmbulo do Orca, as respostas dele e os filhos por spawn. Devolve o id dele. */
function supervisor(db: Db, ref: string, o: Sessao = {}): number {
  const respostas = o.respostas ?? [];
  const id = execucao(db, `sessao-${++n}`, { turno: o.turno, mtime: maximo(respostas) });
  db.raw
    .prepare("INSERT INTO event (run_id, ts, type, name, body, ref, src_path, src_line, read_at, key) VALUES (?, NULL, 'message', 'user', ?, NULL, 'sint', 1, ?, ?)")
    .run(id, `You are working inside Orca. You are a dispatched worker.\n--dispatch-id ${ref}\n=== TASK ===\nfaça`, iso(AGORA), `k${++n}`);
  for (const t of respostas) resposta(db, id, t);
  for (const f of o.filhos ?? []) {
    const filho = execucao(db, `sessao-${++n}:agent-${n}`, { turno: f.turno, mtime: maximo(f.respostas), kind: "subagent" });
    db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'sintetico', 0, 'sintetico')").run(id, filho);
    for (const t of f.respostas) resposta(db, filho, t);
  }
  return id;
}

function escreveOrca(db: Db, items: unknown[]): void {
  db.raw.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items }));
}

interface Cena extends Sessao {
  /** situação do item no Orca (padrão: em andamento) */
  status?: string;
  /** estado do despacho (padrão: falhou) */
  estado?: string;
  /** quando o despacho fechou; `null` = sem a hora (padrão: há 60 min) */
  fim?: number | null;
  motivo?: string | null;
  /** quando começou a espera (só para `waiting`) */
  espera?: number;
  pergunta?: boolean;
}

/** A tarefa 1 com um despacho (`REF`) e o SUPERVISOR dele; devolve o banco e o id do SUPERVISOR. */
function cena(c: Cena): { db: Db; sup: number } {
  const db = banco();
  const sup = supervisor(db, REF, c);
  const status = c.status ?? "in_progress";
  const fechada = status === "done" || status === "canceled";
  const despacho = {
    ref: REF,
    latest: null,
    title: "Despacho sintético",
    state: c.estado ?? "failed",
    startedAt: iso(ha(120)),
    settledAt: c.fim === null ? null : iso(c.fim ?? ha(60)),
    motivo: c.motivo ?? null,
    pr: null,
  };
  escreveOrca(db, [
    {
      uid: "u1",
      number: 1,
      title: "Tarefa sintética um",
      description: null,
      status,
      bot: "bot-a",
      createdAt: iso(ha(300)),
      updatedAt: iso(ha(200)),
      closedAt: fechada ? iso(ha(30)) : null,
      pergunta: c.pergunta ? { text: "Apago?", gist: "Apago?" } : null,
      espera: c.espera === undefined ? null : { text: "A tabela nova", instante: iso(c.espera) },
      dispatches: [despacho],
    },
  ]);
  return { db, sup };
}

/** O que as telas dizem da tarefa 1: a situação em `tarefasDoOrca`, a coluna, o motivo e os workers do cartão, e o estado do SUPERVISOR. */
function telas(db: Db, sup: number) {
  const tarefa = tarefasDoOrca(db, AGORA).find((t) => t.numero === 1)!;
  const cartao = quadro(db, "semana", new Date(AGORA))
    .colunas.flatMap((c) => c.cartoes.map((k) => ({ ...k, coluna: c.id })))
    .find((k) => k.numero === 1);
  return {
    tarefa: tarefa.estado,
    coluna: cartao?.coluna ?? null,
    motivo: cartao?.motivo ?? null,
    workers: cartao?.workers ?? null,
    agente: runTree(db, sup).nodes.find((x) => x.id === sup)?.estado.codigo ?? null,
    despacho: tarefa.despachos[0],
  };
}

test("SV-1 o despacho que falhou, parou ou terminou, com o SUPERVISOR respondendo há 1 min, fica em andamento e a falha segue no histórico", () => {
  const CASOS: [string, Cena, Record<string, unknown>][] = [
    ["falhou há 60 min", { estado: "failed", motivo: FALHA_ORCA, turno: null, respostas: [ha(1)] }, { tarefa: "in_progress", agente: "andamento", coluna: "andamento", motivo: MOTIVO_FALHA, despacho: { estado: "failed", fim: iso(ha(60)), motivo: FALHA_ORCA } }],
    ["terminou há 60 min", { estado: "completed", turno: null, respostas: [ha(1)] }, { tarefa: "in_progress", agente: "andamento", coluna: "andamento", motivo: null, despacho: { estado: "completed", fim: iso(ha(60)), motivo: null } }],
    ["parou há 60 min", { estado: "stopped", motivo: "Parada a pedido.", turno: null, respostas: [ha(1)] }, { tarefa: "in_progress", agente: "andamento", coluna: "andamento", motivo: MOTIVO_PARADA, despacho: { estado: "stopped", fim: iso(ha(60)), motivo: "Parada a pedido." } }],
    ["controle: a última resposta do SUPERVISOR é de antes do fim, continua com erro", { estado: "failed", motivo: FALHA_ORCA, turno: null, respostas: [ha(61)] }, { tarefa: "in_progress", agente: "falhou", coluna: "erro", motivo: MOTIVO_FALHA }],
  ];
  for (const [nome, c, quer] of CASOS) {
    const { db, sup } = cena(c);
    expect.soft(telas(db, sup), nome).toMatchObject(quer);
  }
});

test("SV-2 a resposta do SUPERVISOR exatamente 2 min depois do fim é o relatório final e não é volta; com 1 s a mais, é", () => {
  const fim = ha(5);
  const CASOS: [string, number, Record<string, unknown>][] = [
    ["2 min cravados depois do fim: relatório final, fica como o Orca diz", ha(3), { tarefa: "in_progress", coluna: "erro", motivo: MOTIVO_FALHA }],
    ["1 s antes de 2 min depois do fim: relatório final", ha(3, 1), { tarefa: "in_progress", coluna: "erro", motivo: MOTIVO_FALHA }],
    ["2 min e 1 s depois do fim: volta", ha(2, 59), { tarefa: "in_progress", coluna: "andamento", motivo: MOTIVO_FALHA }],
  ];
  for (const [nome, quando, quer] of CASOS) {
    const { db, sup } = cena({ estado: "failed", fim, turno: null, respostas: [quando] });
    expect.soft(telas(db, sup), nome).toMatchObject(quer);
  }
});

test("SV-3 a volta vale até 10 min com o turno encerrado e até 30 min com o turno aberto; o descendente por spawn conta para a recência, mas não basta sem a resposta do SUPERVISOR depois do fim", () => {
  const CASOS: [string, Sessao, "andamento" | "erro"][] = [
    ["turno encerrado, última resposta há 10 min cravados", { turno: "done", respostas: [ha(10)] }, "andamento"],
    ["turno encerrado, última resposta há 10 min e 1 s", { turno: "done", respostas: [ha(10, 1)] }, "erro"],
    ["turno encerrado, última resposta há 20 min", { turno: "done", respostas: [ha(20)] }, "erro"],
    ["turno aberto, última resposta há 30 min cravados", { turno: null, respostas: [ha(30)] }, "andamento"],
    ["turno aberto, última resposta há 30 min e 1 s", { turno: null, respostas: [ha(30, 1)] }, "erro"],
    ["descendente respondeu há 1 min, e o SUPERVISOR depois do fim há 55 min", { turno: "done", respostas: [ha(55)], filhos: [{ respostas: [ha(1)] }] }, "andamento"],
    ["descendente respondeu há 1 min, mas a resposta do SUPERVISOR é de antes do fim", { turno: "done", respostas: [ha(61)], filhos: [{ respostas: [ha(1)] }] }, "erro"],
    ["descendente respondeu há 1 min, e o SUPERVISOR não respondeu", { turno: "done", filhos: [{ respostas: [ha(1)] }] }, "erro"],
  ];
  for (const [nome, sessao, coluna] of CASOS) {
    const { db, sup } = cena({ ...sessao, estado: "failed", motivo: FALHA_ORCA });
    expect.soft(telas(db, sup).coluna, nome).toBe(coluna);
  }
});

test("SV-4 concluída, cancelada e que espera o dono não mudam com a volta; em espera, muda só com resposta depois do começo da espera; planejada com volta vai para andamento", () => {
  const CASOS: [string, Cena, Record<string, unknown>][] = [
    ["concluída, com a volta", { status: "done", estado: "failed", motivo: FALHA_ORCA, turno: null, respostas: [ha(1)] }, { tarefa: "done", coluna: "concluida" }],
    ["cancelada, com a volta", { status: "canceled", estado: "failed", motivo: FALHA_ORCA, turno: null, respostas: [ha(1)] }, { tarefa: "canceled", coluna: null }],
    ["espera o dono, com a volta", { status: "needs_you", pergunta: true, turno: null, respostas: [ha(1)] }, { tarefa: "needs_you", coluna: "esperando", motivo: "Apago?" }],
    ["em espera, sem resposta", { status: "waiting", espera: ha(5), turno: null, respostas: [] }, { tarefa: "waiting", coluna: "esperando", motivo: "A tabela nova" }],
    ["em espera, resposta de antes do começo da espera", { status: "waiting", espera: ha(5), turno: null, respostas: [ha(8)] }, { tarefa: "waiting", coluna: "esperando", motivo: "A tabela nova" }],
    ["em espera, resposta depois do começo da espera", { status: "waiting", espera: ha(15), turno: null, respostas: [ha(2)] }, { tarefa: "in_progress", coluna: "andamento" }],
    ["planejada, com a volta", { status: "planned", estado: "failed", motivo: FALHA_ORCA, turno: null, respostas: [ha(1)] }, { tarefa: "in_progress", coluna: "andamento", motivo: MOTIVO_FALHA }],
    ["planejada, sem volta", { status: "planned", estado: "failed", motivo: FALHA_ORCA, turno: null, respostas: [ha(61)] }, { tarefa: "planned", coluna: "planejada", motivo: MOTIVO_FALHA }],
  ];
  for (const [nome, c, quer] of CASOS) {
    const { db, sup } = cena(c);
    expect.soft(telas(db, sup), nome).toMatchObject(quer);
  }
});

test("SV-5 o WORKER aberto depois da volta conta como trabalhando no cartão; o encerrado, ou o calado há 2 h, não", () => {
  const CASOS: [string, Sessao, number][] = [
    ["aberto, escrevendo há 1 min", { turno: "done", respostas: [ha(1)], filhos: [{ turno: null, respostas: [ha(1)] }] }, 1],
    ["encerrado", { turno: "done", respostas: [ha(1)], filhos: [{ turno: "done", respostas: [ha(1)] }] }, 0],
    ["aberto, calado há 2 h", { turno: "done", respostas: [ha(1)], filhos: [{ turno: null, respostas: [ha(120)] }] }, 0],
  ];
  for (const [nome, sessao, workers] of CASOS) {
    const { db, sup } = cena({ ...sessao, estado: "failed", motivo: FALHA_ORCA });
    expect.soft(telas(db, sup).workers, nome).toBe(workers);
  }
});

test("SV-6 voltas lê as respostas de todos os fechados numa consulta, ignora settledAt nulo ou inválido e SUPERVISOR sem resposta, e não consulta usage com a lista vazia", async () => {
  // o módulo ainda não existe na base: importado aqui dentro, com o caminho numa variável
  const caminho = "../../src/server/volta";
  const mod: any = await import(caminho).catch(() => ({}));
  expect(typeof mod.voltas, "src/server/volta.ts exporta voltas").toBe("function");
  const voltas: (db: Db, fechados: unknown[], agora: number) => Map<number, unknown> = mod.voltas;

  const db = banco();
  const volta = supervisor(db, "ctx_5e1c", { turno: null, respostas: [ha(1)] });
  const calado = supervisor(db, "ctx_5e1d", { turno: "done", filhos: [{ respostas: [ha(1)] }] });
  const fechado = (sup: number, settledAt: unknown) => ({ supervisor: sup, execucoes: alcance(db, sup), settledAt });
  const fim = iso(ha(60));

  const achados = voltas(db, [fechado(volta, fim), fechado(calado, fim)], AGORA);
  expect(achados.size, "só o que voltou entra no mapa").toBe(1);
  expect(new Date(achados.get(volta) as string | number).getTime(), "instante da última resposta do SUPERVISOR").toBe(ha(1));
  expect(achados.has(calado), "SUPERVISOR sem resposta depois do fim não é volta").toBe(false);
  expect(voltas(db, [fechado(volta, null)], AGORA).size, "settledAt nulo não é volta").toBe(0);
  expect(voltas(db, [fechado(volta, "não é data")], AGORA).size, "settledAt inválido não é volta").toBe(0);

  const usosEm = (lista: unknown[]): number => {
    const espiao = vi.spyOn(db.raw, "prepare");
    try {
      voltas(db, lista, AGORA);
      return espiao.mock.calls.filter(([sql]) => /\busage\b/.test(String(sql))).length;
    } finally {
      espiao.mockRestore();
    }
  };
  expect(usosEm([fechado(volta, fim), fechado(calado, fim)]), "uma consulta em usage para a lista toda").toBe(1);
  expect(usosEm([]), "lista vazia não consulta usage").toBe(0);
});

test("SV-7 a aba Factories mostra a mesma situação do quadro para a tarefa que voltou, e nenhuma para a que não voltou", () => {
  const DECLARA = { declaradas: [], avisos: [] };
  // turno aberto: é o caso em que `factories` conta o SUPERVISOR como trabalhando
  const CASOS: [string, Sessao, boolean][] = [
    ["respondeu há 1 min depois do fim", { turno: null, respostas: [ha(1)] }, true],
    ["a última resposta é de antes do fim", { turno: null, respostas: [ha(61)] }, false],
  ];
  for (const [nome, sessao, trabalha] of CASOS) {
    const { db, sup } = cena({ ...sessao, estado: "failed", motivo: FALHA_ORCA });
    const fab = factories(db, "6meses", new Date(AGORA), DECLARA);
    const tarefa = fab.sem.tarefas.find((t) => t.numero === 1);
    expect.soft({ estado: tarefa?.estado, agora: tarefa?.agora, factory: fab.sem.estado }, nome).toEqual({
      estado: "in_progress",
      agora: trabalha,
      factory: trabalha ? "trabalhando" : "parada",
    });
    expect.soft(telas(db, sup).coluna, `${nome}: quadro`).toBe(trabalha ? "andamento" : "erro");
  }
});
