// Aba Agile, folha 1 (item B da SPEC_F86): as passagens, o custo e os agentes de cada épico, pela função pura e pelo banco. Dados inventados.
// B = 20/12/2026 12:00 UTC (9:00 de Brasília). Cada "h" soma uma hora (3.600.000 ms). Um dólar são 1.000.000.000 nano.
import { describe, expect, test, vi, beforeAll, afterAll } from "vitest";
import { montaTrabalho, trabalho, type EntradaDoTrabalho } from "../../src/server/agile/trabalho";
import type { EventoDaTarefa } from "../../src/server/agile/arvore";
import { config, ingest, tmp } from "./helpers";

const B = Date.parse("2026-12-20T12:00:00Z");
const ms = (h: number): number => B + h * 3_600_000;
const iso = (h: number): string => new Date(ms(h)).toISOString();
const NANO = 1_000_000_000;

/** Situação gravada pelo evento `status` (campo `to`). */
const st = (numero: number, h: number, to: string): EventoDaTarefa => ({ numero, tipo: "status", em: iso(h), dados: { to } });
/** Situação gravada pelo evento `made` (campo `status`). */
const made = (numero: number, h: number, status: string): EventoDaTarefa => ({ numero, tipo: "made", em: iso(h), dados: { status } });

function entrada(over: Partial<EntradaDoTrabalho> = {}): EntradaDoTrabalho {
  return { historias: [], eventos: [], execucoes: new Map(), chamadas: new Map(), epicos: [], ...over };
}

describe("passagens (B: situações e tempo)", () => {
  test("TR-1 cada situação vira a sua passagem; waiting e needs_you são a mesma espera e não abrem passagem nova", () => {
    const r = montaTrabalho(entrada({
      historias: [{ numero: 301, epico: null }],
      eventos: [made(301, 0, "planned"), st(301, 1, "in_progress"), st(301, 2, "waiting"), made(301, 3, "needs_you"), st(301, 4, "done")],
    }));
    // h0 planejada; h1 andamento; h2 a h4 esperando (needs_you em h3 é a mesma situação); h4 concluída, aberta
    expect(r.passagens["301"]).toEqual([
      [ms(0), ms(1), "planejada"],
      [ms(1), ms(2), "andamento"],
      [ms(2), ms(4), "esperando"],
      [ms(4), null, "concluida"],
    ]);
  });

  test("TR-2 palavra desconhecida é ignorada e a passagem anterior continua", () => {
    const r = montaTrabalho(entrada({
      historias: [{ numero: 302, epico: null }],
      eventos: [st(302, 0, "in_progress"), st(302, 1, "bogus"), st(302, 2, "done")],
    }));
    // "bogus" não abre nada: andamento de h0 a h2, depois concluída em aberto
    expect(r.passagens["302"]).toEqual([[ms(0), ms(2), "andamento"], [ms(2), null, "concluida"]]);
  });

  test("TR-3 situação igual à anterior não abre passagem nova", () => {
    const r = montaTrabalho(entrada({
      historias: [{ numero: 303, epico: null }],
      eventos: [st(303, 0, "in_progress"), made(303, 1, "in_progress"), st(303, 2, "in_progress"), st(303, 3, "done")],
    }));
    expect(r.passagens["303"]).toEqual([[ms(0), ms(3), "andamento"], [ms(3), null, "concluida"]]);
  });

  test("TR-4 hora que volta: o evento que chega com hora menor vale a hora da anterior", () => {
    const r = montaTrabalho(entrada({
      historias: [{ numero: 304, epico: null }],
      eventos: [st(304, 2, "in_progress"), st(304, 1, "done")],
    }));
    // done em h1 vira h2 (a anterior); a andamento de h2 a h2 tem duração zero e sai
    expect(r.passagens["304"]).toEqual([[ms(2), null, "concluida"]]);
  });

  test("TR-5 duração zero sai: duas mudanças no mesmo instante ficam só com a última", () => {
    const r = montaTrabalho(entrada({
      historias: [{ numero: 305, epico: null }],
      eventos: [made(305, 0, "planned"), st(305, 0, "in_progress"), st(305, 2, "done")],
    }));
    // planejada de h0 a h0 (zero, sai); andamento de h0 a h2 (2 h); concluída desde h2
    expect(r.passagens["305"]).toEqual([[ms(0), ms(2), "andamento"], [ms(2), null, "concluida"]]);
  });

  test("TR-6 reaberta: a história volta a andamento e cada passagem anterior fica com o seu fim", () => {
    const r = montaTrabalho(entrada({
      historias: [{ numero: 306, epico: null }],
      eventos: [st(306, 0, "in_progress"), st(306, 2, "done"), st(306, 5, "in_progress")],
    }));
    expect(r.passagens["306"]).toEqual([[ms(0), ms(2), "andamento"], [ms(2), ms(5), "concluida"], [ms(5), null, "andamento"]]);
  });

  test("TR-7 tarefa sem evento não tem passagem e não derruba a conta; evento de tarefa fora da árvore não entra", () => {
    const r = montaTrabalho(entrada({
      historias: [{ numero: 307, epico: "EP-5" }],
      epicos: [{ chave: "EP-5", prontoQuando: "" }],
      eventos: [st(999, 0, "in_progress")],
    }));
    expect(r.passagens).toEqual({});
    expect(r.epicos["EP-5"]).toEqual({ nanoUsd: null, semPreco: 0, agentes: 0, prontoQuando: "" }); // "" só porque o épico não veio em `epicos`
  });

  test("TR-8 cancelada entra nas passagens com a situação cancelada e conta no custo do épico", () => {
    const r = montaTrabalho(entrada({
      historias: [{ numero: 308, epico: "EP-4" }],
      epicos: [{ chave: "EP-4", prontoQuando: "" }],
      eventos: [st(308, 0, "in_progress"), st(308, 1, "canceled")],
      execucoes: new Map([[308, [9008]]]),
      chamadas: new Map([[9008, [{ nanoUsd: 700_000_000, noTokens: false }]]]),
    }));
    // andamento de h0 a h1; cancelada aberta desde h1. Custo: 0,70 US$ (700.000.000 nano), uma execução, um agente
    expect(r.passagens["308"]).toEqual([[ms(0), ms(1), "andamento"], [ms(1), null, "cancelada"]]);
    expect(r.custos["308"]).toBe(700_000_000);
    expect(r.epicos["EP-4"]).toEqual({ nanoUsd: 700_000_000, semPreco: 0, agentes: 1, prontoQuando: "" });
  });
});

