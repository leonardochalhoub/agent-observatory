// Folha painel-nota: o painel do agente na página da tarefa, a 1272 × 649, tema escuro e português. Dados inventados.
import type { Page } from "@playwright/test";
import { expect, node, test } from "./app";
import { abreTarefa, arvore, ESTADOS, grupo } from "./imagem";

// a tela do dono: 1272 × 649 com zoom de 150%, tema escuro
test.use({ viewport: { width: 1272, height: 649 }, deviceScaleFactor: 1.5, colorScheme: "dark" });

const TITULO = "Canteiro novo";
// nome inventado e comprido: força a quebra de linha no cabeçalho e no cartão
const NOME = "Revisor sintético da horta do bairro, que confere canteiros, irrigação e placas novas";
// modelo com regra de temperatura e fonte (src/lib/temperature.ts)
const MODELO = "claude-sonnet-5-5";
const ABAS = ["resumo", "contexto", "io", "decisoes", "tokens"] as const;

/** Uma tarefa com um supervisor e o painel dele aberto, como a imagem da tela do dono. */
const abrePainel = async (page: Page, start: any) => {
  await arvore(page, 5, {
    muda: (t) => Object.assign(t.nodes.find((x: any) => x.id === t.root), { name: NOME, model: MODELO }),
  });
  const app = await start();
  await page.context().addCookies([
    { name: "obs-idioma-escolhido", value: "pt", url: app.url("/") },
    { name: "obs-tema", value: "dark", url: app.url("/") },
  ]);
  await abreTarefa(page, app, [grupo(1, app.runId("tree-main"), { titulo: TITULO, estado: "working", estadoAgente: ESTADOS[7] })], {});
  await expect(node(page, "tree-main")).toBeVisible();
  await node(page, "tree-main").click();
  await expect(page.getByTestId("painel-agente")).toBeVisible();
};

test("PN-1: o título do painel ocupa a linha própria, cabe em 2 linhas, tem title igual ao texto e nenhum irmão divide a faixa", async ({ page, start }) => {
  await abrePainel(page, start);
  // o h2 mede a linha toda; os irmãos (selo, Abrir o trace, Fechar) não podem estar na mesma faixa vertical
  const m = await page.locator(".detalhe-cab").evaluate((cab) => {
    const h2 = cab.querySelector("h2")!;
    const r = h2.getBoundingClientRect();
    const irmaos = [...cab.children].filter((e) => e !== h2).map((e) => {
      const q = e.getBoundingClientRect();
      return { texto: (e.textContent ?? "").trim(), topo: q.top, base: q.bottom };
    });
    return {
      largura: r.width,
      larguraCab: cab.getBoundingClientRect().width,
      altura: r.height,
      lh: parseFloat(getComputedStyle(h2).lineHeight),
      title: h2.getAttribute("title"),
      texto: (h2.textContent ?? "").trim(),
      topo: r.top,
      base: r.bottom,
      irmaos,
    };
  });
  expect.soft(m.largura, "largura do título >= 90% do cabeçalho menos 32 px").toBeGreaterThanOrEqual(0.9 * (m.larguraCab - 32));
  expect.soft(m.altura, "altura do título <= 2 linhas").toBeLessThanOrEqual(2 * m.lh + 1);
  expect.soft(m.title, "atributo title igual ao texto").toBe(m.texto);
  for (const irmao of m.irmaos)
    expect.soft(irmao.topo >= m.base - 0.5 || irmao.base <= m.topo + 0.5, `"${irmao.texto}" não divide a faixa do título`).toBe(true);
});

test("PN-2: o nome do agente no cartão quebra linha (sem nowrap), não estoura, e a fonte da temperatura tem 12 px", async ({ page, start }) => {
  await abrePainel(page, start);
  const cartao = page.getByTestId("painel-agente").getByTestId("agent-card");
  // o modelo tem regra de temperatura com fonte, então a linha da fonte existe
  await expect.soft(cartao.locator(".fonte-temperatura"), "fonte da temperatura em 12 px").toHaveCSS("font-size", "12px");
  const nome = cartao.getByTestId("agente-nome");
  expect.soft(await nome.evaluate((e) => getComputedStyle(e).whiteSpace), "quebra de linha permitida").not.toBe("nowrap");
  expect.soft(await nome.evaluate((e) => e.scrollWidth <= e.clientWidth), "nome não estoura o cartão").toBe(true);
});

test("PN-3: o corpo do painel é o ancestral de posição, e a página não rola com o painel aberto em cada aba", async ({ page, start }) => {
  await abrePainel(page, start);
  expect.soft(await page.locator(".detalhe-corpo").evaluate((e) => getComputedStyle(e).position), "posição do corpo").toBe("relative");
  // uma passada por aba: a página inteira precisa caber na janela de 649 px
  for (const aba of ABAS) {
    await page.getByTestId(`detail-tab-${aba}`).click();
    expect.soft(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight), `sem rolagem da página na aba ${aba}`).toBe(true);
  }
});

test("PN-4: a aba selecionada tem a borda de baixo de 3 px, e todas as abas têm pelo menos 24 px de altura", async ({ page, start }) => {
  await abrePainel(page, start);
  // clica numa aba que não é a inicial, para a marca não vir do estado padrão
  await page.getByTestId("detail-tab-io").click();
  const escolhida = page.locator('[data-testid^="detail-tab-"][aria-selected="true"]');
  await expect(escolhida).toHaveAttribute("data-testid", "detail-tab-io");
  expect.soft(await escolhida.evaluate((e) => getComputedStyle(e).borderBottomWidth), "borda da aba selecionada").toBe("3px");
  for (const aba of ABAS) {
    const b = (await page.getByTestId(`detail-tab-${aba}`).boundingBox())!;
    expect.soft(b.height, `altura da aba ${aba}`).toBeGreaterThanOrEqual(24);
  }
});

test("PN-5: o ::after do corpo do painel é sticky, para a faixa de rolagem ficar no fim do corpo", async ({ page, start }) => {
  await abrePainel(page, start);
  // o ::after é a faixa que acompanha a rolagem do corpo; sem ela, o fim do conteúdo some ao rolar
  expect(await page.locator(".detalhe-corpo").evaluate((e) => getComputedStyle(e, "::after").position)).toBe("sticky");
});
