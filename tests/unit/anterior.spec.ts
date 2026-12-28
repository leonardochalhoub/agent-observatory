// F13a dashboard-numeros: com o que cada período se compara. Vale o mesmo trecho do período de calendário anterior:
// hoje até as 19h contra ontem até as 19h, e não contra ontem inteiro. Relógio fixo, horário de São Paulo (UTC-3).
import { expect, test } from "vitest";

const sp = (dia: string, hora = "00:00") => new Date(`${dia}T${hora}:00-03:00`);
const trecho = async (chave: string, agora: Date) => {
  const mod: any = await import("../../src/lib/anterior").catch(() => ({}));
  expect(typeof mod.trechoAnterior, "src/lib/anterior.ts exporta trechoAnterior").toBe("function");
  const r = mod.trechoAnterior(chave, agora);
  return [r.from.toISOString(), r.to.toISOString(), r.rotulo];
};
const espera = (de: Date, ate: Date, rotulo: string) => [de.toISOString(), ate.toISOString(), rotulo];

const AGORA = sp("2026-12-22", "19:00"); // terça-feira

test.each([
  ["dia", AGORA, espera(sp("2026-12-21"), sp("2026-12-21", "19:00"), "ontem")],
  ["semana", AGORA, espera(sp("2026-12-14"), sp("2026-12-15", "19:00"), "a semana anterior")],
  ["mes", AGORA, espera(sp("2026-11-01"), sp("2026-11-22", "19:00"), "1 a 22/11")],
  ["6meses", AGORA, espera(sp("2026-01-01"), new Date(sp("2026-01-01").getTime() + (AGORA.getTime() - sp("2026-07-01").getTime())), "os 6 meses anteriores")],
])("AN-1 %s: o mesmo trecho do período anterior", async (chave, agora, esperado) => {
  expect(await trecho(chave, agora)).toEqual(esperado);
});

test("AN-2 virada de semana, de mês e de ano", async () => {
  expect(await trecho("semana", sp("2026-12-21", "00:30"))).toEqual(espera(sp("2026-12-14"), sp("2026-12-14", "00:30"), "a semana anterior"));
  expect(await trecho("mes", sp("2026-12-01", "10:00"))).toEqual(espera(sp("2026-11-01"), sp("2026-11-01", "10:00"), "1/11"));
  expect(await trecho("dia", sp("2027-01-01", "08:00"))).toEqual(espera(sp("2026-12-31"), sp("2026-12-31", "08:00"), "ontem"));
  expect(await trecho("mes", sp("2027-01-05", "08:00"))).toEqual(espera(sp("2026-12-01"), sp("2026-12-05", "08:00"), "1 a 5/12"));
});

test("AN-3 mês anterior mais curto: para no fim dele, sem entrar no mês atual", async () => {
  expect(await trecho("mes", sp("2027-03-31", "12:00"))).toEqual(espera(sp("2027-02-01"), sp("2027-03-01"), "1 a 28/02"));
});
