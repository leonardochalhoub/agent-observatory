// Tarefa 414: por que uma tarefa levou o tempo que levou. A conta pura. Tudo inventado (Loja Aurora).
// A comparação de `agente` com `composicaoDaTarefa` está neste arquivo, junto da ligação com o banco.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { composicaoDaTarefa } from "../../src/server/composicao";
import { trechosDe, type Trecho } from "../../src/server/contas-tarefas";
import { openDb } from "../../src/server/db";
import { esperasDaTarefa, esperasDe, trechosDeVaga, type EntradaDasEsperas, type Esperas } from "../../src/server/esperas";
import { tmp } from "./helpers";

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 20, 12);
const iso = (min: number) => new Date(T0 + min * MIN).toISOString();
const t = (de: number, ate: number): Trecho => [T0 + de * MIN, T0 + ate * MIN];
const muda = (min: number, para: string, nota?: string) => ({ em: iso(min), para, nota });
const entrada = (fim: number, mais: Partial<EntradaDasEsperas> = {}): EntradaDasEsperas => ({
  tarefa: 7, inicio: T0, fim: T0 + fim * MIN, aberta: false,
  agentes: [], conversas: [], perguntas: [], vaga: [], mudancas: [], tarefas: [7, 8, 80], ...mais,
});
const linha = (e: Esperas) => e.intervalos.map((i) => [(Date.parse(i.inicio) - T0) / MIN, (Date.parse(i.fim) - T0) / MIN, i.motivo]);
/** Sem buraco nem sobreposição, do começo ao fim, e a soma é o total. */
function confere(e: Esperas) {
  expect(e.intervalos[0]!.inicio).toBe(e.inicio);
  expect(e.intervalos.at(-1)!.fim).toBe(e.fim);
  e.intervalos.slice(1).forEach((i, n) => expect(i.inicio).toBe(e.intervalos[n]!.fim));
  expect(e.intervalos.reduce((s, i) => s + Date.parse(i.fim) - Date.parse(i.inicio), 0)).toBe(e.totalMs);
  expect(Object.values(e.porMotivo).reduce((a, b) => a + b, 0)).toBe(e.totalMs);
}

