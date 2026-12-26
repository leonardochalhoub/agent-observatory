// F6a controles-tipografia: controles com fundo --color-subtle e borda ≥ 3:1, selecionado em ink, escala de 3 níveis e nenhum texto < 12 px.
// Medido nas 7 telas (Execuções, execução com grafo, Tabela, Linha do tempo, detalhe, FinOps, Ingestão), a 1440 e a 390, nos dois temas. Dados fictícios (fixtures).
import { expect, test } from "./app";
import { cada, razao, token } from "./telas";

// controle "em repouso": input, select e botão secundário (fora o número de proveniência, o ghost "Voltar", o rótulo do cabeçalho da Tabela, checkbox e o item selecionado)
// (os dois controles da barra são trilhos lisos, sem borda: o de tema é medido em tema-novo TN-2, e o botão de idioma em seletor-bonito SB-4 e idioma-seletor IS-9)
const REPOUSO = 'button:not(.num):not(.ghost):not([role="switch"]):not(.idioma-botao):not(thead th button):not([aria-pressed="true"]):not([aria-selected="true"]):not([data-testid^="detail-tab-"]):not(.serie-legenda button), select, input:not([type="checkbox"]):not([type="radio"])';
// F6g: as abas do detalhe (detail-tab-*) deixam o fundo ink e usam o sublinhado
const SELECIONADO = 'button[aria-pressed="true"]:not(.serie-legenda button), button[aria-selected="true"]:not([data-testid^="detail-tab-"])';
const visivel = `(e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; }`;

test("CT-1: input, select e botão secundário têm fundo --color-subtle e borda de contraste ≥ 3:1, nas 7 telas, dois tamanhos e dois temas", async ({ browser, start }) => {
  const app = await start();
  let vistos = 0;
  await cada(browser, app, async (page, r) => {
    const subtle = await token(page, "--color-subtle");
    const achados = await page.evaluate(([sel, ok]) => {
      const vis = eval(ok) as (e: Element) => boolean;
      return [...document.querySelectorAll(sel)].filter(vis).map((e) => {
        const s = getComputedStyle(e);
        return { quem: `${e.tagName.toLowerCase()}[${e.getAttribute("data-testid") ?? e.className}]`, bg: s.backgroundColor, borda: s.borderTopColor, largura: parseFloat(s.borderTopWidth) };
      });
    }, [REPOUSO, visivel] as const);
    vistos += achados.length;
    expect(achados.filter((a) => a.bg !== subtle).map((a) => `${a.quem} fundo ${a.bg}`), `${r}: fundo diferente de --color-subtle`).toEqual([]);
    expect(achados.filter((a) => a.largura < 1).map((a) => a.quem), `${r}: sem borda`).toEqual([]);
    expect(achados.filter((a) => razao(a.borda, a.bg) < 3).map((a) => `${a.quem} ${razao(a.borda, a.bg).toFixed(2)}`), `${r}: borda abaixo de 3:1`).toEqual([]);
  });
  expect(vistos, "o teste avaliou controles").toBeGreaterThan(40);
});

test("CT-2: o item selecionado (aria-pressed ou aria-selected) tem fundo ink e texto canvas, nas 7 telas, dois tamanhos e dois temas", async ({ browser, start }) => {
  const app = await start();
  let vistos = 0;
  await cada(browser, app, async (page, r) => {
    const ink = await token(page, "--color-ink");
    const canvas = await token(page, "--color-canvas", "backgroundColor");
    const achados = await page.evaluate(([sel, ok]) => {
      const vis = eval(ok) as (e: Element) => boolean;
      return [...document.querySelectorAll(sel)].filter(vis).map((e) => ({ quem: `${e.tagName.toLowerCase()}[${e.getAttribute("data-testid") ?? e.className}]`, bg: getComputedStyle(e).backgroundColor, cor: getComputedStyle(e).color }));
    }, [SELECIONADO, visivel] as const);
    vistos += achados.length;
    expect(achados.filter((a) => a.bg !== ink).map((a) => `${a.quem} fundo ${a.bg}`), `${r}: selecionado sem fundo ink`).toEqual([]);
    expect(achados.filter((a) => a.cor !== canvas).map((a) => `${a.quem} texto ${a.cor}`), `${r}: selecionado sem texto canvas`).toEqual([]);
  });
  expect(vistos, "o teste avaliou itens selecionados").toBeGreaterThan(10);
});

