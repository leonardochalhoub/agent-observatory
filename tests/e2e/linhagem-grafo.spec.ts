import { expect, test } from "./app";

test.describe.configure({ timeout: 60_000 });
expect.configure({ timeout: 15_000 });

const abrir = async (page: import("@playwright/test").Page, url: string) => {
  await page.goto(url);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
};
const tabela = (page: import("@playwright/test").Page, nome: string) =>
  page.locator("ul.tabelas button.tabela").filter({ has: page.locator(".nome", { hasText: new RegExp(`^${nome}$`) }) });

test("A-1: grafo e mapa coincidem nas ligações conhecidas dos dois sentidos", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app.url("/linhagem"));
  // Pares coluna/tabela declarados no mapa atual, incluindo relação nos dois sentidos.
  const casos = [
    { foco: "run", lado: "o", coluna: "parent_ext", alvo: "run" },
    { foco: "run", lado: "d", coluna: "run_id", alvo: "event" },
    { foco: "run", lado: "d", coluna: "run_id", alvo: "usage" },
    { foco: "run", lado: "d", coluna: "run_id", alvo: "decision" },
    { foco: "run", lado: "d", coluna: "run_id", alvo: "judgment" },
    { foco: "run", lado: "d", coluna: "from_id", alvo: "edge" },
    { foco: "item_evento", lado: "d", coluna: "evento", alvo: "mudanca_situacao" },
  ] as const;
  for (const c of casos) {
    await tabela(page, c.foco).click();
    const lado = page.locator(`[data-lado="${c.lado}"]`);
    await lado.getByRole("button", { name: /Ver origem|Ver destino/ }).click();
    const no = lado.locator(".no").filter({ hasText: c.alvo }).first();
    await expect(no, `${c.foco}.${c.coluna} -> ${c.alvo}`).toBeVisible();
    await page.locator("table.colunas .botao-col").filter({ hasText: new RegExp(`^${c.coluna}$`) }).first().click();
    await expect(page.locator(".escolha-txt")).toContainText(c.coluna);
  }
});

test("A-2: coluna, foco e retorno funcionam com clique e teclado", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app.url("/linhagem"));
  await page.locator("table.colunas .botao-col").first().click();
  await expect(page.locator(".escolha-txt")).not.toBeEmpty();
  await tabela(page, "event").click();
  await expect(page.locator(".nome-raiz")).toHaveText("event");
  await tabela(page, "run").focus();
  await page.keyboard.press("ArrowDown");
  await expect(tabela(page, "event")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(".nome-raiz")).toHaveText("event");
  await page.keyboard.press("Home");
  await expect(page.locator(".nome-raiz")).toHaveText("run");
});

test("A-3: lista e nó central preservam nome e contagem de colunas", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app.url("/linhagem"));
  for (const nome of ["run", "event", "usage", "decision", "judgment", "edge", "cost_state", "cursor", "ingest_issue", "meta", "item_evento", "mudanca_situacao"]) {
    const item = tabela(page, nome);
    const qtd = (await item.locator(".qtd").innerText()).match(/\d+/)?.[0];
    expect(qtd, nome).toBeTruthy();
    await item.click();
    await expect(page.locator(".nome-raiz")).toHaveText(nome);
    await expect(page.locator(".qtd").filter({ hasText: new RegExp(`^${qtd} colunas$`) }).last()).toBeVisible();
  }
});

test("A-4: tabela mais ampla cabe em celular e computador nos três idiomas", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app.url("/linhagem"));
  await tabela(page, "usage").click();
  for (const [width, height] of [[390, 844], [1272, 850]] as const) {
    await page.setViewportSize({ width, height });
    for (const [label, heading] of [["Português (Brasil)", "Linhagem"], ["Español (España)", "Linaje"], ["English (United States)", "Lineage"]] as const) {
      if (width === 1272) await page.getByRole("radio", { name: label, exact: true }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px ${label}`).toBe(true);
      await expect(page.locator("table.colunas tbody tr").first()).toBeVisible();
    }
  }
});
