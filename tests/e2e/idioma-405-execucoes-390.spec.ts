// Tarefa 405: a 390 px o nome, o projeto e o modelo de cada execução se leem. Dados sintéticos.
import { expect, test } from "./app";

test("E390-1: a 390 o nome tem até 2 linhas na largura da data e o projeto usa a largura toda", async ({ browser, start }) => {
  const app = await start();
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await page.goto(app.url("/execucoes"));
  const itens = page.getByTestId("run-item").filter({ visible: true });
  await expect(itens.first()).toBeVisible();
  const m = await itens.evaluateAll((es) =>
    es.map((e) => {
      const de = e.querySelector(".run-de")!.getBoundingClientRect();
      const nome = e.querySelector<HTMLElement>(".run-nome")!;
      const selos = e.querySelector<HTMLElement>(".run-selos")!;
      return { sobra: e.clientWidth - de.width, codex: nome.textContent!.startsWith("Codex ·"), cortado: nome.scrollHeight > nome.clientHeight + 1, selos: selos.scrollWidth > selos.clientWidth + 1, linhas: getComputedStyle(nome).webkitLineClamp, fora: e.scrollWidth > e.clientWidth + 1 };
    }),
  );
  expect(m.some((x) => x.codex)).toBe(true);
  for (const x of m) {
    expect(x.sobra, "projeto na largura do item, menos o recuo").toBeLessThanOrEqual(26);
    expect(x.linhas).toBe("2");
    expect(x.fora).toBe(false);
    expect(x.selos, "nenhum selo cortado").toBe(false);
    if (x.codex) expect(x.cortado, "nome com fonte, projeto e data inteiro").toBe(false);
  }
});