test("CT-3: nenhum texto visível abaixo de 12 px, nas 7 telas, dois tamanhos e dois temas", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r) => {
    const pequenos = await page.evaluate((ok) => {
      const vis = eval(ok) as (e: Element) => boolean;
      const out = new Set<string>();
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let t = w.nextNode(); t; t = w.nextNode()) {
        const el = t.parentElement;
        if (!el || !(t.textContent ?? "").trim() || !vis(el) || el.closest(".sr-only, script, style, noscript")) continue;
        const px = parseFloat(getComputedStyle(el).fontSize);
        if (px < 12) out.add(`${px}px ${el.tagName.toLowerCase()}.${el.className} "${(t.textContent ?? "").trim().slice(0, 24)}"`);
      }
      return [...out];
    }, visivel);
    expect(pequenos, `${r}: texto abaixo de 12 px`).toEqual([]);
  });
});

test("CT-4: escala de 3 níveis: título da tela 20/600, título de cartão 14/500 muted, número de 24 a 28 px em tabular-nums; nome do projeto em Geist Mono", async ({ browser, start }) => {
  const app = await start();
  const contagem = { h1: 0, titulo: 0, numero: 0 };
  await cada(browser, app, async (page, r) => {
    const muted = await token(page, "--color-muted", "color");
    const m = await page.evaluate(([ok]) => {
      const vis = eval(ok) as (e: Element) => boolean;
      const dados = (sel: string) => [...document.querySelectorAll(sel)].filter(vis).map((e) => { const s = getComputedStyle(e); return { quem: `${e.tagName.toLowerCase()}[${e.getAttribute("data-testid") ?? e.className}]`, px: parseFloat(s.fontSize), peso: Number(s.fontWeight), cor: s.color, tab: s.fontVariantNumeric, fam: s.fontFamily }; });
      return {
        h1: dados("main h1"),
        // o bloco "Quanto leva e quanto custa" tem o título do molde (16/600, cor forte: tempo-e-custo.css, 183cf2bf), não o de cartão
        titulo: dados(".card :is(h2, h3):not(.finops .kpi h3, .dias .painel h3, .tq-topo h2), .zona-detalhe :is(h2, h3):not(.detalhe-cab h2)"),
        numero: dados('.big, .kpi [data-field="total"] dd, .kpi [data-field="calls"] dd, .kpi [data-field="agents"] dd, [data-testid="ingest-kpis"] dd:not([data-testid="kpi-ultima"] dd)'),
        mono: dados('code, pre, [data-testid="cab-projeto"]'),
      };
    }, [visivel] as const);
    contagem.h1 += m.h1.length; contagem.titulo += m.titulo.length; contagem.numero += m.numero.length;
    expect(m.h1.filter((e) => e.px !== 20 || e.peso !== 600).map((e) => `${e.quem} ${e.px}/${e.peso}`), `${r}: título da tela 20/600`).toEqual([]);
    expect(m.titulo.filter((e) => e.px !== 14 || e.peso !== 500 || e.cor !== muted).map((e) => `${e.quem} ${e.px}/${e.peso} ${e.cor}`), `${r}: título de cartão 14/500 muted`).toEqual([]);
    expect(m.numero.filter((e) => e.px < 24 || e.px > 28 || !e.tab.includes("tabular-nums")).map((e) => `${e.quem} ${e.px} ${e.tab}`), `${r}: número de 24 a 28 px, tabular-nums`).toEqual([]);
    expect(m.mono.filter((e) => !/mono/i.test(e.fam)).map((e) => `${e.quem} ${e.fam}`), `${r}: id, caminho e projeto em Geist Mono`).toEqual([]);
  });
  expect(contagem.h1, "viu títulos de tela").toBeGreaterThan(10);
  expect(contagem.titulo, "viu títulos de cartão").toBeGreaterThan(10);
  expect(contagem.numero, "viu números").toBeGreaterThan(10);
});