describe("esperasDe", () => {
  test("só conversas com bot e muito tempo planejada: sem motivo registrado e sem frase", () => {
    const e = esperasDe(entrada(2200, { conversas: [t(0, 4), t(2100, 2104)], mudancas: [muda(0, "planned"), muda(2200, "done")] }));
    expect(linha(e)).toEqual([[0, 4, "conversa-com-bot"], [4, 2100, "sem-motivo"], [2100, 2104, "conversa-com-bot"], [2104, 2200, "sem-motivo"]]);
    expect([e.porMotivo.agente, e.causaMaior, e.melhoria]).toEqual([0, "sem-motivo", null]);
    confere(e);
  });

  test("pessoa, outra tarefa e reabertura sem contar duas vezes", () => {
    const e = esperasDe(entrada(300, {
      agentes: [t(10, 30), t(262, 270)], conversas: [t(25, 35)],
      mudancas: [muda(0, "planned"), muda(5, "in_progress"), muda(40, "needs_you"), muda(100, "waiting", "Espera a tarefa 8"), muda(160, "in_progress"), muda(200, "done"), muda(260, "in_progress"), muda(300, "done")],
    }));
    expect(linha(e)).toEqual([
      [0, 10, "sem-motivo"], [10, 30, "agente"], [30, 35, "conversa-com-bot"], [35, 40, "sem-motivo"], [40, 100, "pessoa"],
      [100, 160, "outra-tarefa"], [160, 262, "sem-motivo"], [262, 270, "agente"], [270, 300, "sem-motivo"],
    ]);
    expect(e.intervalos.find((i) => i.motivo === "outra-tarefa")).toMatchObject({ esperado: "tarefa", tarefa: 8 });
    // sem-motivo domina (152 min) e a frase sai mesmo assim; pessoa e outra-tarefa empatam em 60: vale a ordem
    expect([e.causaMaior, e.melhoria?.ms, e.melhoria?.tarefa]).toEqual(["sem-motivo", 60 * MIN, null]);
    confere(e);
  });

  test("pergunta, vaga e pausa; a frase sai com o tempo da causa maior", () => {
    const e = esperasDe(entrada(420, {
      agentes: [t(10, 20), t(80, 91), t(140, 145), t(400, 410)], perguntas: [t(20, 80)], vaga: [t(90, 140)],
      mudancas: [muda(0, "planned"), muda(10, "in_progress"), muda(150, "waiting", "Pausado a pedido: retomar só quando pedir."), muda(400, "in_progress"), muda(420, "done")],
    }));
    expect(linha(e)).toEqual([
      [0, 10, "sem-motivo"], [10, 20, "agente"], [20, 80, "pessoa"], [80, 91, "agente"], [91, 140, "vaga"], [140, 145, "agente"],
      [145, 150, "sem-motivo"], [150, 400, "pausa"], [400, 410, "agente"], [410, 420, "sem-motivo"],
    ]);
    expect(e.causaMaior).toBe("pausa");
    expect(e.melhoria).toMatchObject({ ms: 250 * MIN, tarefa: null });
    expect(e.melhoria!.frase).toContain("{tempo}");
    confere(e);
  });

  test("em andamento termina no fim recebido; nota que não prova fica sem motivo", () => {
    const e = esperasDe(entrada(500, {
      aberta: true, agentes: [t(10, 20)],
      mudancas: [muda(0, "planned"), muda(100, "waiting", "Falta a fatura"), muda(200, "waiting", "Espera a tarefa 999"), muda(300, "in_progress")],
    }));
    expect([e.aberta, e.fim]).toEqual([true, iso(500)]);
    expect(linha(e)).toEqual([[0, 10, "sem-motivo"], [10, 20, "agente"], [20, 500, "sem-motivo"]]);
    confere(e);
  });

  test("bordas: sem relógio, instante inválido e trecho fora do relógio", () => {
    expect(esperasDe(entrada(100, { inicio: null }))).toMatchObject({ totalMs: null, intervalos: [], causaMaior: null, melhoria: null });
    const e = esperasDe(entrada(100, { agentes: [t(-20, 10), t(90, 200)], mudancas: [{ em: "quebrado", para: "needs_you" }] }));
    expect(linha(e)).toEqual([[0, 10, "agente"], [10, 90, "sem-motivo"], [90, 100, "agente"]]);
  });

  test("o que a nota prova: outra tarefa e pausa, ou sem motivo", () => {
    const motivo = (nota: string) => esperasDe(entrada(10, { mudancas: [muda(0, "waiting", nota)] })).intervalos[0]!.motivo;
    for (const nota of ["Espera a tarefa 8", "A vitrine ser publicada (item 8). O chat dela me avisa.", "Quando a 8 atualizar a prévia, confiro.", "Espera a ordem por cor (80) entrar.", "Entra depois do item 8."])
      expect(motivo(nota), nota).toBe("outra-tarefa");
    for (const nota of ["Pausado: retomar só quando pedir.", "Pausada para respeitar o limite de 5 tarefas. Entra depois da 8.", "Parada a seu pedido às 14h.", "Parado a pedido, sem data.", "Parada por você em 05/01."])
      expect(motivo(nota), nota).toBe("pausa");
    for (const nota of ["Pausa de 05/01: nada novo.", "Parado pelo responsável.", "Parada pelo Vigia, sem nada novo.", "Parada. O resto segue a pedido de outra.", "Espera a resposta da pessoa no item 8.", "Espera a decisão sobre o PR #8 (item 8).", "Espera a tarefa 999", "Espera a tarefa 7", "Falta a nota fiscal"])
      expect(motivo(nota), nota).toBe("sem-motivo");
  });

  test("forma A: reabertura não duplica (segundos)", () => {
    const s = (x: number) => x / 60;
    const e = esperasDe(entrada(135, {
      agentes: [t(s(10), 20), t(35, 45), t(120, 135)],
      mudancas: [muda(0, "planned"), muda(s(10), "in_progress"), muda(20, "needs_you"), muda(35, "in_progress"), muda(45, "done"), muda(120, "in_progress"), muda(135, "done")],
    }));
    expect([e.totalMs, e.porMotivo.agente, e.porMotivo.pessoa, e.porMotivo["sem-motivo"]]).toEqual([8100_000, 2690_000, 900_000, 4510_000]);
    confere(e);
  });

  test("forma B: em andamento, esperando a tarefa 8, termina em agora", () => {
    const base = { aberta: true, agentes: [t(0.5, 40.5)] };
    const e = esperasDe(entrada(120, { ...base, mudancas: [muda(0, "planned"), muda(0.5, "in_progress"), muda(40.5, "waiting", "Espera a tarefa #8 entrar")] }));
    expect([e.totalMs, e.porMotivo["outra-tarefa"], e.melhoria?.tarefa]).toEqual([7200_000, 4770_000, 8]);
    expect(e.melhoria!.frase).toContain("{tarefa}");
    expect(esperasDe(entrada(120, { ...base, mudancas: [muda(0, "planned")] })).porMotivo["sem-motivo"]).toBe(4800_000);
    confere(e);
  });

  test("forma C: reinício; silêncio de até 10 min é trabalho, como na composição", () => {
    const registros = (mins: number[]) => trechosDe(mins.map((m) => T0 + m * MIN));
    const curto = esperasDe(entrada(40, { agentes: registros([0, 5, 10, 15, 20, 27.75, 30, 35, 40]) }));
    expect([curto.porMotivo.agente, curto.porMotivo["sem-motivo"]]).toEqual([2400_000, 0]);
    const longo = esperasDe(entrada(40, { agentes: registros([0, 5, 10, 15, 20, 35, 40]) }));
    expect([longo.porMotivo.agente, longo.porMotivo["sem-motivo"]]).toEqual([1500_000, 900_000]);
  });

  test("trechosDeVaga: da chamada ao primeiro registro depois da resposta", () => {
    const ev = (min: number, type: string, ref: string | null, body: string | null) => ({ ts: iso(min), type, ref, body });
    const eventos = [
      ev(90, "tool_call", "a", "{}"), ev(91, "tool_result", "a", "ESPERANDO VAGA: memória"), ev(140, "message", null, "ok"),
      ev(150, "tool_call", "b", "{}"), ev(151, "tool_result", "b", "o teste cita ESPERANDO VAGA no meio"), ev(200, "message", null, "ok"),
    ];
    expect(trechosDeVaga(eventos)).toEqual([t(90, 140)]);
  });
});

