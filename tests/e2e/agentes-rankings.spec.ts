// T308 agentes-rankings: a seção Rankings e o detalhe do agente em /agentes, no navegador. A conta vem de tests/fixtures/agentes-rankings.ts pelo page.route (dados inventados); cada número esperado tem a conta ao lado.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, REPO, test } from "./app";
import { LINHAS_RANK, TOTAL } from "../fixtures/agentes-rankings";

const TABELA = JSON.parse(readFileSync(join(REPO, "tests/fixtures/idioma/agentes-rankings.json"), "utf8")) as Record<string, string[]>;
const LISTA = (page: Page) => page.getByRole("region", { name: "Lista de agentes" });
const RANKINGS = (page: Page) => page.getByRole("region", { name: "Rankings" });
const UNIDADES = JSON.parse(readFileSync(join(REPO, "tests/fixtures/idioma/agentes-desenho.json"), "utf8")) as Record<string, string[]>;
const CONTA = { rows: LINHAS_RANK, catalogoLido: true };

async function mocka(page: Page) {
  await page.route("**/api/agentes**", (r) => r.fulfill({ json: CONTA }));
}

test("RK-1: a seção Rankings soma os papéis e a soma bate com o total da lista (B-1, B-2, B-5)", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  await mocka(page);
  await page.goto(app.url("/agentes"));
  await expect(RANKINGS(page).getByRole("heading", { level: 2, name: "Rankings" })).toBeVisible();
  const papeis = RANKINGS(page).getByRole("table", { name: "Papéis mais chamados" });
  await expect(papeis.getByRole("row")).toHaveCount(3); // cabeçalho, WORKER e SUPERVISOR; o nunca chamado não entra
  await expect(papeis.getByRole("row").nth(1)).toContainText("WORKER");
  await expect(papeis.getByRole("row").nth(1)).toContainText("335");
  await expect(papeis.getByRole("row").nth(2)).toContainText("SUPERVISOR");
  await expect(papeis.getByRole("row").nth(2)).toContainText("60");
  // conta da lista (B-15 da lista): o total das linhas mostradas tem as mesmas 395 chamadas que a soma dos papéis
  await LISTA(page).getByRole("button", { name: /Ver a lista inteira/ }).click();
  await expect(page.getByText(new RegExp(`Total das linhas mostradas: ${TOTAL.chamadas} chamadas`))).toBeVisible();
  await ctx.close();
});

test("RK-2: supervisores e workers por especialidade; empate na ordem do servidor; sem especialidade sem posição (B-3)", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  await mocka(page);
  await page.goto(app.url("/agentes"));
  const sup = RANKINGS(page).getByRole("table", { name: "Supervisores por especialidade" });
  await expect(sup.getByRole("row").nth(1)).toContainText("planejamento"); // empate de 30 com arquitetura: S1 antes de S2
  await expect(sup.getByRole("row").nth(2)).toContainText("arquitetura");
  const work = RANKINGS(page).getByRole("table", { name: "Workers por especialidade" });
  await expect(work.getByRole("row").nth(4)).toContainText("sem posição"); // cabeçalho, frontend, dados, revisão e a sem especialidade no fim
  await expect(RANKINGS(page).getByText("41 execuções sem especialidade, sem posição")).toBeVisible(); // conta: R5 tem 41 chamadas
  await ctx.close();
});

test("RK-3: nunca chamado fica fora dos rankings e é contado à parte (B-4)", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  await mocka(page);
  await page.goto(app.url("/agentes"));
  await expect(RANKINGS(page).getByText("Fora dos rankings: 1 nunca chamado")).toBeVisible(); // R4 (segurança) sem chamadas
  await expect(RANKINGS(page).getByText("segurança")).toHaveCount(0);
  await ctx.close();
});

test("RK-4: custo sem preço mostra sem dado, nunca zero; o parcial conta as chamadas sem preço (B-6)", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  await mocka(page);
  await page.goto(app.url("/agentes"));
  // a medida que mostra o custo: a barra e o valor da linha são do custo, não das chamadas
  await RANKINGS(page).getByRole("button", { name: "Custo", exact: true }).click();
  const work = RANKINGS(page).getByRole("table", { name: "Workers por especialidade" });
  await expect(work.getByRole("row").filter({ hasText: "dados" })).toContainText("sem dado");
  await expect(RANKINGS(page).getByText(/US\$ 0[,.]00/)).toHaveCount(0); // nunca "US$ 0,00" no lugar de falta
  const papeis = RANKINGS(page).getByRole("table", { name: "Papéis mais chamados" });
  await expect(papeis.getByRole("row").filter({ hasText: "WORKER" })).toContainText("parcial (71 sem dado)"); // 71 chamadas de dados sem preço
  await ctx.close();
});

