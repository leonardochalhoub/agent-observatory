// Os períodos novos (24 horas, ontem, 12 meses, geral) no calendário de São Paulo. Datas inventadas.
import { describe, expect, it } from "vitest";
import { trechoAnterior } from "../../src/lib/anterior";
import { periodRange, type PeriodKey } from "../../src/lib/period";

// quarta-feira, 16/12/2026, 15:30 em São Paulo
const AGORA = new Date("2026-12-16T18:30:00.000Z");
const faixa = (chave: string, agora = AGORA) => {
  const r = periodRange(chave as PeriodKey, agora);
  return [r.from.toISOString(), r.to.toISOString(), r.bucket];
};

describe("períodos novos", () => {
  it("PN-1 24h: as 24 horas que acabam no fim do minuto de agora, por hora", () => {
    // 18:30:00Z cai no minuto que acaba às 18:31:00Z; 24 h antes, 18:31:00Z da véspera
    expect(faixa("24h")).toEqual(["2026-12-15T18:31:00.000Z", "2026-12-16T18:31:00.000Z", "hour"]);
    // no mesmo minuto a janela é a mesma, e a conta guardada serve
    expect(faixa("24h", new Date("2026-12-16T18:30:59.999Z"))).toEqual(faixa("24h"));
  });
  it("PN-2 ontem: o dia civil anterior inteiro, também na virada do ano", () => {
    expect(faixa("ontem")).toEqual(["2026-12-15T03:00:00.000Z", "2026-12-16T03:00:00.000Z", "hour"]);
    expect(faixa("ontem", new Date("2027-01-01T03:00:00.000Z"))).toEqual(["2026-12-31T03:00:00.000Z", "2027-01-01T03:00:00.000Z", "hour"]);
  });
  it("PN-3 12 meses: o mês atual e os 11 anteriores, por semana", () => {
    expect(faixa("12meses")).toEqual(["2026-01-01T03:00:00.000Z", "2027-01-01T03:00:00.000Z", "week"]);
  });
  it("PN-4 geral: de 01/01/2020 até o fim de hoje, por semana", () => {
    expect(faixa("geral")).toEqual(["2020-01-01T03:00:00.000Z", "2026-12-17T03:00:00.000Z", "week"]);
  });
  it("PN-5 trecho anterior de 24h, ontem e 12 meses", () => {
    const t = (c: string) => {
      const x = trechoAnterior(c as never, AGORA);
      return [x.from.toISOString(), x.to.toISOString(), x.rotulo];
    };
    expect(t("24h")).toEqual(["2026-12-14T18:31:00.000Z", "2026-12-15T18:31:00.000Z", "as 24 horas anteriores"]);
    expect(t("ontem")).toEqual(["2026-12-14T03:00:00.000Z", "2026-12-15T03:00:00.000Z", "anteontem"]);
    expect(t("12meses").slice(0, 1)).toEqual(["2025-01-01T03:00:00.000Z"]);
    expect(t("12meses")[2]).toBe("os 12 meses anteriores");
  });
  it("PN-6 geral não tem período anterior: o trecho é vazio", () => {
    const x = trechoAnterior("geral" as never, AGORA);
    expect(x.to.getTime()).toBe(x.from.getTime());
  });
});
