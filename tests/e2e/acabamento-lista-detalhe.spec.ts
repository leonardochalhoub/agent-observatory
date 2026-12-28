// F5d acabamento-lista-detalhe: o rótulo Buscar numa linha e o contexto máximo uma vez só no detalhe.
import { expect, node, openRun, test } from "./app";

/** linhas que o texto "Buscar" ocupa: o rótulo visível quebrado em duas dá 2; sem rótulo visível, vale o aria-label com placeholder */
const linhasDoBuscar = (page: import("@playwright/test").Page) =>
  page.locator('[data-testid="run-filtros"] input[type="search"]').first().evaluate((input) => {
    const campo = input as HTMLInputElement;
    const rotulo = campo.closest("label");
    const andador = rotulo && document.createTreeWalker(rotulo, NodeFilter.SHOW_TEXT);
    let texto: Node | null = null;
    while (andador?.nextNode()) if (/Buscar/.test(andador.currentNode.textContent ?? "")) { texto = andador.currentNode; break; }
    if (!texto) return campo.getAttribute("aria-label") === "Buscar" && !!campo.placeholder ? 1 : -1;
    const r = document.createRange();
    r.selectNodeContents(texto);
    return new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size;
  });

for (const [w, h, caminho] of [[1440, 900, "run"], [1440, 900, "lista"], [390, 844, "lista"]] as const)
  test(`A-1 ${w}x${h} (${caminho}): o rótulo "Buscar" ocupa uma linha só`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: w, height: h });
    await page.goto(app.url(caminho === "run" ? `/?run=${app.runId("tree-main")}` : "/execucoes"));
    await expect(page.locator('[data-testid="run-filtros"] input[type="search"]').first()).toBeVisible();
    expect(await linhasDoBuscar(page)).toBe(1);
    await expect(page.getByRole("searchbox", { name: "Buscar" }).first()).toBeVisible();
  });

test("A-2: com o detalhe aberto em qualquer aba, 'contexto máximo' aparece uma vez só no painel, no resumo 'Só este agente'", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  const detalhe = page.getByTestId("detail");
  await expect(detalhe).toBeVisible();
  await expect(page.getByTestId("card-own")).toContainText("contexto máximo:");
  // as métricas ficam só na aba Resumo (F6e): nas outras abas o texto não aparece, e no DOM há um único campo
  for (const aba of ["resumo", "contexto", "io", "decisoes", "tokens"]) {
    await page.getByTestId(`detail-tab-${aba}`).click();
    await expect(page.getByTestId(`detail-tab-${aba}`)).toHaveAttribute("aria-selected", "true");
    const texto = await detalhe.innerText();
    expect(texto.match(/contexto máximo/gi) ?? [], `aba ${aba}`).toHaveLength(aba === "resumo" ? 1 : 0);
    await expect(detalhe.locator('[data-field="contexto"]'), `aba ${aba}`).toHaveCount(1);
  }
  await page.getByTestId("detail-tab-resumo").click();
  await expect(page.getByTestId("card-own")).toContainText("contexto máximo:");
  await expect(page.getByTestId("card-own").locator('[data-field="contexto"]')).toHaveCount(1);
});

test("A-3: sem contexto registrado o painel diz 'não registrado' uma vez só", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("solo-main");
  await page.route(`**/api/runs/${id}/tree`, async (route) => {
    const tree = await (await route.fetch()).json();
    for (const n of tree.nodes) n.maxContext = null;
    await route.fulfill({ json: tree });
  });
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  // o resumo fica na aba Resumo (F6e), aberta por padrão: nela o texto aparece uma vez só
  await expect(page.getByTestId("card-own")).toContainText("contexto máximo: não registrado");
  const texto = await page.getByTestId("detail").innerText();
  expect(texto.match(/contexto máximo/gi) ?? []).toHaveLength(1);
  await expect(page.getByTestId("card-own")).toContainText("contexto máximo: não registrado");
});
