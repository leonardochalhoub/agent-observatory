// painel-pe: o pé do painel do agente e a altura da página da tarefa a 1272 × 649. Dados inventados.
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

test("PE-1: o pé do painel tem uma sombra fina, sem esmaecimento sobre os dados", async ({ page, start }) => {
  await abrePainel(page, start);
  const pe = await page.locator(".detalhe-corpo").evaluate((e) => {
    const s = getComputedStyle(e, "::after");
    return { altura: parseFloat(s.height), fundo: s.backgroundImage, sombra: s.boxShadow, posicao: s.position };
  });
  expect(pe.posicao).toBe("sticky");
  expect(pe.fundo).toBe("none");
  expect(pe.altura).toBeLessThanOrEqual(1);
  expect(pe.sombra).not.toBe("none");
});

test("PE-2: em janela baixa a linha dos números e do seletor é compacta", async ({ page, start }) => {
  await abrePainel(page, start);
  // 28 px cada: com o seletor de SUPERVISOR na linha de baixo, a caixa do grafo cabe na janela sem rolar
  await expect(page.locator(".tarefa-faixa")).toHaveCSS("min-height", "28px");
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
});
