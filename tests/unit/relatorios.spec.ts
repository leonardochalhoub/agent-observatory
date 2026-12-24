// Contas dos seis relatórios da aba Agile (SPEC_F87, parte 1): função pura, sobre a cena inventada de
// tests/e2e/agile-epicos-cena.ts mais tests/fixtures/agile-relatorios/cena.json (trabalho e extras).
// Os números de esperado.json são o critério; as frases da tela (A-2 a A-6) têm asserção própria com a conta ao lado.
// Relógio da cena: 24/12/2026 12:00 em São Paulo (1798124400000 = 15:00Z). Dias são os de Brasília.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { abertas, doPedidoAoFim, grade, mediana, noveEmDez, oQueFalta, porDia, porSituacao, porTamanho } from "@/lib/relatorios";
import { EPICOS, HISTORIAS, type Historia } from "../e2e/agile-epicos-cena";

type Estado = "planejada" | "andamento" | "esperando" | "concluida" | "cancelada";
type Passagem = readonly [de: number, ate: number | null, estado: Estado];
type Passagens = Readonly<Record<string, readonly Passagem[]>>;

const DIA = 864e5;
const HORA = 36e5;
const LER = (nome: string) => JSON.parse(readFileSync(new URL(`../fixtures/agile-relatorios/${nome}`, import.meta.url), "utf8"));

const cena = LER("cena.json");
const esperado = LER("esperado.json");
const agora: number = cena.agora;
const passagens: Passagens = cena.trabalho.passagens;
const custos: Record<string, number> = cena.trabalho.custos;
const epicos = [...EPICOS, ...cena.extra.epicos];
// canceladas (coluna null) saem antes, como a rota entrega: os seis não as recebem
const historias: Historia[] = [...HISTORIAS, ...cena.extra.historias].filter((h: Historia) => h.coluna !== null);
const daFactory = (f: string) => historias.filter((h) => h.factory === f);
const naData = (r: ReturnType<typeof porDia>, d: string) => r.dias.find((x) => x.dia === d);

const T0 = Date.parse("2026-12-20T08:00:00-03:00");
const pt = (valor: number) => ({ valor, origem: "medido" as const, porque: null, etapas: null });
function hist(numero: number, over: Partial<Historia> = {}): Historia {
  return {
    numero, chave: `INV-${numero}`, titulo: "Tarefa inventada", epico: null, factory: "padaria", coluna: "planejada",
    esperaVoce: false, bot: "Aprendiz", pontos: pt(1), comentarios: 0, comecouEm: null, mexidaEm: null, terminadaEm: null,
    ...over,
  };
}

