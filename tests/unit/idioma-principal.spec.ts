// F28 idioma-principal: números, datas e regras da página principal nos três idiomas. O português fica como sempre foi.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { dataCurta, dateTime, diaCurto, duration, int, LABELS, signed, STATUS, usd, value } from "../../src/components/format";
import { datas, define, traduz } from "../../src/lib/idioma";
import { ha, linhaDoAceite, PERIODOS, variacao } from "../../src/lib/indicadores";
import { TEXTO_FONTE } from "../../src/lib/papel";
import { FIELD_RULES } from "../../src/server/metrics";

const PASTA = join(__dirname, "..", "..", "src", "i18n");
const CHAVES = new Set(readdirSync(PASTA).filter((f) => f.endsWith(".json")).flatMap((f) => Object.keys(JSON.parse(readFileSync(join(PASTA, f), "utf8")))));
const INSTANTE = "2026-12-22T22:05:09.000Z"; // 22/12/2026 19:05:09 em São Paulo
const em = <T>(i: "pt" | "es" | "en", f: () => T): T => { define(i); try { return f(); } finally { define("pt"); } };

afterEach(() => define("pt"));

describe("IU-1: números e dinheiro na forma do idioma; a moeda continua ≈ US$", () => {
  const todos = () => [int(1491), int(1_234_567), int(null), usd(12_873_880_000_000), usd(40_000), usd(null), usd(5_000_000_000, 3), signed(-1.5)];
  test.each([
    ["pt", ["1.491", "1.234.567", "sem dado", "≈ US$ 12.873,88", "≈ US$ 0,00004", "sem dado", "≈ US$ 5,00 parcial (3 sem dado)", "−US$ 1,50"]],
    ["es", ["1491", "1.234.567", "sin datos", "≈ 12.873,88\u00a0US$", "≈ 0,00004\u00a0US$", "sin datos", "≈ 5,00\u00a0US$ parcial (3 sin datos)", "−1,50\u00a0US$"]],
    ["en", ["1,491", "1,234,567", "no data", "≈ US$ 12,873.88", "≈ US$ 0.00004", "no data", "≈ US$ 5.00 partial (3 without data)", "−US$ 1.50"]],
  ] as const)("%s", (i, esperado) => expect(em(i, todos)).toEqual(esperado));
  test("os campos de uma métrica sem valor, ou que ainda não rodou, também", () => {
    const m = { tokens: { input: null, output: 7, cacheWriteShort: null, cacheWriteLong: null, cacheRead: null, reasoning: null, total: null }, nanoUsd: null, missing: 0, calls: 0, agents: 0, startedAt: null, endedAt: null, durationMs: null } as never;
    const ler = () => [value(m, "input"), value(m, "output"), value(m, "fim", true), value(m, "usd", false, true), value(m, "inexistente")];
    expect(em("en", ler)).toEqual(["no data", "7", "in progress", "has not run yet", "no data"]);
    expect(em("es", ler)).toEqual(["sin datos", "7", "en curso", "aún no se ha ejecutado", "sin datos"]);
    expect(em("pt", ler)).toEqual(["sem dado", "7", "em andamento", "ainda não rodou", "sem dado"]);
  });
});

describe("IU-2: datas na ordem do idioma, sempre no horário de São Paulo", () => {
  const todas = () => [dateTime(INSTANTE), dataCurta(INSTANTE), diaCurto("2026-12-20"), dateTime(null), dataCurta(null), diaCurto("ontem"), duration(null)];
  test.each([
    ["pt", ["22/12/2026 19:05:09", "22/12 19:05", "20/12", "sem dado", "sem dado", "sem dado", "sem dado"]],
    ["es", ["22/12/2026 19:05:09", "22/12 19:05", "20/12", "sin datos", "sin datos", "sin datos", "sin datos"]],
    ["en", ["12/22/2026 07:05:09 PM", "12/22 07:05 PM", "12/20", "no data", "no data", "no data", "no data"]],
  ] as const)("%s", (i, esperado) => expect(em(i, todas)).toEqual(esperado));
  test("períodos escritos pelo servidor", () => {
    const casos = ["22/12/2026", "21/12/2026 a 27/12/2026", "1 a 22/11", "1/11", "sem data nenhuma"];
    expect(em("en", () => casos.map(datas))).toEqual(["12/22/2026", "12/21/2026 to 12/27/2026", "11/1 to 11/22", "11/1", "sem data nenhuma"]);
    for (const i of ["pt", "es"] as const) expect(em(i, () => casos.map(datas)), i).toEqual(casos);
  });
});

