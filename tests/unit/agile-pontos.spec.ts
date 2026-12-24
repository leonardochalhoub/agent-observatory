// Aba de épicos, folha agile-registro-pontos: os pontos medidos das etapas aceitas. Etapas inventadas; sem banco.
// Unidades: XS vale 1 e S vale 2. Escala: 1, 2, 3, 5, 8, 13, 21. Minutos padrão das etapas de teste: 20 (sem ajuste).
import { expect, test } from "vitest";
import { medida } from "../../src/server/agile/pontos";
import type { Etapa } from "../../src/server/etapas";

const etapa = (tamanho: "XS" | "S", minutos = 20, aceita = true): Etapa =>
  ({ folha: "folha-inventada", titulo: "Etapa inventada", tamanho, minutos, aceita, inicio: "", fim: "", ciclo: 1, recusa: aceita ? null : "codigo" }) as unknown as Etapa;
const xs = (n: number, minutos = 20) => Array.from({ length: n }, () => etapa("XS", minutos));
const s = (n: number, minutos = 20) => Array.from({ length: n }, () => etapa("S", minutos));

test("P-1 cada degrau da tabela: até 1 → 1, 2 → 2, 3 → 3, até 6 → 5, até 14 → 8, até 29 → 13, acima → 21", () => {
  const casos: [string, Etapa[], number][] = [
    ["1 XS = 1 unidade", xs(1), 1],
    ["2 XS = 2 unidades", xs(2), 2],
    ["1 XS + 1 S = 3 unidades", [...xs(1), ...s(1)], 3],
    ["3 S = 6 unidades", s(3), 5],
    ["7 S = 14 unidades", s(7), 8],
    ["8 S = 16 unidades", s(8), 13],
    ["14 S = 28 unidades", s(14), 13],
    ["15 S = 30 unidades", s(15), 21],
  ];
  for (const [nome, etapas, quer] of casos) expect(medida(etapas)?.valor, nome).toBe(quer);
});

test("P-2 média abaixo de 10 min desce um degrau; acima de 60 sobe um; no fim da escala não sai dela", () => {
  // 2 S = 4 unidades = degrau 5. Média 5 min (< 10): desce para 3.
  expect(medida(s(2, 5))).toMatchObject({ valor: 3, ajuste: "curtas" });
  // 2 S, média 90 min (> 60): sobe para 8.
  expect(medida(s(2, 90))).toMatchObject({ valor: 8, ajuste: "longas" });
  // 1 XS = 1 unidade = degrau 1. Média 3 min: desce, mas 1 é o primeiro degrau: fica em 1 e sem ajuste.
  expect(medida(xs(1, 3))).toMatchObject({ valor: 1, ajuste: null });
  // 1 XS, média 90 min: sobe para 2.
  expect(medida(xs(1, 90))).toMatchObject({ valor: 2, ajuste: "longas" });
});

test("P-3 a média soma as recusadas: 1 XS aceita de 20 min + 1 XS recusada de 50 min = média 70 (> 60): sobe de 1 para 2", () => {
  // sem as recusadas a média seria 20 (sem ajuste) e o valor seria 1
  expect(medida([etapa("XS", 20, true), etapa("XS", 50, false)])).toMatchObject({ valor: 2, minutos: 70, ajuste: "longas" });
});

test("P-4 recusadas não entram nas unidades nem nas contagens", () => {
  // 1 XS aceita + 1 S recusada: 1 unidade, 1 XS, 0 S
  expect(medida([etapa("XS", 20, true), etapa("S", 20, false)])).toMatchObject({ valor: 1, xs: 1, s: 0 });
});

test("P-5 sem etapa aceita não há medida", () => {
  expect(medida([etapa("S", 20, false)])).toBeNull();
  expect(medida([])).toBeNull();
});

test("P-6 contagens por tamanho: 1 XS + 2 S aceitas = 5 unidades = degrau 5", () => {
  expect(medida([...xs(1), ...s(2)])).toMatchObject({ valor: 5, xs: 1, s: 2 });
});
