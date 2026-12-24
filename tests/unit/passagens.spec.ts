// F86 parte 3 (agile-tempo): `trechos` e `tempo` de src/lib/passagens.ts, contra a referência tests/fixtures/agile-epico/contas.mjs.
// Os números esperados vêm de esperado.json, que saiu de contas.mjs com a cena de cena.json.
// Os instantes são ms; a data que os comentários dão é de Brasília (UTC−3), conferida com contas.mjs.
import { describe, expect, it } from "vitest";
import { tempo, trechos } from "../../src/lib/passagens";
import cena from "../fixtures/agile-epico/cena.json";
import esperado from "../fixtures/agile-epico/esperado.json";

type Listas = Parameters<typeof trechos>[0];
/** Passagens por número de tarefa, como texto (formato de `trabalho.passagens` de cena.json). */
const passagens = cena.trabalho.passagens as unknown as Record<string, Listas[number]>;
/** 1798124400000 = 24/12/2026 12:00 de Brasília (15:00Z). */
const AGORA = cena.agora;
const MIN = 6e4;
const HORA = 36e5;
const DIA = 864e5;

describe("trechos contra esperado.json", () => {
  // 10 linhas de `tudo` (inclui os dois "Ainda sem épico", chave nula) e 9 de `seteDias` (sem EP-8)
  for (const f of esperado.tudo) {
    for (const l of f.linhas) {
      it(`${f.factory} / ${l.epico ?? "Ainda sem épico"}: mesmos trechos e situações, na mesma ordem`, () => {
        const listas = l.historias.map((n) => passagens[String(n)] ?? []);
        expect(trechos(listas, AGORA)).toEqual(l.trechos);
      });
    }
  }

  // `seteDias` não corta os trechos: a janela só decide quais linhas aparecem. Cada linha dela é igual à de `tudo`.
  for (const f of esperado.seteDias) {
    for (const l of f.linhas) {
      it(`7 dias, ${f.factory} / ${l.epico ?? "Ainda sem épico"}: trechos sem corte`, () => {
        const listas = l.historias.map((n) => passagens[String(n)] ?? []);
        expect(trechos(listas, AGORA)).toEqual(l.trechos);
      });
    }
  }
});

describe("trechos: regras", () => {
  it("sem histórias, a linha não tem trecho", () => {
    expect(trechos([], 100)).toEqual([]);
    expect(trechos([[]], 100)).toEqual([]);
  });

  it("no mesmo instante vale a situação mais forte: andamento, depois esperando, depois planejada", () => {
    // 0–10 ms: planejada, andamento e esperando juntas -> andamento
    expect(trechos([[[0, 10, "planejada"]], [[0, 10, "esperando"]], [[0, 10, "andamento"]]], 10)).toEqual([[0, 10, "andamento"]]);
    // sem andamento, esperando ganha de planejada
    expect(trechos([[[0, 10, "planejada"]], [[0, 10, "esperando"]]], 10)).toEqual([[0, 10, "esperando"]]);
  });

  it("buraco entre trechos abertos vira nada", () => {
    // 0–10 andamento; 10–20 sem nada aberto (nada); 20–30 esperando
    expect(trechos([[[0, 10, "andamento"]], [[20, 30, "esperando"]]], 30)).toEqual([
      [0, 10, "andamento"],
      [10, 20, "nada"],
      [20, 30, "esperando"],
    ]);
  });

  it("passagem sem fim (ate nulo) vai até o agora", () => {
    // 5 → 50 (agora = 50): 45 ms de andamento
    expect(trechos([[[5, null, "andamento"]]], 50)).toEqual([[5, 50, "andamento"]]);
  });

  it("concluída e cancelada não entram; sem nenhuma aberta, a lista sai vazia", () => {
    expect(trechos([[[0, 10, "concluida"]]], 20)).toEqual([]);
    expect(trechos([[[0, 10, "cancelada"], [10, null, "concluida"]]], 20)).toEqual([]);
  });

  it("duração zero ou invertida não sai, nem a passagem aberta que começa no agora", () => {
    expect(trechos([[[5, 5, "andamento"]]], 10)).toEqual([]);
    expect(trechos([[[10, 5, "andamento"]]], 10)).toEqual([]);
    expect(trechos([[[10, null, "andamento"]]], 10)).toEqual([]);
  });

  it("situações iguais emendadas viram um trecho só", () => {
    expect(trechos([[[0, 10, "andamento"]], [[10, 20, "andamento"]]], 20)).toEqual([[0, 20, "andamento"]]);
  });
});

describe("tempo", () => {
  // cada chave de `esperado.tempo` é o ms de entrada; o valor é a conta de contas.mjs:
  // 1000 ms = 1 min (arredonda para 0, sobe para 1); 3600000 = 60 min = 1 h; 4080000 = 68 min = 1 h 8 min;
  // 212400000 = 59 h = 2 d 11 h; 1000000000 = 16667 min = 277 h = 11 d 13 h (minutos somem quando há dias)
  for (const [ms, texto] of Object.entries(esperado.tempo)) {
    it(`${ms} ms vira "${texto}"`, () => {
      expect(tempo(Number(ms))).toBe(texto);
    });
  }

  it("menos de um minuto e zero viram 1 min", () => {
    expect(tempo(0)).toBe("1 min");
  });

  it("dia exato, sem horas", () => {
    // 2 × 864e5 ms = 48 h = 2 d
    expect(tempo(2 * DIA)).toBe("2 d");
  });

  it("o int formata só os dias", () => {
    // 4080000 ms = 1 h 8 min: sem dias, o int não é usado
    expect(tempo(68 * MIN, (n: number) => `#${n}`)).toBe("1 h 8 min");
    // 212400000 ms = 2 d 11 h: o 2 é que passa pelo int
    expect(tempo(59 * HORA, (n: number) => `#${n}`)).toBe("#2 d 11 h");
  });
});