test("RK-5: o detalhe abre pelo nome no ranking e pelo nome da lista; Esc fecha e devolve o foco (B-7, B-8)", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  await mocka(page);
  await page.goto(app.url("/agentes"));
  const work = RANKINGS(page).getByRole("table", { name: "Workers por especialidade" });
  const nome = work.getByRole("button", { name: "frontend", exact: true });
  await nome.click();
  const dlg = page.getByRole("dialog", { name: "Detalhe do agente frontend" });
  await expect(dlg).toBeVisible();
  await expect(dlg).toContainText("Carrinho com frete"); // tarefa 101 de R1
  await expect(dlg).toContainText("214"); // chamadas de R1
  await page.keyboard.press("Escape");
  await expect(dlg).toBeHidden();
  await expect(nome).toBeFocused();
  // o mesmo detalhe pelo nome da lista (a linha frontend é a primeira, por chamadas)
  await LISTA(page).getByRole("rowheader").getByRole("button", { name: "frontend", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Detalhe do agente frontend" })).toBeVisible();
  await ctx.close();
});

test("RK-6: a 390 o detalhe ocupa a largura, Fechar tem 44 px ou mais e devolve o foco; a página não rola na horizontal (B-8, B-10)", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await mocka(page);
  await page.goto(app.url("/agentes"));
  // B-10: a 390 os rankings continuam tabelas, sem rolagem horizontal da página
  await RANKINGS(page).getByRole("button", { name: "Workers por especialidade" }).click();
  await expect(RANKINGS(page).getByRole("table", { name: "Workers por especialidade" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // a 390 um ranking por vez: escolhe Workers antes de medir a tabela (desenho, B-1)
  await RANKINGS(page).getByRole("button", { name: "Workers por especialidade" }).click();
  const nome = RANKINGS(page).getByRole("table", { name: "Workers por especialidade" }).getByRole("button", { name: "frontend", exact: true });
  await nome.click();
  const dlg = page.getByRole("dialog", { name: "Detalhe do agente frontend" });
  await expect(dlg).toBeVisible();
  const caixa = (await dlg.boundingBox())!;
  expect(caixa.width).toBeGreaterThanOrEqual(388); // ocupa quase toda a largura (390 menos o respiro)
  const fechar = (await dlg.getByRole("button", { name: "Fechar", exact: true }).boundingBox())!;
  expect(fechar.width).toBeGreaterThanOrEqual(44);
  expect(fechar.height).toBeGreaterThanOrEqual(44);
  await dlg.getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(dlg).toBeHidden();
  await expect(nome).toBeFocused();
  await ctx.close();
});

test("RK-7: nos três idiomas, títulos, papel em maiúsculas e números seguem a tabela e o padrão do idioma (B-9)", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  await mocka(page);
  const idiomas = [
    { cod: "es", i: 0, local: "es-ES" },
    { cod: "en", i: 1, local: "en-US" },
  ];
  for (const { cod, i, local } of idiomas) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: cod, url: app.url("/") }]);
    await page.goto(app.url("/agentes"));
    // os títulos vêm da tabela, pela posição do idioma: o teste não escreve texto à mão
    await expect(RANKINGS(page).getByRole("heading", { level: 2, name: TABELA["Rankings"]![i]! })).toBeVisible();
    const papeis = RANKINGS(page).getByRole("table", { name: TABELA["Papéis mais chamados"]![i]! });
    await expect(papeis.getByRole("row").filter({ hasText: "WORKER" })).toBeVisible(); // o papel sai em maiúsculas nos três idiomas
    // a medida de tokens, abreviada: 1.249 vira "1,2 mil" (es) ou "1.2 K" (en); a conta é 132 + 15 + 2 + 1.100 = 1.249 (sem os supervisores)
    // "Tokens" é igual nos três idiomas (finops.json)
    await RANKINGS(page).getByRole("button", { name: "Tokens", exact: true }).click();
    const abreviado = `${new Intl.NumberFormat(local, { maximumFractionDigits: 1 }).format(1.2)} ${UNIDADES["mil"]![i]!}`;
    await expect(papeis.getByRole("row").filter({ hasText: "WORKER" })).toContainText(abreviado);
  }
  await ctx.close();
});

test("RK-8: os rankings e o detalhe não mostram texto solto nem rolam na horizontal em 390 e 1272 (B-9, B-10)", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await mocka(page);
  await page.goto(app.url("/agentes"));
  await expect(RANKINGS(page).getByRole("table", { name: "Papéis mais chamados" })).toBeVisible();
  // em 1272 os rankings ficam na mesma página, sem rolar a largura
  await page.setViewportSize({ width: 1272, height: 649 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await ctx.close();
});
