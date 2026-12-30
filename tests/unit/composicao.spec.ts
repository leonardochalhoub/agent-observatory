// Tarefa 413: a composição do tempo e do custo de uma tarefa. Tudo inventado (Loja Aurora).
import { join } from "node:path";
import { describe, expect, test, vi } from "vitest";
import { abreTurno, composicaoDaTarefa } from "../../src/server/composicao";
import { openDb } from "../../src/server/db";
import { runTree } from "../../src/server/metrics";
import { tarefaArquitetura, tarefasDoOrca } from "../../src/server/tarefas";
import { tmp } from "./helpers";

vi.mock("../../src/server/tarefas", async (original) => {
  const real = await original<typeof import("../../src/server/tarefas")>();
  return { ...real, tarefasDoOrca: vi.fn(real.tarefasDoOrca) };
});

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 20, 12);
const iso = (min: number) => new Date(T0 + min * MIN).toISOString();

type Passo = { min: number; type: string; name: string; body: string; ref?: string };
const msg = (min: number, body: string): Passo => ({ min, type: "message", name: "user", body });
const fala = (...mins: number[]): Passo[] => mins.map((min) => ({ min, type: "message", name: "assistant", body: "ok" }));
let chamada = 0;
function ferramenta(de: number, ate: number, name: string, body: string): Passo[] {
  const ref = `toolu${++chamada}`;
  return [{ min: de, type: "tool_call", name, body, ref }, { min: ate, type: "tool_result", name, body: "ok", ref }];
}
const cmd = (de: number, ate: number, command: string) => ferramenta(de, ate, "Bash", JSON.stringify({ command }));

const PEDIDO = "You are working inside Orca. You are a dispatched worker.\norca orchestration send --task-id task_1 --dispatch-id ctx_aa01\n=== TASK ===\nLoja Aurora";
const EMAIL = "──── From: ORCA_SESSION_ID:00aa (orca_session_id:00aa) (question) ────\nSubject: ctx_aa01";

interface Sessao { kind?: string; passos: Passo[]; usos?: [min: number, model?: string][] }
const HISTORICO = [
  { em: iso(0), para: "planned" }, { em: iso(5), para: "in_progress" }, { em: iso(100), para: "needs_you" },
  { em: iso(130), para: "waiting" }, { em: iso(140), para: "in_progress" }, { em: iso(200), para: "done" },
];
const item = (mais: Record<string, unknown> = {}) => ({
  uid: "u7", number: 7, title: "Loja Aurora", description: null, status: "done", bot: "bot-a", createdAt: iso(0), updatedAt: iso(200),
  dispatches: [{ ref: "ctx_aa01", latest: null, title: "", state: "completed", startedAt: iso(9), settledAt: iso(40), pr: null }],
  historico: HISTORICO, ...mais,
});

function cena(sessoes: Record<string, Sessao>, itens: ReturnType<typeof item>[] = [item()], arestas: [string, string][] = []) {
  const db = openDb(join(tmp(), "obs.db"));
  db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items: itens }));
  const evento = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, ref, src_path, src_line, read_at, key) VALUES (?, ?, ?, ?, ?, ?, 'x', 1, ?, ?)");
  const uso = db.raw.prepare(`INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins)
    VALUES ('claude-code', ?, ?, ?, 'anthropic', ?, 1000000, 0, 0, 0, 0, 'x', 1, ?, '{}')`);
  const id = new Map<string, number>();
  for (const [nome, s] of Object.entries(sessoes)) {
    const n = Number(db.raw.prepare("INSERT INTO run (external_id, source, kind, started_at, ended_at) VALUES (?, 'claude-code', ?, ?, ?)")
      .run(nome, s.kind ?? "main", iso(s.passos[0]!.min), iso(s.passos.at(-1)!.min)).lastInsertRowid);
    id.set(nome, n);
    s.passos.forEach((p, i) => evento.run(n, iso(p.min), p.type, p.name, p.body, p.ref ?? null, iso(p.min), `${nome}-${i}`));
    for (const [min, model] of s.usos ?? []) uso.run(`${nome}-${min}`, n, iso(min), model ?? "claude-sonnet-5-5", iso(min));
  }
  for (const [de, para] of arestas) db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'teste', 0, 'dispatch')").run(id.get(de)!, id.get(para)!);
  return { db, id };
}

