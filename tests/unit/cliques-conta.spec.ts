// T-20261222-centavo-cliques: a conta dos cliques (CK-1 a CK-5), em `src/lib/gastos.ts`. Dados inventados.
// As linhas de LINHAS são as da fixture da parte 1 (tests/e2e/centavo-dados.ts), copiadas aqui para a unidade não depender da tela.
// Dólar em nano: 1 US$ = 1e9; 1 centavo = 1e7. Padaria Aurora = padaria; Horta Vizinha = horta; bot atendimento-vale.
import { describe, expect, test } from "vitest";
import { centavosDe, escreveCaminho, fatiasDoNivel, lerCaminho, type Gastos, type Linha } from "../../src/lib/gastos";

const usd = (dolares: number): number => Math.round(dolares * 1e9);

const LINHAS: Linha[] = [
  // dia, factory, papel, quem, nano (US$), chamadas, sem preço
  { dia: "2026-12-18", factory: "padaria", papel: "supervisor", quem: "revisao-pedidos", nano: usd(3), chamadas: 30, semPreco: 0 },
  { dia: "2026-12-22", factory: "padaria", papel: "supervisor", quem: "revisao-pedidos", nano: usd(4), chamadas: 40, semPreco: 0 },
  { dia: "2026-12-22", factory: "padaria", papel: "worker", quem: "tela-pedidos", nano: usd(1.5), chamadas: 15, semPreco: 0 },
  { dia: "2026-12-22", factory: "padaria", papel: "worker", quem: null, nano: usd(0.5), chamadas: 5, semPreco: 1 },
  { dia: "2026-12-23", factory: "horta", papel: "supervisor", quem: "revisao-pedidos", nano: usd(2), chamadas: 20, semPreco: 0 },
  { dia: "2026-12-23", factory: "horta", papel: "juiz", quem: "revisor-codigo", nano: usd(0.3), chamadas: 3, semPreco: 0 },
  { dia: "2026-12-23", factory: "horta", papel: "agente", quem: "general-purpose", nano: usd(0.2), chamadas: 2, semPreco: 0 },
  { dia: "2026-12-23", factory: null, papel: "bot", quem: "bot atendimento-vale", nano: usd(5), chamadas: 50, semPreco: 0 },
  { dia: "2026-12-24", factory: "padaria", papel: "worker", quem: "tela-pedidos", nano: usd(1), chamadas: 10, semPreco: 0 },
  { dia: "2026-12-24", factory: null, papel: "agente", quem: "general-purpose", nano: usd(0.1), chamadas: 1, semPreco: 0 },
];

const SEIS_MESES = { de: "2026-12-18", ate: "2026-12-24", factory: null };
const g = (linhas: Linha[]): Gastos => ({ corte: "2026-12-24T14:55:00Z", linhas, chegada: null });
const nomes = (fatias: ReturnType<typeof fatiasDoNivel>) => fatias.map((f) => `${f.tipo}:${f.chave ?? "-"}:${f.cents}:${f.n}`);

describe("CK-1 (B-2): cada nível soma o do pai, em centavos", () => {
  test("total 1 760 = dentro 1 250 + fora 510; cada lado fecha o seu", () => {
    // conta: dentro 12,50 e fora 5,10 (total 17,60). Dentro: sup 9,00, work 3,00, juiz 0,30, agente 0,20. Fora: bot 5,00, avulso 0,10.
    expect(nomes(fatiasDoNivel(g(LINHAS), SEIS_MESES, []))).toEqual(["normal:dentro:1250:0", "normal:fora:510:0"]);
    expect(nomes(fatiasDoNivel(g(LINHAS), SEIS_MESES, ["dentro"]))).toEqual([
      "normal:supervisor:900:0",
      "normal:worker:300:0",
      "normal:juiz:30:0",
      "normal:agente:20:0",
    ]);
    expect(nomes(fatiasDoNivel(g(LINHAS), SEIS_MESES, ["fora"]))).toEqual(["normal:bot:500:0", "normal:avulso:10:0"]);
  });

  test("especialidades: supervisor 900 (uma só); worker 250 + sem especialidade 50 = 300", () => {
    expect(nomes(fatiasDoNivel(g(LINHAS), SEIS_MESES, ["dentro", "supervisor"]))).toEqual(["normal:revisao-pedidos:900:0"]);
    expect(nomes(fatiasDoNivel(g(LINHAS), SEIS_MESES, ["dentro", "worker"]))).toEqual(["normal:tela-pedidos:250:0", "sem:-:50:0"]);
  });
});

