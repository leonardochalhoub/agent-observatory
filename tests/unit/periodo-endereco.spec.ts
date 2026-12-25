// Periodo base (item 243 v10, parte 1): o endereço do filtro é o de src/components/tokenomics/filtro.ts, reusado (não copiado).
// Estas são guardas: o contrato já vale na base. Semana é o padrão e não aparece no endereço; entrada ruim cai em Semana; intervalo leva de e ate.
import { expect, test } from "vitest";
import { doEndereco, paraEndereco } from "../../src/components/tokenomics/filtro";

const FABRICAS = ["a", "b"];

test("PE-1 sem período no endereço é Semana, e Semana nunca aparece no endereço (R-2, R-3, guarda)", () => {
  expect(doEndereco("", FABRICAS).p).toBe("semana");
  expect(paraEndereco({ p: "semana", f: "", t: null })).toBe("");
});

test("PE-2 período que não existe, data que não existe e intervalo invertido caem em Semana (B-7, guarda)", () => {
  expect(doEndereco("?periodo=ano", FABRICAS).p).toBe("semana");
  expect(doEndereco("?periodo=intervalo&de=2026-02-30&ate=2026-03-01", FABRICAS).p).toBe("semana");
  expect(doEndereco("?periodo=intervalo&de=2026-12-10&ate=2026-12-01", FABRICAS).p).toBe("semana");
});

test("PE-3 intervalo com de e ate vai e volta pelo endereço, junto da factory (B-6, guarda)", () => {
  const e = doEndereco("?periodo=intervalo&de=2026-12-01&ate=2026-12-10&factory=a", FABRICAS);
  expect(e).toMatchObject({ p: "intervalo", de: "2026-12-01", ate: "2026-12-10", f: "a" });
  expect(paraEndereco(e)).toBe("?periodo=intervalo&de=2026-12-01&ate=2026-12-10&factory=a");
});