const agentes = {
  sup: { passos: [msg(10, PEDIDO), ...fala(15, 20)], usos: [[15]] as [number][] },
  w1: { passos: fala(15, 20, 25, 30), usos: [[15]] as [number][] },
};
const bot: Sessao = {
  kind: "bot",
  passos: [
    msg(0, "crie a vitrine da Loja Aurora"), ...cmd(2, 3, 'orca bot item comment 7 "anotado"'), ...fala(4),
    msg(22, EMAIL), ...fala(28),
    msg(40, "[Orca: Item #7 is In progress but nothing is running for it.]"), ...fala(43),
    msg(60, "junte os dois"), ...cmd(61, 62, "orca bot item set 7 --status done; orca bot item set 8 --status done"),
    msg(70, "olhe o 7 e anote no 8"), ...cmd(71, 72, "orca bot item show 7; orca bot item comment 8 x"),
    msg(80, "como está?"), ...cmd(81, 82, "orca bot item show 7"),
    msg(300, "relembre"), ...cmd(301, 305, "orca bot item show 7"),
  ],
  usos: [[2], [61], [81], [301]],
};
const completa = () => cena({ ...agentes, bot }, [item()], [["sup", "w1"], ["bot", "sup"]]);
const min = (ms: number | null) => (ms === null ? null : ms / MIN);
const da = (db: ReturnType<typeof openDb>, n = 7, agora = 500) => composicaoDaTarefa(db, n, T0 + agora * MIN)!;

