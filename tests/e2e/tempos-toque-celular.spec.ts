import { expect, test } from "./app";
import { cena, dashboardFalso } from "./dashboard-cena";

const HORA = 3_600_000;

test("TT-1 conversas e sem vínculo têm linhas e alvos separados em 390 px", async ({ page, start }) => {
  const app = await start();
  const origem = (horas: number) => ({ ms: horas * HORA, horas, custoCentavos: horas, semPreco: [], execucoes: 1, cobertura: { estado: "com-dados" } });
  const sem = { ...origem(3), cobertura: { estado: "sem-vinculo" } };
  await cena(page, { dashboard: (p) => dashboardFalso(p, {
    tempo: { ms: 10 * HORA, antes: null }, trabalho: { ms: 10 * HORA },
    custo: { nanoUsd: 100_000_000, antes: null, semPreco: 0, modelosSemPreco: [] },
    origens: { agentes: origem(4), conversasVinculadas: origem(3), semVinculo: sem, total: origem(10) },
  }) });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(app.url("/"));

  const conversas = page.locator('[data-testid="tempo-conversas"] > .tempo-medida a.abre');
  const semVinculo = page.locator('[data-testid="tempo-semVinculo"] .tempo-medida a.abre');
  await expect(conversas).toBeVisible();
  await expect(semVinculo).toBeVisible();
  await expect(page.locator('[data-testid="tempo-conversas"] .tempo-nome')).toContainText(/conversas/i);
  await expect(page.locator('[data-testid="tempo-semVinculo"] .tempo-sem-vinculo-texto')).toContainText(/sem vínculo/i);

  const rect = async (alvo: typeof conversas) => alvo.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
  });
  const [a, b] = await Promise.all([rect(conversas), rect(semVinculo)]);
  for (const box of [a, b]) {
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  expect(a.bottom).toBeLessThanOrEqual(b.y);

  for (const alvo of [conversas, semVinculo]) {
    await alvo.scrollIntoViewIfNeeded();
    const box = await rect(alvo);
    const ponto = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const hitHref = await page.evaluate(({ x, y }) => {
      const hit = document.elementFromPoint(x, y)?.closest("a.abre");
      return hit instanceof HTMLAnchorElement ? hit.href : null;
    }, ponto);
    expect(hitHref).toBe(await alvo.evaluate((el) => el instanceof HTMLAnchorElement ? el.href : null));
  }
});
