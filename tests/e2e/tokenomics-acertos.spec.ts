// F76 tokenomics-acertos: as horas pelos pontos e o desenho da amostra (TA-1 a TA-3). Dados INVENTADOS (tokenomics-dados.ts).
// Cada número esperado tem a conta ao lado, feita à mão.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS, DADOS_PONTOS } from "./tokenomics-dados";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

type Opcoes = { tema?: "claro" | "escuro"; largura?: number; altura?: number; dados?: unknown };

/** Abre a aba com a resposta inventada. */
async function abre(page: Page, app: App, o: Opcoes = {}) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  if (o.tema) await page.context().addCookies([{ name: "obs-tema", value: o.tema === "escuro" ? "dark" : "light", url: app.origin }]);
  await page.emulateMedia({ colorScheme: o.tema === "escuro" ? "dark" : "light" });
  await page.setViewportSize({ width: o.largura ?? 1272, height: o.altura ?? 649 });
  await page.route(/\/api\/tokenomics(\?.*)?$/, (r) => r.fulfill({ json: o.dados ?? DADOS_PONTOS }));
  await page.goto(app.url("/tokenomics"));
  await expect(page.locator("#b1 h1")).toBeVisible();
}

test("TA-1 (B-3, B-4): as horas pelos pontos entram na conta, e a página diz quantas são", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // pessoa: baixo 84+7 = 91; provável 102+17 = 119; alto 120+40 = 160. Do dono: baixo 20, provável 34, alto 28.
  // N: 91 ÷ 28 = 3,25 → 3×; 119 ÷ 34 = 3,5 → ≈ 4×; 160 ÷ 20 = 8×
  const cartao = page.locator("#b6 .card.est");
  await expect(cartao.locator("h2")).toContainText("Engenheiro ≈ 4×");
  await expect(cartao.locator(".faixaN")).toHaveText("entre 3× e 8×");
  for (const [cenario, pessoa] of [["Baixo", "91 h"], ["Provável", "119 h"], ["Alto", "160 h"]] as const) {
    await expect(cartao.locator("table tr", { hasText: cenario })).toContainText(pessoa);
  }
  // concluídas de produto: T1 a T5, T9 e T11 = 7; com estimativa: 6; dessas, 1 pelos pontos (T9)
  await expect(cartao).toContainText("Parcial: só 6 de 7 tarefas têm estimativa. Pelos pontos: 1, com a média das já estimadas com os mesmos pontos.");
  const horas = page.locator('#b3 [data-num="horas"]');
  await expect(horas).toContainText("cerca de 119 h");
  await expect(horas).toContainText("(parcial: 6 de 7)");

  await page.locator("[data-quadro]").first().click();
  await page.locator('#b3 [data-col="concluida"]').click();
  await expect(page.locator('[data-tarefa="1|padaria"]')).toContainText("cerca de 12 h de pessoa (estimativa: 10 h a 14 h)");
  const t9 = page.locator('[data-tarefa="9|padaria"]');
  await expect(t9).toContainText("cerca de 17 h de pessoa, pelos pontos (estimativa: 7 h a 40 h)");
  await t9.click();
  await expect(page.locator("dialog[open] tr", { hasText: "Por quê" })).toContainText("Pelos pontos: a média das já estimadas com os mesmos pontos (3).");

  // resposta antiga, sem `pelosPontos`: a frase não aparece e a conta é a de hoje (102 h)
  await page.unrouteAll();
  await abre(page, app, { dados: DADOS });
  await expect(page.locator('#b3 [data-num="horas"]')).toContainText("cerca de 102 h");
  await expect(page.locator("main")).not.toContainText("Pelos pontos");
});

