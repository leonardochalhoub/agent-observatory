// F2 finops-filtros: filtros do FinOps num cartão, períodos em grupo com aria-pressed, datas e projeto numa linha
// (duas a 390 px) e nada que estoure a largura.
import type { Page } from "@playwright/test";
import { expect, openFinops, test } from "./app";

const COMBOS = [[1440, "light"], [1440, "dark"], [390, "light"], [390, "dark"]] as const;
const box = async (page: Page, testid: string) => (await page.getByTestId(testid).boundingBox())!;

async function abrir(browser: any, app: any, w: number, scheme: "light" | "dark") {
  const context = await browser.newContext({ colorScheme: scheme, viewport: { width: w, height: 900 } });
  const page: Page = await context.newPage();
  await openFinops(page, app);
  return { page, context };
}

test("F-1: os filtros ficam num cartão com borda, raio de 8 px e margem interna de 12 px ou mais", async ({ browser, start }) => {
  const app = await start();
  const { page, context } = await abrir(browser, app, 1440, "light");
  const cartao = page.getByTestId("finops-filtros");
  await expect(cartao).toBeVisible();
  // o grupo Período sai do cartão (vai para a faixa, periodo-finops-tokenomics B-1); De e Até saem da barra
  for (const id of ["finops-project"]) {
    await expect(cartao.getByTestId(id), id).toBeVisible();
  }
  const s = await cartao.evaluate((e) => { const c = getComputedStyle(e); return { borda: parseFloat(c.borderTopWidth), raio: parseFloat(c.borderTopLeftRadius), pad: parseFloat(c.paddingLeft), pad2: parseFloat(c.paddingTop) }; });
  expect(s.borda).toBeGreaterThanOrEqual(1);
  expect(s.raio).toBe(8);
  expect(Math.min(s.pad, s.pad2)).toBeGreaterThanOrEqual(12);
  await context.close();
});

test("F-2: os períodos são um grupo 'Período' de nove botões com aria-pressed; Semana é o padrão e o clique troca", async ({ browser, start }) => {
  const app = await start();
  const { page, context } = await abrir(browser, app, 1440, "light");
  const grupo = page.getByRole("group", { name: "Período" });
  await expect(grupo).toBeVisible();
  const botoes = grupo.getByRole("button");
  await expect(botoes).toHaveText(["24 h", "Hoje", "Ontem", "Semana", "Mês", "6 meses", "12 meses", "Geral", "Personalizado"]);
  await expect(grupo.locator('[aria-pressed="true"]')).toHaveCount(1);
  // Semana sem nada no endereço (periodo-finops-tokenomics B-2): antes era Mês
  await expect(page.getByTestId("periodo-semana")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("periodo-mes")).toHaveAttribute("aria-pressed", "false");
  await page.getByTestId("periodo-mes").click();
  await expect(page.getByTestId("periodo-mes")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("periodo-semana")).toHaveAttribute("aria-pressed", "false");
  await expect(grupo.locator('[aria-pressed="true"]')).toHaveCount(1);
  // as datas e o projeto não fazem parte do grupo
  await expect(grupo.getByTestId("period-from")).toHaveCount(0);
  await expect(grupo.getByTestId("finops-project")).toHaveCount(0);
  await context.close();
});

test("F-3: a barra de filtros tem só o Projeto: De e Até saem, e o Projeto cabe no cartão a 1440 e 390 px", async ({ browser, start }) => {
  const app = await start();
  for (const w of [1440, 390]) {
    const { page, context } = await abrir(browser, app, w, "light");
    await expect(page.getByTestId("period-from")).toHaveCount(0);
    await expect(page.getByTestId("period-to")).toHaveCount(0);
    const projeto = await box(page, "finops-project");
    const cartao = await box(page, "finops-filtros");
    expect(projeto.x).toBeGreaterThanOrEqual(cartao.x - 0.5);
    expect(projeto.x + projeto.width).toBeLessThanOrEqual(cartao.x + cartao.width + 0.5);
    await context.close();
  }
});

test("F-4: nada estoura a largura, nem com um nome de projeto de 230 letras, em 1440 e 390 px nos dois temas", async ({ browser, start }) => {
  const app = await start();
  for (const [w, scheme] of COMBOS) {
    const { page, context } = await abrir(browser, app, w, scheme);
    await page.evaluate(() => {
      const o = document.createElement("option");
      o.value = "projeto-longo";
      o.textContent = "projeto-com-nome-muito-longo-".repeat(8);
      document.querySelector("[data-testid=finops-project]")!.appendChild(o);
    });
    const m = await page.evaluate(() => {
      const c = document.querySelector("[data-testid=finops-filtros]")!;
      const r = c.getBoundingClientRect();
      const filhos = [...c.querySelectorAll("button, input, select")].map((e) => e.getBoundingClientRect().right);
      return { doc: document.documentElement.scrollWidth, janela: window.innerWidth, cartaoRolagem: c.scrollWidth - c.clientWidth, fora: Math.max(...filhos) - r.right };
    });
    expect(m.doc, `${w} ${scheme}`).toBeLessThanOrEqual(m.janela);
    expect(m.cartaoRolagem, `${w} ${scheme} cartão`).toBeLessThanOrEqual(0);
    expect(m.fora, `${w} ${scheme} controle fora do cartão`).toBeLessThanOrEqual(0.5);
    await context.close();
  }
});