describe("custo e agentes (B: execução repetida, sem preço)", () => {
  test("TR-9 execução repetida entre histórias do mesmo épico conta uma vez", () => {
    const r = montaTrabalho(entrada({
      historias: [{ numero: 401, epico: "EP-1" }, { numero: 402, epico: "EP-1" }],
      epicos: [{ chave: "EP-1", prontoQuando: "" }],
      execucoes: new Map([[401, [9001, 9002]], [402, [9002]]]),
      chamadas: new Map([
        [9001, [{ nanoUsd: 2 * NANO, noTokens: false }]], // 2,00 US$
        [9002, [{ nanoUsd: 1_500_000_000, noTokens: false }, { nanoUsd: 500_000_000, noTokens: false }]], // 1,50 + 0,50 = 2,00 US$
      ]),
    }));
    // por história: 401 = 2 + 2 = 4,00 US$; 402 = 2,00 US$ (a 9002 de novo)
    expect(r.custos).toEqual({ "401": 4_000_000_000, "402": 2_000_000_000 });
    // épico: 9001 + 9002 uma vez = 2 + 2 = 4,00 US$ (somar por história daria 6,00); 2 agentes
    expect(r.epicos["EP-1"]).toEqual({ nanoUsd: 4_000_000_000, semPreco: 0, agentes: 2, prontoQuando: "" });
  });

  test("TR-10 chamada sem preço: semPreco conta a sem preço que tem tokens; o custo é a soma das com preço", () => {
    const r = montaTrabalho(entrada({
      historias: [{ numero: 403, epico: "EP-2" }],
      epicos: [{ chave: "EP-2", prontoQuando: "" }],
      execucoes: new Map([[403, [9003]]]),
      chamadas: new Map([[9003, [
        { nanoUsd: 300_000_000, noTokens: false }, // 0,30 US$
        { nanoUsd: null, noTokens: false }, // sem preço: falta conta
        { nanoUsd: null, noTokens: true }, // sem tokens: não é "sem preço"
      ]]]),
    }));
    expect(r.epicos["EP-2"]).toEqual({ nanoUsd: 300_000_000, semPreco: 1, agentes: 1, prontoQuando: "" });
    expect(r.custos["403"]).toBe(300_000_000);
  });

  test("TR-11 nanoUsd é nulo quando nenhuma chamada tem preço; execução só com chamada sem tokens conta como agente", () => {
    const r = montaTrabalho(entrada({
      historias: [{ numero: 404, epico: "EP-3" }, { numero: 405, epico: "EP-3" }],
      epicos: [{ chave: "EP-3", prontoQuando: "" }],
      execucoes: new Map([[404, [9004]], [405, [9005]]]),
      chamadas: new Map([[9004, [{ nanoUsd: null, noTokens: false }]], [9005, [{ nanoUsd: null, noTokens: true }]]]),
    }));
    // 9004: 1 sem preço (semPreco 1). 9005: só sem tokens (semPreco 0). Os dois têm chamada: 2 agentes. Nenhum preço: nulo, nunca zero
    expect(r.epicos["EP-3"]).toEqual({ nanoUsd: null, semPreco: 1, agentes: 2, prontoQuando: "" });
    expect(r.custos).toEqual({});
  });

  test("TR-12 épico sem execução: custo nulo, nenhum agente; a história sem custo não entra em custos", () => {
    const r = montaTrabalho(entrada({
      historias: [{ numero: 406, epico: "EP-7" }],
      epicos: [{ chave: "EP-7", prontoQuando: "" }],
      execucoes: new Map([[406, []]]),
    }));
    expect(r.epicos["EP-7"]).toEqual({ nanoUsd: null, semPreco: 0, agentes: 0, prontoQuando: "" });
    expect(r.custos).toEqual({});
  });
});