describe("a cena inteira (todas), A-2 a A-9", () => {
  it("A-2: 97 instantes do primeiro pedido até agora, e a tabela de 24 linhas", () => {
    const r = porSituacao(historias, passagens, agora);
    expect(r.inicio).toBe(1_796_126_400_000); // SEM-70 pedida em 01/12 às 09:00 de Brasília
    expect(r.amostras).toHaveLength(97);
    // agora: Planejada 4 (14, 32, 61, 70), Esperando 4 (15, 16, 31, 41), Em andamento 4 (12, 17, 22, 52), Concluída 10 (13, 21, 51, 62, 81 a 86)
    expect(r.amostras[96]).toEqual({ concluida: 10, andamento: 4, esperando: 4, planejada: 4 });
    expect(r.dias).toHaveLength(24); // agora + 23/12 até 01/12
    expect(r.dias[0]).toEqual({ dia: null, concluida: 10, andamento: 4, esperando: 4, planejada: 4 });
    expect(r.dias[1]).toEqual({ dia: "2026-12-23", concluida: 10, andamento: 3, esperando: 3, planejada: 4 });
    expect(r.dias[2]).toEqual({ dia: "2026-12-22", concluida: 9, andamento: 4, esperando: 0, planejada: 6 });
    // 21 tem 10 prontas, 22 tem 9: a 51 foi reaberta em 22/12 (entregue em 18/12, volta a andamento e fecha em 23/12)
    expect(r.dias[3].concluida - r.dias[2].concluida).toBe(1);
    // escala: maior soma de um instante é 22 (10+4+4+4 no agora); grade com 5 linhas para em 25.
    // O n=5 não está em esperado.json: é suposição da tela, a conferir na prévia.
    const maiorSoma = Math.max(...r.amostras.map((a) => a.concluida + a.andamento + a.esperando + a.planejada));
    expect(maiorSoma).toBe(22);
    expect(grade(maiorSoma, 5).topo).toBe(25);
  });

  it("A-3: 24 colunas, 13/12 com 2 histórias e 2 pontos, 19/12 e 23/12 com 1 e 8, mediana 0", () => {
    const r = porDia(historias, passagens, agora);
    expect(r.dias).toHaveLength(24); // 01/12 a 24/12: o primeiro pedido foi há 23 dias (SEM-70)
    expect(r.dias[0].dia).toBe("2026-12-01");
    expect(naData(r, "2026-12-13")).toEqual({ dia: "2026-12-13", historias: 2, pontos: 2 }); // 81 (1 ponto) + 82 (1 ponto)
    expect(naData(r, "2026-12-19")).toEqual({ dia: "2026-12-19", historias: 1, pontos: 8 }); // 86 (8 pontos)
    expect(naData(r, "2026-12-23")).toEqual({ dia: "2026-12-23", historias: 1, pontos: 8 }); // 51 (8 pontos)
    expect(r.dias.at(-1)).toEqual({ dia: "2026-12-24", historias: 0, pontos: 0 }); // hoje aparece, com zero
    expect(r.mediana).toBe(0); // dias 01/12 a 23/12 (sem hoje): mediana 0 histórias por dia
    expect(r).toEqual(esperado.todas.porDia);
  });

  it("A-4: mediana do custo por tamanho, sem tamanho sem custo", () => {
    const r = porTamanho(historias, custos);
    expect(r).toEqual(esperado.todas.porTamanho);
    // tamanho 1: 81 (US$ 0,40) e 82 (US$ 0,60) → (0,40 + 0,60) / 2 = US$ 0,50
    expect(r[0]).toEqual({ pontos: 1, n: 2, mediana: 500_000_000 });
    // tamanho 3: 13 (2,25) e 84 (3,20) → 2,725 → US$ 2,73
    expect(r[2]).toEqual({ pontos: 3, n: 2, mediana: 2_725_000_000 });
    // tamanho 5: 21 (5,50) e 85 (9,75) → 7,625 → US$ 7,63
    expect(r[3]).toEqual({ pontos: 5, n: 2, mediana: 7_625_000_000 });
    // tamanho 8: só 51 (14,20); a 86, também de 8, não tem custo e não entra
    expect(r[4]).toEqual({ pontos: 8, n: 1, mediana: 14_200_000_000 });
    expect(r.map((x) => x.pontos)).not.toContain(13);
    expect(r.map((x) => x.pontos)).not.toContain(21);
  });

  it("A-5: do pedido ao fim, todas: 10 prontas, metade em 25,5 h, 9 em 10 em 91,45 h, faixas 2, 3 e 5", () => {
    const r = doPedidoAoFim(historias, passagens);
    expect(r).toEqual(esperado.todas.doPedidoAoFim.todas);
    expect(r?.n).toBe(10);
    expect(r?.mediana).toBe(91_800_000); // 25,5 h = 1 d 1 h 30 min: "até 1 d 1 h"
    expect(r?.noveEmDez).toBe(329_220_000); // 91,45 h = 3 d 19 h 27 min: "até 3 d 19 h"
    expect(r?.faixas).toEqual([2, 3, 5]); // até 1 h: 13 (1 h); até 1 dia: 3; mais: 5
  });

  it("A-5 por factory: Padaria, Horta, Correio e Ateliê com linha; sem pronta, sem linha", () => {
    for (const f of ["padaria", "horta", "correio", "atelie"]) {
      expect(doPedidoAoFim(daFactory(f), passagens)).toEqual(esperado.todas.doPedidoAoFim.porFactory[f]);
    }
    for (const f of ["oficina", "biblioteca", "sem-factory"]) {
      expect(doPedidoAoFim(daFactory(f), passagens)).toBeNull();
    }
  });

  it("A-6: 12 abertas por idade, 3, 2, 5 e 2; as cinco mais antigas com SEM-70 em primeiro", () => {
    const r = abertas(historias, passagens, agora);
    expect(r).toEqual(esperado.todas.abertas);
    expect(r.n).toBe(12);
    // até 1 d: 17 (3 h), 41 (21 h), 52 (3 h) = 3; de 1 a 3 d: 12 (2 d 2 h), 14 (2 d 3 h) = 2;
    // de 3 a 7 d: 15 (3 d 4 h), 16 (3 d 4 h), 32 (3 d 3 h), 31 e 61 (5 d 3 h) = 5; mais de 7 d: 22 (11 d 18 h), 70 (23 d 3 h) = 2
    expect(r.faixas).toEqual([3, 2, 5, 2]);
    expect(r.velhas.map((v) => v.numero)).toEqual([70, 22, 31, 61, 15]);
    expect(r.velhas[0]).toEqual({ numero: 70, idade: 1_998_000_000 }); // 23 d 3 h
  });

  it("A-7: onde está o que falta, sete épicos, EP-8 (todo pronto) fora", () => {
    const r = oQueFalta(historias, epicos);
    expect(r).toEqual(esperado.todas.oQueFalta);
    expect(r.map((x) => x.epico)).toEqual(["EP-7", "EP-1", "EP-3", "EP-2", "EP-6", "EP-4", "EP-5"]);
    expect(r[0]).toEqual({ epico: "EP-7", total: 13, falta: 13 }); // 61 (13 pontos, planejada): "faltam 13 de 13"
    expect(r[1]).toEqual({ epico: "EP-1", total: 33, falta: 10 }); // 12 (8) + 13 (3) + 14 (2) + 81 (1) + 82 (1) + 83 (2) + 84 (3) + 85 (5) + 86 (8) = 33; prontas 3+1+1+2+3+5+8 = 23
    expect(r.at(-1)).toEqual({ epico: "EP-5", total: 1, falta: 1 }); // 41 (1 ponto, esperando): "falta 1 de 1"
    expect(r.find((x) => x.epico === "EP-8")).toBeUndefined(); // 62 é a única, pronta
  });

  it("A-9: canceladas (19 e 20) não entram: são 22 histórias, e abertas dá 12", () => {
    const numeros = historias.map((h) => h.numero);
    expect(numeros).not.toContain(19);
    expect(numeros).not.toContain(20);
    expect(historias).toHaveLength(22); // 17 da cena − 2 canceladas + 7 extras
    expect(abertas(historias, passagens, agora).n).toBe(12);
  });
});

