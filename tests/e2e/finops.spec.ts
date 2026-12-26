import { rmSync } from "node:fs";
import { join } from "node:path";
import { CODEX_PERIODS, CODEX_TOTAL, expect, expectCharts, expected, expectUsd, openFinops, painelPersonalizado, S, setProject, setRange, SUB, test, timeBuckets } from "./app";

test("E-FIN-UI pílulas, De/Até e projeto; intervalo escrito, tabelas, um eixo, dados desde, vazio, claro, escuro e 390 px", async ({ page, browser, start }) => {
  // sem a sessão de janeiro, o histórico inteiro começa em 30/11 às 22:30 (São Paulo)
  const app = await start({ prepare: (dir) => rmSync(join(dir, "claude", "f-time", "time-year.jsonl")), calls: expected.totals.calls - S["time-year"].calls });
  await openFinops(page, app);
  const label = page.getByTestId("period-label");
  const total = page.getByTestId("finops-total");

  const sup = SUB["sup-main"].subtree.nanoUsd + ["six-main", 1, 2, 3, 4, 5, 6].reduce<number>((a, i) => a + S[typeof i === "number" ? `agent-six-${i}` : i].nanoUsd, 0);
  const written: [string, RegExp[]][] = [
    ["dia", [/12\/12/]],
    ["semana", [/07\/12/, /13\/12/]],
    ["mes", [/01\/12.*31\/12|dez/is]],
    ["6meses", [/01\/07|jul/i, /31\/12|dez/i]],
  ];
  await setProject(page, "f-sup");
  for (const [key, patterns] of written) {
    await page.getByTestId(`periodo-${key}`).click();
    for (const p of patterns) await expect(label, key).toContainText(p);
    await expectUsd(total, sup); // F-SUP é toda de 12/12
  }
  await page.getByTestId("periodo-semana").click();
  await setProject(page, "f-tree");
  await expectUsd(total, expected.subtrees.executionTotals["tree-main"].nanoUsd);
  await page.getByTestId("periodo-dia").click();
  await expect(total).toHaveText("nenhuma execução · US$ 0,00"); // F-TREE é de 11/12: o dia não tem execução

  await setProject(page, "f-bill");
  // De depois de Até não aplica: o painel diz e o Aplicar fica desligado (o painel novo não troca as datas)
  const painel = await painelPersonalizado(page);
  await painel.getByLabel("De", { exact: true }).fill("10/12/2026");
  await painel.getByLabel("Até", { exact: true }).fill("09/12/2026");
  await expect(painel.getByRole("status")).toHaveText("De não pode ser depois de Até.");
  await expect(painel.getByRole("button", { name: "Aplicar", exact: true })).toBeDisabled();
  await setRange(page, "2026-12-09", "2026-12-10");
  await expect(label).toContainText("09/12");
  await expect(label).toContainText("10/12");
  await expectUsd(total, S["bill-login"].nanoUsd + S["bill-unrecorded"].nanoUsd);
  await setRange(page, "2026-10-01", "2026-10-02");
  await expect(total).toHaveText("nenhuma execução · US$ 0,00");

  await openFinops(page, app); // sem filtro de projeto
  await page.getByTestId("periodo-6meses").click();
  await expect(page.getByTestId("data-since")).toBeVisible();
  await expect(page.getByTestId("data-since")).toContainText(/dados desde/i);
  await expect(page.getByTestId("data-since")).toContainText("30/11/2026");

  // sem falso aviso: no dia, o histórico (desde 30/11) não é menor que o período
  await page.getByTestId("periodo-dia").click();
  await expect(label).toContainText("12/12");
  await expect(page.getByTestId("data-since")).toBeHidden();

  // cada gráfico tem a própria tabela visível, com os baldes exatos (F-TIME e F-CODEX)
  const { ranges, project } = expected.periods;
  await setProject(page, project);
  for (const [key, want] of Object.entries<any>(ranges)) {
    if (want.custom) await setRange(page, want.custom.from, want.custom.to);
    else await page.getByTestId(`periodo-${key}`).click();
    await expectUsd(total, want.nanoUsd);
    await expectCharts(page, timeBuckets(want.buckets), `${project} ${key}`);
  }
  await setProject(page, "f-codex");
  for (const [key, buckets] of Object.entries(CODEX_PERIODS)) {
    await page.getByTestId(`periodo-${key}`).click();
    await expectUsd(total, CODEX_TOTAL.nano);
    await expect(total).toContainText(`parcial (${CODEX_TOTAL.missing} sem dado)`);
    await expectCharts(page, buckets, `f-codex ${key}`);
  }
  await setRange(page, ranges.intervalo.custom.from, ranges.intervalo.custom.to); // F-CODEX não tem nada antes de 12/12
  await expect(total).toHaveText("nenhuma execução · US$ 0,00");

  for (const scheme of ["light", "dark"] as const)
    for (const width of [1440, 390]) {
      const small = width === 390;
      const context = await browser.newContext({ colorScheme: scheme, viewport: { width, height: 844 }, hasTouch: small, isMobile: small });
      const view = await context.newPage();
      await openFinops(view, app);
      await setProject(view, project);
      await view.getByTestId("periodo-semana").click();
      await expect(view.getByTestId("period-label")).toContainText("07/12");
      await expectUsd(view.getByTestId("finops-total"), ranges.semana.nanoUsd);
      await expectCharts(view, timeBuckets(ranges.semana.buckets), `${scheme} ${width}`);
      await expect.poll(() => view.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), { message: `${scheme} ${width}` }).toBeLessThanOrEqual(0);
      await context.close();
    }
});