test("TA-2 (B-5, B-6, B-7): a letra, a tabela, os cartões e a setinha são os da amostra", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  expect(await page.evaluate(() => Array.from(document.fonts).filter((f) => /fraunces/i.test(f.family) && f.weight === "600").length)).toBe(0);
  for (const sel of ["#b6 .gigante", "#b3 .num b", "#b1 h1"]) await expect(page.locator(sel).first(), sel).toHaveCSS("font-variation-settings", '"opsz" 72');

  const gigante = (await page.locator("#b6 .gigante").boundingBox())!;
  const etq = (await page.locator("#b6 .etq").boundingBox())!;
  const meio = etq.y + etq.height / 2;
  expect(meio).toBeGreaterThanOrEqual(gigante.y);
  expect(meio).toBeLessThanOrEqual(gigante.y + gigante.height);

  const celulas = await page.locator("#b6 table th, #b6 table td").evaluateAll((els) =>
    els.map((e) => {
      const s = getComputedStyle(e);
      return [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth, s.textAlign.replace("start", "left")].join(" ");
    }),
  );
  expect(celulas.length).toBeGreaterThan(0);
  expect([...new Set(celulas)]).toEqual(["0px 0px 1px 0px left"]);

  const numeros = await page.locator("#b3 .num b").evaluateAll((els) =>
    els.map((e) => {
      const texto = document.createRange();
      texto.selectNodeContents(e);
      return { y: e.getBoundingClientRect().y, linhas: new Set(Array.from(texto.getClientRects(), (r) => Math.round(r.y))).size };
    }),
  );
  expect(numeros).toHaveLength(3);
  for (const n of numeros) {
    expect(Math.abs(n.y - numeros[0]!.y)).toBeLessThanOrEqual(1);
    expect(n.linhas).toBe(1);
  }
  const alturas = await page.locator("#b3 .num").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  expect(Math.max(...alturas) - Math.min(...alturas)).toBeLessThanOrEqual(1);
  expect(Math.max(...alturas)).toBeLessThanOrEqual(150);
  await expect(page.locator("#b3 .num.est")).toHaveCSS("background-image", /repeating-linear-gradient/);
  await expect(page.locator("#b3 .num.est")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

  const summaries = await page.locator(".tk summary").evaluateAll((els) => els.map((e) => getComputedStyle(e).display));
  expect(summaries.length).toBeGreaterThan(0);
  expect([...new Set(summaries)]).toEqual(["list-item"]);
  await expect(page.locator("#b3 h3", { hasText: "Quadro por situação" })).toHaveCSS("font-weight", "700");

  await expect(page.locator("#b6 .faixaN b")).toHaveText(["3×", "8×"]);
  // a obra vem em itálico nas duas citações
  await expect(page.locator("blockquote footer i")).toHaveText(["Tokenomics", "Tokenomics"]);
});

test("TA-3 (B-8, B-9): '24 h' no eixo sem barra por cima, sem botão de tema na barra da aba, e nada rola de lado", async ({ page, start }) => {
  const app = await start();
  for (const largura of [1272, 390]) {
    await abre(page, app, { largura, altura: largura === 390 ? 844 : 649 });
    const grafico = page.locator('#b2 svg[aria-label^="Horas por dia"]');
    await expect(grafico.locator("text", { hasText: /^24 h$/ })).toHaveCount(1);
    await expect(grafico.locator("text", { hasText: /^24$/ })).toHaveCount(0);
    const cruzam = await grafico.evaluate((svg) => {
      const t = Array.from(svg.querySelectorAll("text")).find((x) => x.textContent === "24 h")!.getBoundingClientRect();
      return Array.from(svg.querySelectorAll("rect")).filter((e) => {
        const r = e.getBoundingClientRect();
        return r.left < t.right && r.right > t.left && r.top < t.bottom && r.bottom > t.top;
      }).length;
    });
    expect(cruzam, `${largura}`).toBe(0);
  }

  await abre(page, app, { tema: "claro" });
  await expect(page.locator(".tk .barra button", { hasText: /Tema (claro|escuro)/ })).toHaveCount(0);
  await page.getByTestId("tema").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  for (const [largura, altura] of [[1272, 649], [984, 662], [390, 844]] as const) {
    for (const tema of ["claro", "escuro"] as const) {
      const rotulo = `${largura} ${tema}`;
      await abre(page, app, { largura, altura, tema });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), rotulo).toBeLessThanOrEqual(0);
      const axe = await new AxeBuilder({ page }).include(".tk").withRules(["color-contrast"]).analyze();
      expect(axe.violations.map((v) => v.id), rotulo).toEqual([]);
    }
  }
});