describe("só a Padaria, A-3 e A-10", () => {
  const pad = daFactory("padaria");

  it("cada relatório bate com a Padaria de esperado.json", () => {
    expect(porSituacao(pad, passagens, agora)).toEqual(esperado.padaria.porSituacao);
    expect(porDia(pad, passagens, agora)).toEqual(esperado.padaria.porDia);
    expect(porTamanho(pad, custos)).toEqual(esperado.padaria.porTamanho);
    expect(doPedidoAoFim(pad, passagens)).toEqual(esperado.padaria.doPedidoAoFim.todas);
    expect(abertas(pad, passagens, agora)).toEqual(esperado.padaria.abertas);
    expect(oQueFalta(pad, epicos)).toEqual(esperado.padaria.oQueFalta);
  });

  it("A-10: 7 prontas, 2 em andamento, 2 esperando e 1 planejada; uma linha; EP-1 10 de 33 e EP-2 5 de 5", () => {
    expect(porSituacao(pad, passagens, agora).dias[0]).toEqual({ dia: null, concluida: 7, andamento: 2, esperando: 2, planejada: 1 });
    expect(doPedidoAoFim(pad, passagens)).toMatchObject({ n: 7, mediana: 82_800_000 }); // 23 h; sem "9 em 10" (7 < 10)
    expect(Object.keys(esperado.padaria.doPedidoAoFim.porFactory)).toEqual(["padaria"]);
    expect(oQueFalta(pad, epicos)).toEqual([
      { epico: "EP-1", total: 33, falta: 10 },
      { epico: "EP-2", total: 5, falta: 5 },
    ]);
  });

  it("A-3: com a Padaria, 12 colunas (13/12 a 24/12) e mediana de 1 história", () => {
    const r = porDia(pad, passagens, agora);
    expect(r.dias).toHaveLength(12);
    expect(r.dias[0].dia).toBe("2026-12-13");
    expect(r.mediana).toBe(1);
  });
});

