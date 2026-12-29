// F6a controles-tipografia: controles com fundo --color-subtle e borda ≥ 3:1, selecionado em ink, escala de 3 níveis e nenhum texto < 12 px.
// Medido nas 7 telas (Execuções, execução com grafo, Tabela, Linha do tempo, detalhe, FinOps, Ingestão), a 1440 e a 390, nos dois temas. Dados fictícios (fixtures).
import { expect, test } from "./app";
import { cada, razao, token } from "./telas";

// controle "em repouso": input, select e botão secundário (fora o número de proveniência, o ghost "Voltar", o rótulo do cabeçalho da Tabela, checkbox e o item selecionado)
// (os trilhos do tema/idioma têm provas próprias TN-2, SB-4 e IS-9; os compostos transparentes excluídos abaixo têm provas A-6 e PE-9, ver comentário de REPOUSO)
// Exclusões compostas de fundo transparente: button.mais (A-6 mede fundo/texto do cartão e contraste dos pontos); [data-testid="faixa-seta"] (FD-2 prova operação, V8 mede o anel em 3:1; o CSS aprovado define fundo none e ícone currentColor no estado fechado); .ao-vivo > button (PE-9 roda axe color-contrast sobre .ao-vivo, incluindo .ao-pilula). O wrapper AoVivo é o único botão excluído, não seus botões filhos do popover. Não há prova e2e separada para o contraste padrão do ícone faixa-seta; manter isso em triagem, sem ampliar exclusões.
const REPOUSO = 'button:not(.faixa-volta):not(.fontes-ver):not(.mais):not([data-testid="faixa-seta"]):not(.ao-vivo > button):not(.num):not(.ghost):not([role="switch"]):not(.idioma-botao):not(thead th button):not([aria-pressed="true"]):not([aria-selected="true"]):not([data-testid^="detail-tab-"]):not(.serie-legenda button):not(.pdf-botao):not(.baixar-botao):not([data-testid="baixar-imagem"]):not([data-testid="marca-telescopio"]), select, input:not([type="checkbox"]):not([type="radio"])';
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
    // A seta Voltar é navegação compacta (FD-16). Ver arquivo e linha é uma ação sublinhada de revelação (B-8 de Ingestão).
    const navegacao = await page.evaluate(() => {
      return [...document.querySelectorAll("button.faixa-volta, button.fontes-ver")].flatMap((element) => {
        const rect = element.getBoundingClientRect();
        const estilo = getComputedStyle(element);
        if (!rect.width || !rect.height || estilo.visibility === "hidden") return [];
        return [{
          volta: element.classList.contains("faixa-volta"),
          rotulo: element.getAttribute("aria-label"),
          expansao: element.getAttribute("aria-expanded"),
          altura: rect.height,
          largura: rect.width,
          fundo: estilo.backgroundColor,
          sublinhado: estilo.textDecorationLine,
        }];
      });
    });
    for (const controle of navegacao) {
      expect(controle.fundo, `${r}: ação de navegação ou revelação sem fundo próprio`).toBe("rgba(0, 0, 0, 0)");
      if (controle.volta) {
        expect(controle.rotulo, `${r}: nome acessível de Voltar`).toBeTruthy();
        expect(Math.min(controle.altura, controle.largura), `${r}: alvo da seta Voltar`).toBeGreaterThanOrEqual(44);
      } else {
        expect(controle.expansao, `${r}: estado acessível da revelação`).toMatch(/^(true|false)$/);
        expect(controle.sublinhado, `${r}: ação de revelação sublinhada`).toContain("underline");
      }
    }
    // Os testes de relatório e CSV exercitam a presença e a ação dos botões. Quando visíveis aqui, o fundo é transparente e a borda contrasta com a superfície atrás.
    const excecoes = await page.evaluate(() => {
      const transparente = (c: string) => c === "transparent" || /^rgba\([^)]*,\s*0(?:\.0+)?\)$/.test(c);
      return [...document.querySelectorAll(".pdf-botao, .baixar-botao")]
        .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; })
        .map((e) => {
          const s = getComputedStyle(e);
          let p = e.parentElement;
          for (; p; p = p.parentElement) if (!transparente(getComputedStyle(p).backgroundColor)) break;
          return { quem: `${e.tagName.toLowerCase()}.${(e as HTMLElement).className}`, bg: s.backgroundColor, borda: s.borderTopColor, largura: parseFloat(s.borderTopWidth), superficie: p ? getComputedStyle(p).backgroundColor : "" };
        });
    });
    expect(excecoes.filter((a) => a.bg !== "rgba(0, 0, 0, 0)").map((a) => `${a.quem} ${a.bg}`), `${r}: exceção sem fundo transparente`).toEqual([]);
    expect(excecoes.filter((a) => a.largura < 1).map((a) => a.quem), `${r}: exceção sem borda`).toEqual([]);
    expect(excecoes.filter((a) => !a.superficie || razao(a.borda, a.superficie) < 3).map((a) => `${a.quem} superfície ${a.superficie}: ${razao(a.borda, a.superficie).toFixed(2)}`), `${r}: borda transparente abaixo de 3:1 contra superfície`).toEqual([]);
    // A-108 / T-20261222-imagem-arquitetura: este botão não é transparente nem usa o fundo subtle puro.
    // Prova explícita do fundo da série custo a 12% sobre subtle e da borda própria, sem retirar a checagem geral.
    const imagem = await page.evaluate(() => {
      const e = document.querySelector<HTMLElement>('[data-testid="baixar-imagem"]');
      if (!e) return null;
      const s = getComputedStyle(e);
      const prova = document.createElement("span");
      prova.style.backgroundColor = "color-mix(in srgb, var(--serie-custo) 12%, var(--color-subtle))";
      document.body.append(prova);
      const fundoEsperado = getComputedStyle(prova).backgroundColor;
      prova.style.borderTop = "1px solid var(--serie-custo)";
      const bordaEsperada = getComputedStyle(prova).borderTopColor;
      prova.remove();
      return { fundo: s.backgroundColor, fundoEsperado, borda: s.borderTopColor, bordaEsperada, largura: parseFloat(s.borderTopWidth) };
    });
    if (imagem) {
      expect(imagem.fundo, `${r}: baixar-imagem usa fundo série custo 12% + subtle`).toBe(imagem.fundoEsperado);
      expect(imagem.borda, `${r}: baixar-imagem usa borda da série custo`).toBe(imagem.bordaEsperada);
      expect(imagem.largura, `${r}: baixar-imagem tem borda própria`).toBeGreaterThanOrEqual(1);
    }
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
