// Folha B, A-4, R-8, R-9 e R-10: cada fonte tem uma linha que abre nas partes; as partes somam a linha e as linhas somam o total; sem novidade há mais de uma hora, cinza e não erro.
import { expect, test } from "./app";
import { abreEm } from "./fontes-leitura";

test("A-4: as partes somam a linha e as linhas somam o total (fontes sem o Orca)", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt");
  // claude 412 + 37 = 449; codex 96; factory 58 + 14 + 9 = 81; 449 + 96 + 81 = 626 = total
  await expect(page.getByTestId("fonte-claude").locator("summary")).toContainText("449");
  await expect(page.getByTestId("fonte-codex").locator("summary")).toContainText("96");
  await expect(page.getByTestId("fonte-factory").locator("summary")).toContainText("81");
  await page.getByTestId("fontes-como").locator("summary").click();
  await expect(page.getByTestId("fontes-como")).toContainText("626");
  await page.getByTestId("fonte-factory").locator("summary").click();
  for (const n of ["58", "14", "9"]) await expect(page.getByTestId("fonte-factory")).toContainText(n);
  await page.context().close();
});

test("R-8: abrir a linha mostra as partes; a linha diz quanto foi lido e há quanto chegou a última novidade", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt");
  const claude = page.getByTestId("fonte-claude");
  await expect(claude.locator("summary")).toContainText("Claude Code");
  await expect(claude).not.toHaveAttribute("open", "");
  await claude.locator("summary").click();
  await expect(claude).toContainText("412");
  await expect(claude).toContainText("37");
  // Codex: última novidade há 2 horas (fixture) aparece na linha
  await expect(page.getByTestId("fonte-codex").locator("summary")).toContainText(/há 2 horas/);
  await page.context().close();
});

test("R-10: fonte sem novidade há mais de uma hora fica em cinza, sem marca de erro", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt");
  const cinza = await page.evaluate(() => {
    const e = document.createElement("i");
    e.style.color = "var(--color-muted)";
    document.body.append(e);
    const c = getComputedStyle(e).color;
    e.remove();
    return c;
  });
  const linha = page.getByTestId("fonte-codex");
  expect(await linha.locator("summary").evaluate((e) => getComputedStyle(e).color)).toBe(cinza);
  // contrato (corpo B, B-5): fonte sem novidade há mais de uma hora leva data-marca="nota"; nunca "alerta"
  await expect(linha.locator('[data-marca="nota"]').first()).toBeAttached();
  await expect(linha.locator('[data-marca="alerta"]')).toHaveCount(0);
  await page.context().close();
});