describe("IU-3: as linhas dos indicadores", () => {
  const agora = Date.parse(INSTANTE);
  const antes = (min: number) => new Date(agora - min * 60_000).toISOString();
  const todas = (rotulo: string) => () => [
    variacao(120, 100, rotulo), variacao(80, 100, rotulo), variacao(0, 0, rotulo), variacao(5, 0, rotulo), variacao(5, null, rotulo),
    linhaDoAceite({ aceitas: 1510, total: 1870 }, { aceitas: 70, total: 142 }), linhaDoAceite({ aceitas: 1, total: 1 }, null), linhaDoAceite({ aceitas: 51, total: 100 }, { aceitas: 50, total: 100 }), linhaDoAceite({ aceitas: 0, total: 0 }, null),
    ...[0, 5, 130, 1500, 4000].map((m) => ha(antes(m), agora)),
  ];
  test("em inglês", () => {
    expect(em("en", todas("yesterday"))).toEqual([
      "▲ 20% vs. yesterday", "▼ 20% vs. yesterday", "0% vs. yesterday", "before: 0", null,
      "1,510 of 1,870 steps · ▲ 32 points", "1 of 1 step", "51 of 100 steps · ▲ 1 point", "no steps in this period",
      "now", "5 min ago", "2 h ago", "1 day ago", "2 days ago",
    ]);
  });
  test("em espanhol", () => {
    expect(em("es", todas("ayer"))).toEqual([
      "▲ 20% vs. ayer", "▼ 20% vs. ayer", "0% vs. ayer", "antes: 0", null,
      "1510 de 1870 etapas · ▲ 32 puntos", "1 de 1 etapa", "51 de 100 etapas · ▲ 1 punto", "ninguna etapa en el período",
      "ahora", "hace 5 min", "hace 2 h", "hace 1 día", "hace 2 días",
    ]);
  });
  test("os nomes guardados em constantes são chaves da tabela, para trocar junto com o idioma", () => {
    for (const nome of [...Object.values(LABELS), ...Object.values(STATUS), ...PERIODOS.flatMap(([, a, b]) => [a, b])]) expect(CHAVES.has(nome), nome).toBe(true);
  });
});

describe("IU-4: a regra de cada número, que vem pronta do servidor", () => {
  test("toda regra e toda fonte de especialista estão na tabela", () => {
    for (const regra of [...Object.values(FIELD_RULES), ...Object.values(TEXTO_FONTE)]) {
      expect(CHAVES.has(regra), regra).toBe(true);
      for (const i of ["es", "en"] as const) expect(em(i, () => traduz(regra)), `${i}: ${regra}`).not.toBe(regra);
    }
  });
  test("as regras montadas com o período e a faixa também, e a data fica na ordem do idioma", () => {
    const regra = "Soma do tempo de parede das execuções (em paralelo contam cada uma), cortado nos limites do período (21/12/2026 00:00:00 a 28/12/2026 00:00:00), contando só o trecho dentro da faixa 2026-12-22";
    expect(em("en", () => datas(traduz(regra)))).toBe("Sum of the wall-clock time of the runs (runs in parallel each count), cut at the limits of the period (12/21/2026 12:00:00 AM to 12/28/2026 12:00:00 AM), counting only the part inside 2026-12-22");
    expect(em("es", () => datas(traduz(regra)))).toBe("Suma del tiempo de reloj de las ejecuciones (en paralelo cuentan cada una), recortado a los límites del período (21/12/2026 00:00:00 a 28/12/2026 00:00:00), contando solo el tramo dentro de la franja 2026-12-22");
    expect(datas(traduz(regra))).toBe(regra);
  });
});