describe("mediana e 9 em 10", () => {
  it("mediana: meio ímpar e média dos dois do meio", () => {
    expect(mediana([3, 1, 2])).toBe(2);
    expect(mediana([1, 2, 3, 4])).toBe(2.5);
  });

  // prontas de 1 h a n h: a pronta de k horas termina k horas depois do pedido
  function prontas(n: number): { hs: Historia[]; ps: Record<string, Passagem[]> } {
    const hs: Historia[] = [];
    const ps: Record<string, Passagem[]> = {};
    for (let k = 1; k <= n; k++) {
      hs.push(hist(100 + k, { coluna: "concluida", terminadaEm: new Date(T0 + k * HORA).toISOString() }));
      ps[100 + k] = [[T0, null, "concluida"]];
    }
    return { hs, ps };
  }

  it("9 prontas: sem 9 em 10", () => {
    const { hs, ps } = prontas(9);
    expect(doPedidoAoFim(hs, ps)).toEqual({ n: 9, mediana: 18_000_000, noveEmDez: null, faixas: [1, 8, 0] }); // mediana de 1 a 9 h = 5 h
  });

  it("10 prontas: o 9 em 10 nasce na décima", () => {
    const { hs, ps } = prontas(10);
    // mediana de 1 a 10 h = 5,5 h = 19 800 000 ms; 9 em 10: posição 9 × 0,9 = 8,1 → 9 h + (10 − 9) h × 0,1 = 9,1 h = 32 760 000 ms
    expect(doPedidoAoFim(hs, ps)).toEqual({ n: 10, mediana: 19_800_000, noveEmDez: 32_760_000, faixas: [1, 9, 0] });
  });

  it("noveEmDez: com menos de dez não há número; com dez, sem importar a ordem", () => {
    const nove = Array.from({ length: 9 }, (_, i) => (i + 1) * HORA);
    expect(noveEmDez(nove)).toBeNull();
    const dez = [7, 2, 10, 4, 1, 9, 3, 8, 5, 6].map((h) => h * HORA);
    expect(noveEmDez(dez)).toBe(32_760_000);
  });
});

