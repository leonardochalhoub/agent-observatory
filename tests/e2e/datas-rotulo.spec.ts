// F7b folha 3 (item 5 do Designer): os campos de data do FinOps têm rótulo "De" e "Até", sem formato; o período escolhido aparece por extenso em dd/mm/aaaa.
// Os campos saíram da barra e vivem no painel Personalizado (periodo-finops-tokenomics); o formato aparece só como dica (placeholder).
import { expect, openFinops, painelPersonalizado, setRange, test } from "./app";

test("DT-1: os rótulos dos campos de data são só De e Até", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  const painel = await painelPersonalizado(page);
  for (const nome of ["De", "Até"]) {
    await expect(painel.getByLabel(nome, { exact: true }).locator("xpath=ancestor::label")).toHaveText(new RegExp(`^\\s*${nome}\\s*$`));
  }
});

test("DT-2: nenhum rótulo dos filtros menciona formato de data", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  const filtros = page.getByTestId("finops-filtros");
  await expect(filtros).toBeVisible();
  const textos = [...(await filtros.locator("label").allInnerTexts()), ...(await (await painelPersonalizado(page)).locator("label").allInnerTexts())];
  expect(textos.length).toBeGreaterThanOrEqual(3);
  for (const t of textos) expect(t, "rótulo com formato de data").not.toMatch(/dd|mm|aaaa|yyyy/i);
});

test("DT-3: o período escolhido continua por extenso em dd/mm/aaaa e muda com o filtro; os campos seguem pt-BR (guarda)", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  const label = page.getByTestId("period-label");
  await setRange(page, "2026-12-09", "2026-12-10");
  await expect(label).toHaveText("09/12/2026 a 10/12/2026");
  await setRange(page, "2026-12-01", "2026-12-12");
  await expect(label).toHaveText("01/12/2026 a 12/12/2026");
  const painel = await painelPersonalizado(page);
  for (const nome of ["De", "Até"]) {
    // o idioma vem da página (html lang); os campos de texto não trazem lang próprio
    expect(await painel.getByLabel(nome, { exact: true }).evaluate((e) => e.closest("[lang]")?.getAttribute("lang"))).toBe("pt-BR");
  }
});
