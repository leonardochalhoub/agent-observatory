// F58 desempenho-tela-c2: o acabamento de /desempenho como na amostra aprovada, medido no navegador.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { RESPOSTA } from "./desempenho-tela-cena";

test.describe.configure({ timeout: 40_000 });
expect.configure({ timeout: 10_000 });

async function abre(page: Page, url: string, width = 1248) {
  await page.unrouteAll();
  await page.route("**/api/desempenho?*", (r) => r.fulfill({ json: { ...RESPOSTA, avisos: [{ tipo: "sem-arquivo" }] } }));
  await page.setViewportSize({ width, height: 844 });
  await page.goto(url);
  await expect(page.locator("tr[data-tarefa]")).toHaveCount(12);
}
const css = (page: Page, sel: string, p: string) => page.locator(sel).first().evaluate((e, k) => getComputedStyle(e).getPropertyValue(k), p);
const caixa = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!;
const linha = (n: number) => `tr[data-tarefa="${n}"]`;
const meio = async (page: Page, sel: string) => { const c = await caixa(page, sel); return c.y + c.height / 2; };

test("DA-1: a 1248, cabeçalho, cartões, tabela, selo, barra e linha aberta como na amostra", async ({ page, start }) => {
  const app = await start();
  await page.emulateMedia({ colorScheme: "light" });
  await abre(page, app.url("/desempenho"));
  const muted = await css(page, ".desempenho-caixa > header p", "color");
  const ink = await css(page, `${linha(312)} .titulo`, "color");

  // topo
  expect(Math.abs((await meio(page, "main h1")) - (await meio(page, ".desempenho .periodos")))).toBeLessThan(8);
  expect((await caixa(page, ".desempenho .periodos")).x).toBeGreaterThan(600);
  expect(await css(page, "[data-testid=desempenho-frase]", "color")).toBe(muted);
  expect(await css(page, "[data-testid=desempenho-avisos]", "list-style-type")).toBe("none");
  expect(await css(page, "[data-testid=desempenho-avisos]", "font-size")).toBe("12px");
  expect(await css(page, "[data-testid=desempenho-avisos]", "color")).toBe(muted);

  // cartões
  const acima = page.getByTestId("desempenho-acima").locator("strong");
  expect(await acima.textContent()).toBe("8h5min");
  await expect(acima.locator("small")).toHaveText(["h", "min"]);
  expect(await css(page, "[data-testid=desempenho-acima] small", "font-weight")).toBe("600");
  expect(await page.locator(".desempenho-cartao .faixa span").evaluateAll((es) => es.map((e) => e.getAttribute("data-resultado")))).toEqual(["abaixo", "dentro", "passou", "muito-acima"]);
  expect(await css(page, ".desempenho-cartao .faixa span", "border-radius")).toBe("3px");
  expect((await css(page, ".desempenho-cartao .contas", "grid-template-columns")).split(" ")).toHaveLength(2);
  await expect(page.locator(".desempenho-cartao .contas b")).toHaveText(["1", "1", "6", "3"]);
  expect(await css(page, ".desempenho-cartao p.ir", "color")).toBe(ink);
  expect(await css(page, ".desempenho-cartao p.ir", "font-weight")).toBe("500");

  // cabeçalho da tabela e interruptor
  await expect(page.locator(".desempenho-tabela .legenda")).toHaveCount(0);
  expect(await css(page, ".desempenho-legenda", "border-top-width")).toBe("0px");
  expect(await css(page, ".desempenho-legenda", "font-size")).toBe("12px");
  expect(await css(page, ".desempenho-legenda", "line-height")).toBe("16px");
  expect(await css(page, ".desempenho-legenda i", "opacity")).toBe("1");
  expect(await css(page, ".desempenho-tabela thead tr", "align-items")).toBe("end");
  expect(await css(page, ".desempenho-tabela thead tr", "border-top-width")).toBe("0px");
  await expect(page.locator("th.c-s")).toHaveAttribute("aria-sort", "descending");
  await expect(page.locator("th.c-s button")).toContainText("↓");
  expect(Math.abs((await caixa(page, ".desempenho-so i")).x - (await caixa(page, ".desempenho-so")).x)).toBeLessThan(1);

  // linha
  const chip = `${linha(312)} .c-e .desempenho-chip`;
  expect((await caixa(page, chip)).width).toBe(28);
  expect(await css(page, chip, "border-top-style")).toBe("dashed");
  expect(await css(page, chip, "border-radius")).toBe("50%");
  for (const sel of [".c-rr", ".c-p .valor", ".c-te span"]) expect(await css(page, `${linha(312)} ${sel}`, "font-weight")).toBe("600");
  expect(await css(page, `${linha(312)} td.c-rr`, "text-align")).toBe("left");
  expect(await css(page, `${linha(307)} .c-te span`, "color")).toBe(muted);
  expect(await css(page, `${linha(312)} .fac`, "display")).toBe("block");
  await expect(page.locator(`${linha(312)} .sub .desempenho-chip`)).toBeHidden();
  await expect(page.locator(`${linha(305)} .c-c small`)).toHaveText("1 h 14 min");
  for (const [n, palavra, d] of [[305, "falta", "M10.8 2.6 13.4 5.2 5.4 13.2 2.4 13.6 2.8 10.6Z"], [312, "escrita", "M3 8.5 6.5 12 13 4.5"]] as const) {
    await expect(page.locator(`${linha(n)} .c-l`)).toHaveText(palavra);
    await expect(page.locator(`${linha(n)} .c-l svg path`)).toHaveAttribute("d", d);
  }
  const seta = `${linha(312)} .desempenho-abre`;
  expect(await css(page, seta, "border-top-width")).toBe("0px");
  expect(await css(page, seta, "background-color")).toBe("rgba(0, 0, 0, 0)");
  await expect(page.locator(`${seta} svg path`)).toHaveAttribute("d", "M2.5 4.5 6 8l3.5-3.5");

  // barra
  const pr = `${linha(312)} .desempenho-pr`;
  expect(await css(page, `${pr} .traco`, "opacity")).toBe("1");
  expect(await css(page, `${pr} .traco`, "background-color")).toBe(ink);
  expect(await css(page, `${pr} .r1`, "border-top-left-radius")).toBe("5px");
  expect(await css(page, `${pr} .r2`, "border-top-left-radius")).toBe("0px");
  const [trilha, fim] = [await caixa(page, `${pr} .trilha`), await caixa(page, `${pr} svg.fim`)];
  expect(fim.x).toBeGreaterThanOrEqual(trilha.x + trilha.width - 0.5);
  expect(await css(page, `${pr} svg.fim`, "stroke")).toBe("rgb(122, 15, 102)");
  expect(await css(page, `${linha(312)} .desempenho-razao`, "text-align")).toBe("left");
  expect(await css(page, `${linha(312)} .desempenho-razao`, "font-weight")).toBe("600");

  // selo: cinco desenhos
  await page.getByRole("button", { name: "Ver todas (14)" }).click();
  for (const [n, d] of [[305, "M1.5 6h9L6 1zM1.5 11h9L6 6z"], [309, "M1.5 8.5h9L6 2.5z"], [307, "M2 3.6h8v1.7H2zM2 6.9h8v1.7H2z"], [280, "M1.5 3.5h9L6 9.5z"], [270, "M2 5.2h8v1.7H2z"]] as const) {
    await expect(page.locator(`${linha(n)} .desempenho-selo svg path`)).toHaveAttribute("d", d);
  }
  const selo = `${linha(305)} .desempenho-selo`;
  expect((await caixa(page, `${selo} svg`)).width).toBe(12);
  expect(await css(page, `${selo} svg`, "fill")).toBe(await css(page, selo, "color"));

  // linha aberta
  await page.locator(`${linha(312)} .c-t`).click();
  expect(await css(page, ".desempenho-det h3", "color")).toBe(ink);
  const [nome, min] = [await caixa(page, ".desempenho-causas li b"), await caixa(page, ".desempenho-causas li > span")];
  expect(min.x).toBeGreaterThan(nome.x + nome.width);
  expect(Math.abs(min.y - nome.y)).toBeLessThan(4);
  expect(await css(page, ".desempenho-proporcao > i", "border-radius")).toBe("4px");

  // inglês e espanhol
  for (const [lingua, numeros, titulo] of [["en", "of 13 done ·", "Where the time went"], ["es", "de 13 completadas ·", "En qué se fue el tiempo"]] as const) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: lingua, url: app.url("/") }]);
    await abre(page, app.url("/desempenho?tarefa=312"));
    await expect(page.getByTestId("desempenho-comparadas").locator("p")).toContainText(numeros);
    await expect(page.locator(".desempenho-det .tempo h3")).toHaveText(titulo);
  }
});

test("DA-2: a 984 e 390, sem rolagem lateral, períodos, pontos no título e seta de 44", async ({ page, start }) => {
  const app = await start();
  for (const width of [984, 390]) {
    await abre(page, app.url("/desempenho?tarefa=312"), width);
    await expect(page.locator("tr.desempenho-det")).toHaveCount(1);
    await expect(page.getByTestId("periodo-mes")).toBeVisible();
    const [titulo, periodos] = [await meio(page, "main h1"), await meio(page, ".desempenho .periodos")];
    if (width >= 700) expect(Math.abs(titulo - periodos)).toBeLessThan(8);
    else expect(periodos).toBeGreaterThan(titulo);
    const mini = `${linha(312)} .sub .desempenho-chip`;
    await expect(page.locator(mini)).toBeVisible();
    expect((await caixa(page, mini)).width).toBe(22);
    expect(await css(page, mini, "border-top-style")).toBe("dashed");
    const seta = await caixa(page, `${linha(312)} .desempenho-abre`);
    expect([seta.width, seta.height]).toEqual([44, 44]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  }
});
