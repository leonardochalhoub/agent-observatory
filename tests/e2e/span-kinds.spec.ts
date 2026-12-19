import { expect, test } from "./app";
import { abrirGrupos } from "./grupos";

test("julgamento, gate, contexto e decisão aparecem em Passos e no filtro", async ({ page, start }) => {
  const app = await start();
  const list = await app.json("/api/runs");
  let id = 0;
  let spans: any[] = [];
  for (const run of Array.isArray(list) ? list : list.runs) {
    const got = (await app.json(`/api/runs/${run.id}/spans`)).spans;
    if (got.some((s: any) => s.kind === "julgamento")) {
      id = run.id;
      spans = got;
      break;
    }
  }
  expect(id, "as fixtures têm julgamento").toBeGreaterThan(0);
  await page.goto(app.url(`/?run=${id}`));
  await abrirGrupos(page);
  const items = page.getByTestId("span");
  await expect(items).toHaveCount(spans.length);
  for (const kind of ["julgamento", "gate", "decisão"]) {
    const expected = spans.filter((s) => s.kind === kind).length;
    expect(expected, kind).toBeGreaterThan(0);
    await page.getByLabel("Tipo de passo").selectOption(kind);
    const own = items.filter({ hasText: new RegExp(`^${kind}`) });
    await expect(own).toHaveCount(expected);
    await expect(own.first()).not.toContainText("duração");
    await expect(own.first()).not.toContainText("status");
  }
  await page.getByLabel("Tipo de passo").selectOption("julgamento");
  await expect(items.filter({ hasText: /^julgamento/ }).first()).not.toContainText(/veredito|temperatura/);
  await expect(page.getByLabel("Tipo de passo").locator("option[value=contexto]")).toHaveCount(1);
});
