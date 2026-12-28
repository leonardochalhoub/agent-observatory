// Folha quadro-de-projeto (tarefa 333, R-4 a R-7): as contas puras do quadro de projeto e a marca de custo parcial. Dados inventados.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { atrasoEmDias, previstosDasSprints, somaDoProjeto } from "../../src/lib/projeto";
import { montaTrabalho, trabalho } from "../../src/server/agile/trabalho";
import { openDb } from "../../src/server/db";
import { desempenho } from "../../src/server/desempenho";
import { tmp } from "./helpers";

const AGORA = "2026-12-23T18:00:00.000Z";
vi.mock("../../src/server/runtime", async (real) => ({ ...(await real<object>()), now: () => new Date("2026-12-23T18:00:00.000Z") }));
vi.mock("../../src/server/etapas", async (real) => ({ ...(await real<object>()), etapasPorTarefa: () => new Map() }));
// 1 pronta em 30 min; 3 pronta sem estimativa; 4 aberta; a 2 e a 6 sem relógio
vi.mock("../../src/server/relogio", () => ({
  relogioPorTarefa: () => {
    const r = (inicio: number, aberta = false) => ({
      inicio, fim: aberta ? Date.parse("2026-12-23T18:00:00.000Z") : inicio + 1_800_000, aberta,
      faixas: [], esperaRegistrada: true, vaga: [], juizes: [], repetidas: [],
    });
    return new Map([[1, r(Date.UTC(2026, 11, 23, 15))], [3, r(Date.UTC(2026, 11, 22, 15))], [4, r(Date.UTC(2026, 11, 23, 16), true)]]);
  },
}));
afterEach(() => void vi.unstubAllEnvs());

const h = (nanoUsd: number | null, pontos: number | null, parcial = false) => ({ nanoUsd, pontos, parcial });

describe("soma do projeto", () => {
  test("PJ-1 soma só o que tem dado, e conta o que falta e o que é parcial", () => {
    expect(somaDoProjeto([h(100, 8), h(50, 5, true), h(null, null)])).toEqual({ historias: 3, nanoUsd: 150, semValor: 1, parciais: 1, pontos: 13, semPontos: 1 });
  });

  test("PJ-2 sem nenhum dado, valor e pontos são nulos, nunca zero; zero de verdade continua zero", () => {
    expect(somaDoProjeto([h(null, null)])).toEqual({ historias: 1, nanoUsd: null, semValor: 1, parciais: 0, pontos: null, semPontos: 1 });
    expect(somaDoProjeto([])).toEqual({ historias: 0, nanoUsd: null, semValor: 0, parciais: 0, pontos: null, semPontos: 0 });
    expect(somaDoProjeto([h(0, 0)])).toMatchObject({ nanoUsd: 0, pontos: 0, semValor: 0, semPontos: 0 });
  });
});

describe("prazo", () => {
  test("PJ-3 previsto é o último dia da sprint da história: a alvo vence a fechada; sem sprint, não há previsto", () => {
    const r = previstosDasSprints({
      factory: "loja-aurora",
      aberta: { ano: 2026, numero: 26, iniciouEm: "2026-12-14T12:00:00Z" },
      proxima: null,
      revisoes: [{ ano: 2026, numero: 25, fechouEm: "2026-12-11T20:00:00Z", feitas: [{ numero: 106, titulo: "a", pontos: 1 }, { numero: 101, titulo: "b", pontos: 1 }], naoTerminadas: [] }],
      membros: [{ numero: 101, depois: false }],
    });
    expect([...r].sort()).toEqual([[101, "2026-12-25"], [106, "2026-12-11"]]);
  });

  test("PJ-4 sem sprint aberta, os membros são os da próxima", () => {
    const r = previstosDasSprints({ factory: "loja-aurora", aberta: null, proxima: { ano: 2026, numero: 26, inicio: "2026-12-14", fim: "2026-12-25", semanas: 2 }, revisoes: [], membros: [{ numero: 7, depois: false }] });
    expect(r.get(7)).toBe("2026-12-25");
  });

  test("PJ-5 atraso em dias: real, ou hoje se em aberto; no prazo é 0; sem previsto é nulo", () => {
    expect(atrasoEmDias("2026-12-11", "2026-12-22", "2026-12-24")).toBe(11);
    expect(atrasoEmDias("2026-12-22", null, "2026-12-24")).toBe(2);
    expect(atrasoEmDias("2026-12-25", "2026-12-23", "2026-12-24")).toBe(0);
    expect(atrasoEmDias("2026-12-24", null, "2026-12-24")).toBe(0);
    expect(atrasoEmDias(null, "2026-12-23", "2026-12-24")).toBeNull();
  });
});

describe("custo parcial", () => {
  test("PJ-6 trabalho marca a história com preço que tem chamada sem preço; sem preço nenhum fica fora de custos e de parciais", () => {
    const r = montaTrabalho({
      historias: [{ numero: 1, epico: null }, { numero: 2, epico: null }, { numero: 3, epico: null }],
      eventos: [],
      execucoes: new Map([[1, [10]], [2, [20]], [3, [30]]]),
      chamadas: new Map([
        [10, [{ nanoUsd: 5, noTokens: false }, { nanoUsd: null, noTokens: false }]],
        [20, [{ nanoUsd: 7, noTokens: false }, { nanoUsd: null, noTokens: true }]],
        [30, [{ nanoUsd: null, noTokens: false }]],
      ]),
      epicos: [],
    });
    expect(r.custos).toEqual({ "1": 5, "2": 7 });
    expect(r.parciais).toEqual([1]);
  });
});

describe("tempo previsto e real", () => {
  test("PJ-7 trabalho dá os minutos previsto e real da aba Desempenho; sem dado é nulo, e sem nenhum a tarefa não entra", () => {
    const dir = tmp();
    const banco = join(dir, "obs.db");
    const db = openDb(banco);
    const items = [1, 2, 3, 4, 6].map((number) => ({
      uid: `u${number}`, number, title: `Horta ${number}`, description: null, status: number === 4 ? "in_progress" : "done",
      bot: "bot-a", createdAt: AGORA, updatedAt: AGORA, dispatches: [],
    }));
    db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items }));
    const fato = (tarefa: number, previsto_min: number) => JSON.stringify({ fato: "estimativa", tarefa, previsto_min, pontos: 3, quando: "antes", hora: "2026-12-21T12:00:00.000Z" });
    writeFileSync(join(dir, "desempenho.jsonl"), `${fato(1, 150)}\n${fato(4, 45)}\n${fato(6, 60)}\n`);
    writeFileSync(join(dir, "factories.yaml"), "factories: []\n");
    vi.stubEnv("OBS_DB", banco);
    vi.stubEnv("OBS_AGILE", dir);
    vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
    vi.stubEnv("FABRICA_DESEMPENHO_DIR", dir);

    const daAba = new Map(desempenho(db, { periodo: "6meses", factory: null }, new Date(AGORA)).tarefas.map((l) => [l.tarefa, l]));
    const { tempos } = trabalho(db);
    expect(tempos).toEqual({
      "1": { previstoMin: 150, realMin: 30, aberta: false },
      "3": { previstoMin: null, realMin: 30, aberta: false },
      "4": { previstoMin: 45, realMin: daAba.get(4)!.realMin, aberta: true },
      "6": { previstoMin: 60, realMin: null, aberta: true },
    });
    for (const n of [1, 3, 4]) expect(tempos[String(n)]).toMatchObject({ previstoMin: daAba.get(n)!.previstoMin, realMin: daAba.get(n)!.realMin });
  });
});
