// F71 sobras-do-desenho (folha 5): funções puras de graph-layout.ts. Aviso de cartões fora da vista (foraDaVista, cantoLivre), zoom de um cartão só (openView, reenquadra). Dados inventados.
// Contrato assumido (o anexo M não fixa os tipos): cartões em coordenadas do desenho ({ x, y, w, h }); vista = { x, y, zoom, width, height }, com x e y da transformação do React Flow (tela = desenho × zoom + x); aviso = { w, h }.
import { describe, expect, it } from "vitest";
import { CARD_W, cantoLivre, foraDaVista, openView, reenquadra } from "../../src/lib/graph-layout";

type Cartao = { x: number; y: number; w: number; h: number };
type Vista = { x: number; y: number; zoom: number; width: number; height: number };
const AVISO = { w: 232, h: 24 };
const cartao = (x: number, y = 100): Cartao => ({ x, y, w: CARD_W, h: 150 });

describe("foraDaVista: cartões cujo centro está fora da caixa visível", () => {
  const vista: Vista = { x: 0, y: 0, zoom: 1, width: 1000, height: 800 };

  it("conta os que têm o centro fora, à esquerda e à direita", () => {
    // centro de x=100 é 216 (dentro); x=2000 é 2116 (fora); x=-400 é -284 (fora)
    expect(foraDaVista([cartao(100), cartao(2000), cartao(-400)], vista)).toBe(2);
  });
  it("cartão com o centro dentro não conta, mesmo com a borda para fora", () => {
    // x=880: centro 880 + 116 = 996, dentro de 1000; a borda vai até 1112
    expect(foraDaVista([cartao(880)], vista)).toBe(0);
  });
  it("cartão com o centro logo além da borda conta", () => {
    // x=900: centro 900 + 116 = 1016, fora de 1000
    expect(foraDaVista([cartao(900)], vista)).toBe(1);
  });
  it("conta o que sai em cima ou embaixo", () => {
    // y=900, altura 150: centro 975, fora de 800
    expect(foraDaVista([cartao(100, 900)], vista)).toBe(1);
  });
  it("respeita o zoom e o deslocamento da vista", () => {
    // zoom 0,5 e x=-500: a caixa visível vai do desenho 1000 ao 3000. Centros: 1616 (dentro), 3016 (fora), 216 (fora)
    expect(foraDaVista([cartao(1500), cartao(2900), cartao(100)], { x: -500, y: 0, zoom: 0.5, width: 1000, height: 800 })).toBe(2);
  });
  it("tudo visível, zero; lista vazia, zero", () => {
    expect(foraDaVista([cartao(100), cartao(400)], vista)).toBe(0);
    expect(foraDaVista([], vista)).toBe(0);
  });
});

describe("cantoLivre: o canto em que o aviso (232 × 24, a 8 px da borda) não encosta em cartão", () => {
  // vista 1000 × 800 a zoom 1: alto-dir [760, 992] × [8, 32]; alto-esq [8, 240] × [28, 52]; base-dir [760, 992] × [768, 792]; base-esq [8, 240] × [768, 792]
  const vista: Vista = { x: 0, y: 0, zoom: 1, width: 1000, height: 800 };
  const NO_ALTO_DIR: Cartao = { x: 700, y: 0, w: CARD_W, h: 40 }; // tela [700, 932] × [0, 40]: cobre o alto-dir
  const NO_ALTO_ESQ: Cartao = { x: 0, y: 30, w: CARD_W, h: 40 }; // tela [0, 232] × [30, 70]: cobre o alto-esq
  const NO_BASE_DIR: Cartao = { x: 700, y: 760, w: CARD_W, h: 40 }; // tela [700, 932] × [760, 800]: cobre o base-dir
  const NO_BASE_ESQ: Cartao = { x: 0, y: 760, w: CARD_W, h: 40 }; // tela [0, 232] × [760, 800]: cobre o base-esq

  it("sem cartão, o aviso vai ao alto à direita", () => {
    expect(cantoLivre([], vista, AVISO)).toBe("alto-dir");
  });
  it.each([
    [[NO_ALTO_DIR], "alto-esq"],
    [[NO_ALTO_ESQ], "alto-dir"],
    [[NO_BASE_DIR], "alto-dir"],
    [[NO_BASE_ESQ], "alto-dir"],
  ] as const)("um cartão só não tira o canto que ele não cobre (%#)", (cartoes, canto) => {
    expect(cantoLivre([...cartoes], vista, AVISO)).toBe(canto);
  });
  it("alto-dir cheio: alto-esq", () => {
    expect(cantoLivre([NO_ALTO_DIR], vista, AVISO)).toBe("alto-esq");
  });
  it("alto cheio nos dois lados: base-dir", () => {
    expect(cantoLivre([NO_ALTO_DIR, NO_ALTO_ESQ], vista, AVISO)).toBe("base-dir");
  });
  it("três cantos cheios: base-esq", () => {
    expect(cantoLivre([NO_ALTO_DIR, NO_ALTO_ESQ, NO_BASE_DIR], vista, AVISO)).toBe("base-esq");
  });
  it("os quatro cheios: sem canto livre, volta ao alto à direita", () => {
    expect(cantoLivre([NO_ALTO_DIR, NO_ALTO_ESQ, NO_BASE_DIR, NO_BASE_ESQ], vista, AVISO)).toBe("alto-dir");
  });
});

describe("openView e reenquadra: zoom de um cartão só", () => {
  it("um cartão só: zoom no máximo 0,8, centrado no x e encostado no alto", () => {
    // x = 1000/2 − (232/2) × 0,8 = 500 − 92,8 = 407,2; y = 16 (PAD)
    const view = openView([{ layer: 1, x: 0, y: 0 }], 1000, 800);
    expect(view.zoom).toBeCloseTo(0.8);
    expect(view.x).toBeCloseTo(407.2);
    expect(view.y).toBe(16);
  });
  it("um cartão só em janela pequena: não cai abaixo de 0,7", () => {
    // altura 200: (200 − 32) / 250 = 0,672 < 0,7, então o piso de 0,7 vale
    expect(openView([{ layer: 1, x: 0, y: 0 }], 300, 200).zoom).toBeCloseTo(0.7);
  });
  it("reenquadra de um cartão só, sem escolhido: o mesmo zoom de 0,8", () => {
    const r = reenquadra([{ id: 1, layer: 1, x: 0, y: 0 }], 1000, 800, new Map([[1, 250]]), null);
    expect(r.zoom).toBeCloseTo(0.8);
  });
  it("só o escolhido cabe: o zoom não passa do da abertura", () => {
    // supervisor e escolhido a 3000 px um do outro: juntos não cabem a 900 de altura (zoom 0,267 < 0,7); o escolhido sozinho cabe
    // a abertura fica no piso de 0,7; o enquadramento do escolhido não pode ampliar além disso
    const pos = [{ id: 1, layer: 1, x: 0, y: 0 }, { id: 2, layer: 2, x: 0, y: 3000 }];
    const heights = new Map([[1, 250], [2, 250]]);
    const abertura = openView(pos, 1000, 900, heights);
    expect(reenquadra(pos, 1000, 900, heights, 2).zoom).toBeLessThanOrEqual(abertura.zoom + 1e-9);
  });
});