describe("CK-2 (B-3): até seis fatias e o resto em outras N", () => {
  // nove especialidades sob supervisor, valores 1..9 US$ (uma linha por especialidade, na padaria)
  const nove = Array.from({ length: 9 }, (_, i) => ({ dia: "2026-12-22", factory: "padaria", papel: "supervisor" as const, quem: `esp-${i + 1}`, nano: usd(i + 1), chamadas: 1, semPreco: 0 }));

  test("nove especialidades: seis nomeadas e outras com n = 3", () => {
    const fatias = fatiasDoNivel(g(nove), SEIS_MESES, ["dentro", "supervisor"]);
    expect(fatias.filter((f) => f.tipo === "normal")).toHaveLength(6);
    expect(fatias.at(-1)).toMatchObject({ tipo: "outras", n: 3 });
  });

  test("sete especialidades: seis e outras com n = 1; seis: nenhuma outras", () => {
    const sete = fatiasDoNivel(g(nove.slice(0, 7)), SEIS_MESES, ["dentro", "supervisor"]);
    expect(sete.at(-1)).toMatchObject({ tipo: "outras", n: 1 });
    const seis = fatiasDoNivel(g(nove.slice(0, 6)), SEIS_MESES, ["dentro", "supervisor"]);
    expect(seis.some((f) => f.tipo === "outras")).toBe(false);
  });

  test("sem especialidade é linha própria no fim e não conta no resto", () => {
    const comSem = [...nove.slice(0, 7), { dia: "2026-12-22", factory: "padaria", papel: "supervisor" as const, quem: null, nano: usd(0.5), chamadas: 1, semPreco: 0 }];
    const fatias = fatiasDoNivel(g(comSem), SEIS_MESES, ["dentro", "supervisor"]);
    expect(fatias.at(-1)).toMatchObject({ tipo: "sem", n: 0 });
    expect(fatias.at(-2)).toMatchObject({ tipo: "outras", n: 1 });
  });
});

describe("CK-3 (B-1): níveis de fora, bots e ordem", () => {
  test("oito bots sob ['fora','bot']: seis e outras com n = 2", () => {
    const bots = Array.from({ length: 8 }, (_, i) => ({ dia: "2026-12-23", factory: null, papel: "bot" as const, quem: `bot-${i + 1}`, nano: usd(i + 1), chamadas: 1, semPreco: 0 }));
    const fatias = fatiasDoNivel(g(bots), SEIS_MESES, ["fora", "bot"]);
    expect(fatias.filter((f) => f.tipo === "normal")).toHaveLength(6);
    expect(fatias.at(-1)).toMatchObject({ tipo: "outras", n: 2 });
  });

  test("fora mostra bot (5,00) antes de avulso (0,10): ordem da maior para a menor", () => {
    expect(fatiasDoNivel(g(LINHAS), SEIS_MESES, ["fora"]).map((f) => f.chave)).toEqual(["bot", "avulso"]);
  });
});

describe("CK-4 (B-2, centavo que sobra): nove partes e frações", () => {
  test("nove partes iguais de 1 111 111 111 nano sob 10 000 000 000 nano: [112, 111 x8]", () => {
    // conta: cada parte é 111,11 centavos; sobra 1 centavo; empate, e a primeira sai
    expect(centavosDe(Array(9).fill(1_111_111_111), 10_000_000_000)).toEqual([112, 111, 111, 111, 111, 111, 111, 111, 111]);
  });

  test("sete especialidades com frações: em cada nível, a soma dos filhos é o centavo do pai", () => {
    // os valores não dão centavo exato; o total do supervisor é a soma das sete linhas
    const valores = [1_234_567_891, 2_345_678_901, 3_456_789_011, 999_999_999, 5_000_000_007, 7_777_777_777, 123_456_789];
    const linhas: Linha[] = [
      ...valores.map((nano, i) => ({ dia: "2026-12-22", factory: "padaria", papel: "supervisor" as const, quem: `esp-${i + 1}`, nano, chamadas: 1, semPreco: 0 })),
      { dia: "2026-12-22", factory: "padaria", papel: "worker", quem: "tela-pedidos", nano: 3_000_000_000, chamadas: 1, semPreco: 0 },
    ];
    // total de cima: o total em nano arredondado para centavo (soma das sete especialidades mais os 3 US$ do worker)
    const totalCentavos = Math.round((valores.reduce((a, b) => a + b, 0) + 3_000_000_000) / 1e7);
    const primeiro = fatiasDoNivel(g(linhas), SEIS_MESES, []);
    expect(primeiro.reduce((a, f) => a + f.cents, 0)).toBe(totalCentavos);
    const sup = fatiasDoNivel(g(linhas), SEIS_MESES, ["dentro"]).find((f) => f.chave === "supervisor");
    const filhos = fatiasDoNivel(g(linhas), SEIS_MESES, ["dentro", "supervisor"]);
    expect(filhos.reduce((a, f) => a + f.cents, 0)).toBe(sup!.cents);
  });
});

describe("CK-5 (B-5, endereço): ?fatia= guarda o caminho", () => {
  test("lerCaminho aceita o caminho e a parte vazia (sem especialidade)", () => {
    expect(lerCaminho("dentro/worker/")).toEqual(["dentro", "worker", ""]);
    expect(lerCaminho("dentro/supervisor/a%2Fb")).toEqual(["dentro", "supervisor", "a/b"]);
    expect(lerCaminho(null)).toEqual([]);
  });

  test("lerCaminho recusa lado fora de dentro|fora, quatro partes, nome de mais de 64 e texto malformado", () => {
    expect(lerCaminho("meio/worker")).toBeNull();
    expect(lerCaminho("dentro/worker/" + "x".repeat(65))).toBeNull();
    expect(lerCaminho("dentro/supervisor/a/b")).toBeNull();
    expect(lerCaminho("dentro/worker/%E0%A4%A")).toBeNull();
  });

  test("escreveCaminho codifica a barra dentro do nome e volta igual", () => {
    expect(escreveCaminho(["dentro", "supervisor", "a/b"])).toBe("dentro/supervisor/a%2Fb");
    expect(escreveCaminho(["dentro", "worker", ""])).toBe("dentro/worker/");
    expect(lerCaminho(escreveCaminho(["fora", "bot", "bot atendimento-vale"]))).toEqual(["fora", "bot", "bot atendimento-vale"]);
  });
});