describe("casos à parte", () => {
  it("lista vazia: nenhum relatório quebra", () => {
    expect(porSituacao([], {}, agora)).toEqual({ inicio: null, amostras: [], dias: [] });
    expect(porDia([], {}, agora)).toEqual({ dias: [], mediana: 0 });
    expect(porTamanho([], {})).toEqual([]);
    expect(doPedidoAoFim([], {})).toBeNull();
    expect(abertas([], {}, agora)).toEqual({ n: 0, faixas: [0, 0, 0, 0], velhas: [] });
    expect(oQueFalta([], EPICOS)).toEqual([]);
  });

  it("sem nenhuma pronta: relatórios 3 e 4 vazios; a aberta conta", () => {
    const hs = [hist(1, { coluna: "planejada" })];
    const ps: Passagens = { 1: [[T0, null, "planejada"]] };
    expect(porTamanho(hs, { 1: 500_000_000 })).toEqual([]);
    expect(doPedidoAoFim(hs, ps)).toBeNull();
    expect(abertas(hs, ps, agora).n).toBe(1);
  });

  it("R-11: história nova na aba e sem passagem não muda 1, 2, 4 e 5", () => {
    const nova = hist(999, { epico: "EP-1", pontos: pt(2) });
    const lista = [...historias, nova];
    expect(porSituacao(lista, passagens, agora)).toEqual(esperado.todas.porSituacao);
    expect(porDia(lista, passagens, agora)).toEqual(esperado.todas.porDia);
    expect(doPedidoAoFim(lista, passagens)).toEqual(esperado.todas.doPedidoAoFim.todas);
    expect(abertas(lista, passagens, agora)).toEqual(esperado.todas.abertas);
    // o único que muda é o 6: EP-1 tinha 33 pontos e 10 abertos; mais 2 abertos: 35 e 12
    expect(oQueFalta(lista, epicos).find((x) => x.epico === "EP-1")).toEqual({ epico: "EP-1", total: 35, falta: 12 });
  });

  it("R-11: história concluída sem passagem conta só em 2, no dia do terminadaEm", () => {
    const sem = hist(998, { coluna: "concluida", pontos: pt(4), terminadaEm: "2026-12-23T10:00:00-03:00" });
    const r = porDia([...historias, sem], passagens, agora);
    expect(naData(r, "2026-12-23")).toEqual({ dia: "2026-12-23", historias: 2, pontos: 12 }); // 8 (51) + 4 (998)
    expect(doPedidoAoFim([...historias, sem], passagens)).toEqual(esperado.todas.doPedidoAoFim.todas);
  });

  it("pronta sem hora de fim e com fim antes do pedido ficam fora de 2 e 4", () => {
    const semFim = hist(300, { coluna: "concluida", terminadaEm: null });
    const antes = hist(301, { coluna: "concluida", terminadaEm: new Date(T0 - HORA).toISOString() });
    const ps: Passagens = { ...passagens, 300: [[T0, null, "concluida"]], 301: [[T0, null, "concluida"]] };
    expect(porDia([...historias, semFim], ps, agora)).toEqual(esperado.todas.porDia);
    expect(doPedidoAoFim([...historias, semFim, antes], ps)).toEqual(esperado.todas.doPedidoAoFim.todas);
  });

  it("primeiro pedido há 60 dias: 31 colunas, a primeira em 24/11", () => {
    const antiga = hist(990);
    const r = porDia([antiga], { 990: [[agora - 60 * DIA, null, "planejada"]] }, agora);
    expect(r.dias).toHaveLength(31); // 24/12 menos 30 dias = 24/11
    expect(r.dias[0].dia).toBe("2026-11-24");
    expect(r.dias[30].dia).toBe("2026-12-24");
  });

  it("primeiro pedido foi hoje: uma coluna, e a mediana é a de hoje", () => {
    const hoje = hist(991, { coluna: "concluida", pontos: pt(4), terminadaEm: "2026-12-24T10:00:00-03:00" });
    const ps: Passagens = { 991: [[Date.parse("2026-12-24T09:00:00-03:00"), null, "concluida"]] };
    expect(porDia([hoje], ps, agora)).toEqual({ dias: [{ dia: "2026-12-24", historias: 1, pontos: 4 }], mediana: 1 });
  });

  it("R-3: entrega de hoje aparece na coluna e fica fora da mediana", () => {
    const hoje = hist(992, { coluna: "concluida", pontos: pt(1), terminadaEm: "2026-12-24T09:00:00-03:00" });
    const ps: Passagens = { ...passagens, 992: [[Date.parse("2026-12-24T08:00:00-03:00"), null, "concluida"]] };
    const r = porDia([...historias, hoje], ps, agora);
    expect(r.dias.at(-1)).toEqual({ dia: "2026-12-24", historias: 1, pontos: 1 });
    expect(r.mediana).toBe(0); // igual a esperado.json: hoje não entra
  });

  it("A-7 com dez épicos abertos: aparecem oito, os de mais pontos abertos", () => {
    const dez = Array.from({ length: 10 }, (_, i) => ({ ...EPICOS[0], chave: `EP-${i + 1}` }));
    const hs = dez.map((e, i) => hist(200 + i + 1, { epico: e.chave, pontos: pt(i + 1) }));
    const r = oQueFalta(hs, dez);
    expect(r).toHaveLength(8);
    expect(r.map((x) => x.epico)).toEqual(["EP-10", "EP-9", "EP-8", "EP-7", "EP-6", "EP-5", "EP-4", "EP-3"]);
    expect(r[0]).toEqual({ epico: "EP-10", total: 10, falta: 10 });
  });

  it("empates: épico de número menor primeiro; idade igual, número menor primeiro", () => {
    const hs = [hist(3, { epico: "EP-3", pontos: pt(4) }), hist(2, { epico: "EP-2", pontos: pt(4) })];
    expect(oQueFalta(hs, EPICOS).map((x) => x.epico)).toEqual(["EP-2", "EP-3"]);
    const ps: Passagens = { 7: [[T0, null, "planejada"]], 3: [[T0, null, "planejada"]] };
    expect(abertas([hist(7), hist(3)], ps, agora).velhas.map((v) => v.numero)).toEqual([3, 7]);
  });
});

describe("grade, o passo e o topo da escala", () => {
  it.each(esperado.grade as [number, number, { passo: number; topo: number }][])(
    "grade(max %s, %s linhas) → passo %j",
    (max, n, esp) => {
      expect(grade(max, n)).toEqual(esp);
    },
  );
});