describe("épicos (B: pronto quando, todo épico tem entrada)", () => {
  test("TR-13 todo épico recebido tem a sua entrada, com o pronto quando dele, mesmo sem história", () => {
    const r = montaTrabalho(entrada({
      epicos: [{ chave: "EP-1", prontoQuando: "Pão pronto na hora certa" }, { chave: "EP-6", prontoQuando: "" }],
    }));
    expect(Object.keys(r.epicos).sort()).toEqual(["EP-1", "EP-6"]);
    expect(r.epicos["EP-1"]).toEqual({ nanoUsd: null, semPreco: 0, agentes: 0, prontoQuando: "Pão pronto na hora certa" });
    expect(r.epicos["EP-6"]).toEqual({ nanoUsd: null, semPreco: 0, agentes: 0, prontoQuando: "" });
  });
});

describe("trabalho(db) com o banco de teste", () => {
  // Sem registro da Factory: a pasta vem vazia, para o teste não ler a do computador
  beforeAll(() => {
    vi.stubEnv("OBS_AGILE", tmp());
  });
  afterAll(() => {
    vi.unstubAllEnvs();
  });

  const item = (uid: string, number: number, status: string) => ({
    uid, number, owner: { botId: "id-bot-a", name: "bot-a" }, title: `Cartão ${number}`, description: null, doneMeans: "feito", status, links: [], dispatches: [],
    createdAt: ms(-24), updatedAt: ms(-24), lastActivityAt: ms(-24), closedAt: null,
  });

  test("TR-14 trabalho(db) lê as situações de item_evento na ordem, ignora palavra e tarefa sem evento", async () => {
    const dir = tmp();
    const { db } = await ingest(config(dir));
    db.raw.prepare("INSERT OR REPLACE INTO meta VALUES ('orca', ?)").run(JSON.stringify({
      items: [item("u1", 1, "done"), item("u2", 2, "planned"), item("u3", 3, "planned")], chats: {}, worktrees: [],
    }));
    // u1: planned (made), in_progress, done, e um comentário que não é situação. u2: só uma palavra desconhecida. u3: nenhum evento.
    db.raw.exec(`INSERT INTO item_evento (item, numero, evento, ordem, em, tipo, quem, dados) VALUES
      ('u1', 1, 'e1', 1, '${iso(0)}', 'made', 'bot-a', '{"status":"planned"}'),
      ('u1', 1, 'e2', 2, '${iso(1)}', 'status', 'owner', '{"to":"in_progress"}'),
      ('u1', 1, 'e3', 3, '${iso(2)}', 'status', 'owner', '{"to":"done"}'),
      ('u1', 1, 'e4', 4, '${iso(2)}', 'commented', 'owner', '{}'),
      ('u2', 2, 'e5', 5, '${iso(1)}', 'status', 'owner', '{"to":"bogus"}')`);
    const r = trabalho(db);
    // u1: planejada de h0 a h1 (1 h), andamento de h1 a h2 (1 h), concluída desde h2. u2 sem passagem; u3 sem evento
    expect(r.passagens).toEqual({ "1": [[ms(0), ms(1), "planejada"], [ms(1), ms(2), "andamento"], [ms(2), null, "concluida"]] });
    expect(r.custos).toEqual({});
    expect(r.epicos).toEqual({});
  });
});
