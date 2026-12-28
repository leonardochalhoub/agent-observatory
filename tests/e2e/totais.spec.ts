import { detailTexts, expect, expectUsd, node, noDigitFields, openCard, openFinops, openRun, panelOf, S, setProject, setRange, test, screenText } from "./app";

const MODES: [RegExp, string, string][] = [
  [/^Pela assinatura$/, "subscription", "bill-login"],
  [/^Cobrança não identificada$/, "unknown", "bill-unrecorded"],
  [/^Pago por uso$/, "api", "bill-api"],
];

test("E-BILL equivalente total é a soma dos três modos, com quebra por modo e nada de total em dinheiro", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  await setRange(page, "2026-12-09", "2026-12-09"); // 09/12 só tem F-BILL
  const total = MODES.reduce((a, [, , id]) => a + S[id].nanoUsd, 0);
  await expectUsd(page.getByTestId("finops-total"), total);
  for (const [label, , id] of MODES) {
    const cartao = page.getByTestId("finops-kpis").locator(".kpi").filter({ has: page.getByRole("heading", { name: label }) });
    await expect(cartao, String(label)).toHaveCount(1);
    await expectUsd(cartao, S[id].nanoUsd);
  }
  // valores exatos por trás da tela (a tela arredonda)
  const api = await app.json("/api/finops?period=intervalo&from=2026-12-09&to=2026-12-09");
  expect(api.total.nanoUsd).toBe(total);
  expect(Object.fromEntries(api.byBilling.filter((x: any) => x.metric.calls).map((x: any) => [x.key, x.metric.nanoUsd])))
    .toEqual(Object.fromEntries(MODES.map(([, mode, id]) => [mode, S[id].nanoUsd])));
  await setProject(page, "f-bill-api");
  await expectUsd(page.getByTestId("finops-total"), S["bill-api"].nanoUsd);
  const text = await page.locator("body").innerText();
  expect(text).toContain("Equivalente em API (estimativa)");
  expect(text).not.toMatch(/total em dinheiro|total pago|a pagar|mensalidade|fatura/i);
});

test("E-LABEL todas as telas, cartão e FinOps usam os rótulos de estimativa e nenhum proibido", async ({ page, start }) => {
  const app = await start();
  const seen: [string, string][] = [];
  const scan = async (where: string, skip?: string) => {
    await noDigitFields(page.locator("body"), where);
    const text = await page.locator("body").evaluate(screenText, skip);
    expect(text.trim().length, where).toBeGreaterThan(0);
    seen.push([where, text]);
    return text;
  };
  const estimate = (text: string, where: string) => {
    expect(text, where).toContain("Equivalente em API (estimativa)");
    expect(text, where).toContain("≈");
    expect(text, where).toContain("não é cobrança");
  };

  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-item").first()).toBeVisible();
  await scan("/execucoes");
  await openRun(page, app, "sup-main");
  estimate(await scan("arquitetura"), "arquitetura");
  const card = await openCard(page, node(page, "sup-main"));
  await expect(card).toContainText("Equivalente em API");
  await expect(card).toContainText("≈");
  await expect(card).toContainText("não é cobrança");
  await scan("cartão");
  await card.getByTestId("ver-fonte").or(card.locator("button[data-metric]")).first().click();
  await expect(page.getByTestId("provenance")).toBeVisible();
  await scan("procedência");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await node(page, "sup-main").click();
  for (const [tab, text] of Object.entries(await detailTexts(page))) seen.push([`detalhe ${tab}`, text]);
  for (const tab of ["tab-linha", "tab-tabela"]) {
    await page.getByTestId(tab).click();
    await expect(page.getByTestId(tab)).toHaveAttribute("aria-selected", "true");
    // espera a aba desenhar: varrer antes disso fazia o teste passar ou falhar conforme a máquina
    await expect((await panelOf(page, tab)).locator("[data-metric]").first()).toBeVisible();
    await scan(tab);
  }
  await openFinops(page, app);
  await expect(page.getByTestId("finops-total")).toContainText("≈");
  // "Quanto leva e quanto custa" (finops-tempo) e a lista dele (tempo-lista) usam Custo/Gasto por desenho aprovado; o resto da tela segue proibido
  estimate(await scan("finops", '[data-testid="finops-tempo"], [data-testid="tempo-lista"]'), "finops");
  await page.goto(app.url("/ingestao"));
  await expect(page.locator("main")).toBeVisible();
  await scan("ingestao");

  // dizer que falta o custo não é mostrar gasto: só nestas frases a palavra entra (dono, 22/12)
  const FALTA_O_CUSTO = /custo não calculado|falta o custo de [\d.]+ chamadas?|(com|sem) custo calculado/gi;
  for (const [where, text] of seen) expect(text.replace(FALTA_O_CUSTO, ""), where).not.toMatch(/(?<!\p{L})(custos?|gastos?|mensalidades?)(?!\p{L})/iu);
});