// A conta ligada ao banco: a tarefa 7, com uma sessão de agente, uma de bot, pergunta, vaga, pausa e espera por outra tarefa.
type Passo = { min: number; type: string; name: string; body: string; ref?: string };
const msg = (min: number, body: string): Passo => ({ min, type: "message", name: "user", body });
const fala = (min: number): Passo => ({ min, type: "message", name: "assistant", body: "ok" });
const chamada = (de: number, ate: number, ref: string, name: string, body: string, volta = "ok"): Passo[] =>
  [{ min: de, type: "tool_call", name, body, ref }, { min: ate, type: "tool_result", name, body: volta, ref }];

/** As mudanças da tarefa 7: minuto, tipo e dados. */
const EVENTOS: [number, string, object][] = [
  [0, "made", { status: "planned" }], [5, "status", { from: "planned", to: "in_progress" }],
  [100, "status", { to: "waiting", note: "Pausado a pedido: retomar só quando pedir." }],
  [160, "status", { to: "waiting", note: "Espera a tarefa 8" }],
  [220, "status", { to: "in_progress" }], [300, "status", { to: "done" }],
];
const item = (number: number, mais: Record<string, unknown> = {}) => ({
  uid: `u${number}`, number, title: "Loja Aurora", description: null, status: "done", bot: "bot-a", createdAt: iso(0), updatedAt: iso(300),
  dispatches: number === 7 ? [{ ref: "ctx_aa01", latest: null, title: "", state: "completed", startedAt: iso(9), settledAt: iso(40), pr: null }] : [], ...mais,
});
function banco(eventos: [number, string, object][], mais: Record<string, unknown> = {}) {
  const db = openDb(join(tmp(), "obs.db"));
  db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items: [item(7, mais), item(8)] }));
  const evento = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, ref, src_path, src_line, read_at, key) VALUES (?, ?, ?, ?, ?, ?, 'x', 1, ?, ?)");
  const sessao = (nome: string, kind: string, passos: Passo[]) => {
    const run = Number(db.raw.prepare("INSERT INTO run (external_id, source, kind, started_at, ended_at) VALUES (?, 'claude-code', ?, ?, ?)")
      .run(nome, kind, iso(passos[0]!.min), iso(passos.at(-1)!.min)).lastInsertRowid);
    passos.forEach((p, i) => evento.run(run, iso(p.min), p.type, p.name, p.body, p.ref ?? null, iso(p.min), `${nome}-${i}`));
  };
  sessao("sup", "main", [
    msg(10, "You are working inside Orca.\norca orchestration send --task-id task_1 --dispatch-id ctx_aa01"), fala(15),
    ...chamada(20, 50, "p1", "AskUserQuestion", "{}"),
    ...chamada(60, 61, "v1", "Bash", JSON.stringify({ command: "rode" }), "ESPERANDO VAGA: memória"), fala(90),
  ]);
  sessao("bot", "bot", [msg(230, "crie a vitrine"), ...chamada(231, 232, "b1", "Bash", JSON.stringify({ command: 'orca bot item comment 7 "ok"' })), fala(234)]);
  const grava = db.raw.prepare("INSERT INTO item_evento (item, numero, evento, ordem, em, tipo, quem, dados) VALUES ('u7', 7, ?, ?, ?, ?, 'owner', ?)");
  eventos.forEach(([min, tipo, dados], i) => grava.run(`e${i}`, i, iso(min), tipo, JSON.stringify(dados)));
  return db;
}
const agora = T0 + 500 * MIN;