describe("composicaoDaTarefa", () => {
  test("B-1 o trabalho dos agentes é o da arquitetura e o de runTree; o custo também", () => {
    const { db, id } = completa();
    const c = da(db);
    const arq = tarefaArquitetura(db, 7)!;
    expect(arq.despachos).toHaveLength(1);
    expect(c.agentes.ms).toBe(arq.despachos[0]!.tempo.trabalhoMs);
    expect(c.agentes.ms).toBe(runTree(db, id.get("sup")!).tempo.trabalhoMs);
    expect([min(c.agentes.ms), min(c.agentes.somaMs), c.agentes.sessoes]).toEqual([20, 25, 2]);
    expect([c.agentes.nanoUsd, c.agentes.chamadas]).toEqual([arq.tarefa.total.nanoUsd, 2]);
    expect(c.agentes.nanoUsd).toBe(4e9); // duas chamadas de 1 milhão de tokens de entrada a US$ 2
  });

  test("B-2 pessoa, outro agente e aviso automático ficam separados; turno de duas tarefas fica à parte", () => {
    const { db } = completa();
    const c = da(db);
    expect([min(c.comBots.ms), c.comBots.turnos]).toEqual([6, 2]); // 0 a 4 e 80 a 82
    expect([min(c.entreBots.ms), c.entreBots.turnos]).toEqual([6, 1]);
    expect([min(c.avisos.ms), c.avisos.turnos]).toEqual([3, 1]);
    expect(c.turnosAmbiguos).toBe(1);
    // o que grava vale sobre o que só lê: o turno de 70 é da tarefa 8
    expect(c.comBots.chamadas).toBe(2);
    expect(c.comBots.nanoUsd).toBe(4e9);
  });

  test("B-2 quem abre o turno", () => {
    expect(abreTurno("[Orca: your other chats active:\n- [x] y]\n\nfaça isso")?.de).toBe("comBots");
    expect(abreTurno("[Orca: you are in your first run]\n\n──── From: structworker_1 (status) ────")?.de).toBe("entreBots");
    expect(abreTurno("[Orca sent this automation run. No person sent it.]\n\nrode o relatório")?.de).toBe("avisos");
    expect(abreTurno("──── From: ORCA:ITEMS (orca:items) (status) ────")?.de).toBe("avisos");
    expect(abreTurno("[Orca: your items in Needs you")?.de).toBe("avisos"); // bloco cortado nunca vira pessoa
    for (const corpo of ["[Image: source: /tmp/x.png]", "This session is being continued from a previous one", "<task-notification>x</task-notification>"])
      expect(abreTurno(corpo)).toBeNull();
  });

  test("S1 turno de duas tarefas: tempo e custo à vista, fora das outras partes e do parado", () => {
    const { db } = cena({ ...agentes, bot: { ...bot, usos: [...bot.usos!, [62, "modelo-inventado"]] } }, [item()], [["sup", "w1"], ["bot", "sup"]]);
    const c = da(db);
    expect(c.ambiguos).toMatchObject({ turnos: 1, ms: 2 * MIN, noRelogioMs: 2 * MIN, nanoUsd: 2e9, chamadas: 2, semPreco: 1, motivo: null });
    expect([c.comBots.chamadas, c.comBots.nanoUsd, c.turnosAmbiguos]).toEqual([2, 4e9, 1]);
    const partes = [c.agentes, c.comBots, c.entreBots, c.avisos, c.ambiguos].reduce((s, p) => s + p.noRelogioMs!, 0);
    expect(partes + c.parado.ms!).toBe(c.relogio.totalMs);
    const sem = da(cena({ ...agentes }, [item()], [["sup", "w1"]]).db).ambiguos;
    expect([sem.turnos, sem.ms, sem.noRelogioMs, sem.nanoUsd, sem.motivo]).toEqual([null, null, null, null, "sem-conversa"]);
  });

  test("S3 a situação da tarefa é lida no instante pedido, não no relógio do processo", () => {
    // a resposta não muda com `voltas` (só mexe em tarefa aberta, que segue aberta): o que se prova é o instante passado
    const { db } = completa();
    da(db, 7, 50);
    expect(vi.mocked(tarefasDoOrca)).toHaveBeenLastCalledWith(db, T0 + 50 * MIN);
  });

  test("B-3 o relógio fecha: as partes mais o parado somam o total, e a sobreposição é dita", () => {
    const c = da(completa().db);
    const partes = [c.agentes, c.comBots, c.entreBots, c.avisos, c.ambiguos].map((p) => min(p.noRelogioMs));
    expect(partes).toEqual([20, 6, 0, 3, 2]);
    expect(partes.reduce((s, v) => s! + v!, 0)! + min(c.parado.ms)!).toBe(min(c.relogio.totalMs));
    expect(c.sobreposicoes).toEqual([{ partes: ["agentes", "entreBots"], ms: 6 * MIN }]);
  });

  test("B-4 concluída vai até a conclusão e o que veio depois sai à parte; aberta vai até agora", () => {
    const c = da(completa().db);
    expect([c.relogio.inicio, c.relogio.fim, c.relogio.aberta, min(c.depoisDoFimMs)]).toEqual([iso(0), iso(200), false, 5]);
    const aberta = da(cena({ ...agentes }, [item({ status: "in_progress", historico: HISTORICO.slice(0, 2) })], [["sup", "w1"]]).db);
    expect([aberta.relogio.fim, aberta.relogio.aberta, min(aberta.relogio.totalMs)]).toEqual([iso(500), true, 500]);
    const semHora = da(cena({ ...agentes }, [item({ historico: undefined })], [["sup", "w1"]]).db);
    expect([semHora.relogio.fim, semHora.relogio.motivo]).toEqual([iso(30), "sem-hora-de-fim"]);
  });

  test("B-5 sem evidência é null com motivo, nunca zero", () => {
    const vazia = da(cena({}, [item({ dispatches: [] })]).db);
    expect([vazia.agentes.ms, vazia.agentes.nanoUsd, vazia.agentes.motivo]).toEqual([null, null, "sem-execucao"]);
    expect([vazia.comBots.ms, vazia.comBots.motivo]).toEqual([null, "sem-conversa"]);
    expect([vazia.parado.ms, vazia.parado.motivo, vazia.depoisDoFimMs]).toEqual([null, "sem-trabalho", null]);
    const semPedido = da(cena({ ...agentes }, [item({ createdAt: null })], [["sup", "w1"]]).db);
    expect([semPedido.relogio.totalMs, semPedido.relogio.motivo, semPedido.agentes.noRelogioMs, semPedido.parado.ms]).toEqual([null, "sem-data-do-pedido", null, null]);
    expect(min(semPedido.agentes.ms)).toBe(20);
    expect(composicaoDaTarefa(cena({}).db, 99, T0)).toBeNull();
  });

  test("B-6 o parado se divide em esperando você, esperando outro e sem registro", () => {
    const c = da(completa().db);
    expect([min(c.parado.ms), min(c.parado.esperandoVoceMs), min(c.parado.esperandoOutroMs), min(c.parado.semRegistroMs)]).toEqual([169, 30, 10, 129]);
    // pergunta aberta da sessão, sem needs_you no item, também é espera por você
    const perguntou = { sup: { passos: [msg(10, PEDIDO), ...ferramenta(11, 51, "AskUserQuestion", "{}"), ...fala(52)] } };
    const q = da(cena(perguntou, [item({ historico: HISTORICO.slice(0, 2), status: "in_progress" })]).db, 7, 60);
    expect([min(q.agentes.ms), min(q.parado.esperandoVoceMs)]).toEqual([2, 40]);
    const sem = da(cena({ ...agentes }, [item({ historico: undefined })], [["sup", "w1"]]).db);
    expect([sem.parado.esperandoVoceMs, sem.parado.semRegistroMs, sem.parado.motivoEspera]).toEqual([null, null, "sem-historico"]);
    expect(sem.parado.ms).not.toBeNull();
  });

  test("S6 sem histórico do Orca, os eventos gravados dividem o parado e dão a hora de fim", () => {
    const semHistorico = (sessoes: Record<string, Sessao>) => cena(sessoes, [item({ dispatches: [], historico: undefined })]).db;
    const comEventos = (sessoes: Record<string, Sessao>) => {
      const db = semHistorico(sessoes);
      const grava = db.raw.prepare("INSERT INTO item_evento (item, numero, evento, ordem, em, tipo, quem, dados) VALUES ('u7', 7, ?, ?, ?, ?, 'owner', ?)");
      const eventos: [number, string, object][] = [
        [0, "made", { status: "planned" }], [100, "status", { from: "planned", to: "needs_you" }], [130, "status", { to: "waiting" }],
        [135, "status", {}], [140, "status", { to: "in_progress" }], [200, "status", { to: "done" }],
      ];
      eventos.forEach(([min, tipo, dados], i) => grava.run(`e${i}`, i, iso(min), tipo, JSON.stringify(dados)));
      return db;
    };
    const vazia = da(comEventos({}));
    expect([vazia.relogio.fim, vazia.relogio.motivo, vazia.parado.ms]).toEqual([iso(200), null, null]);
    const sem = da(semHistorico({ bot }));
    expect([sem.parado.motivoEspera, sem.parado.esperandoVoceMs]).toEqual(["sem-historico", null]);
    const c = da(comEventos({ bot }));
    // o evento sem situação (135) é ignorado: a espera por outro vai até o 140
    expect([min(c.parado.esperandoVoceMs), min(c.parado.esperandoOutroMs), c.parado.motivoEspera]).toEqual([30, 10, null]);
    expect(c.parado.semRegistroMs! + 40 * MIN).toBe(c.parado.ms);
  });

  test("B-7 chamada sem preço é contada e não vira zero", () => {
    const c = da(cena({ sup: { passos: agentes.sup.passos, usos: [[15, "modelo-inventado"]] } }).db);
    expect([c.agentes.nanoUsd, c.agentes.chamadas, c.agentes.semPreco]).toEqual([null, 1, 1]);
  });
});