describe("esperasDaTarefa", () => {
  test("B-1 o tempo dos agentes e o das conversas batem com a composição", () => {
    const db = banco(EVENTOS);
    const c = composicaoDaTarefa(db, 7, agora)!;
    const e = esperasDaTarefa(db, 7, agora)!;
    expect(e.porMotivo.agente).toBe(c.agentes.noRelogioMs);
    expect(e.porMotivo.agente + e.porMotivo["conversa-com-bot"]).toBe(c.relogio.totalMs! - c.parado.ms!);
    expect([e.tarefa, e.aberta, e.inicio, e.fim, e.totalMs]).toEqual([7, false, c.relogio.inicio, c.relogio.fim, c.relogio.totalMs]);
    confere(e);
  });

  test("B-2 pausa, outra tarefa, pergunta e vaga saem com o motivo", () => {
    const e = esperasDaTarefa(banco(EVENTOS), 7, agora)!;
    expect([e.porMotivo.pausa, e.porMotivo["outra-tarefa"], e.porMotivo["conversa-com-bot"]]).toEqual([60 * MIN, 60 * MIN, 4 * MIN]);
    expect(e.porMotivo.pessoa + e.porMotivo.agente).toBeGreaterThanOrEqual(30 * MIN);
    expect(e.intervalos.find((i) => i.motivo === "outra-tarefa")).toMatchObject({ tarefa: 8 });
    expect(JSON.stringify(e)).not.toContain("retomar");
  });

  test("B-2 espera por vaga de uma execução", () => {
    const e = esperasDaTarefa(banco([[0, "made", { status: "planned" }], [300, "status", { to: "done" }]]), 7, agora)!;
    expect(e.porMotivo.vaga + e.porMotivo.agente).toBeGreaterThanOrEqual(30 * MIN);
  });

  test("sem item_evento vale o histórico do item; evento sem situação é ignorado; aberta termina em agora", () => {
    const historico = [{ em: iso(0), para: "planned" }, { em: iso(100), para: "needs_you" }, { em: iso(160), para: "done" }];
    expect(esperasDaTarefa(banco([], { historico }), 7, agora)!.porMotivo.pessoa).toBeGreaterThanOrEqual(60 * MIN);
    const e = esperasDaTarefa(banco([[0, "made", { status: "planned" }], [50, "status", {}]], { status: "in_progress" }), 7, agora)!;
    expect([e.aberta, e.fim]).toEqual([true, iso(500)]);
  });

  test("B-3 número desconhecido é null", () => {
    expect(esperasDaTarefa(banco(EVENTOS), 99, agora)).toBeNull();
  });
});
