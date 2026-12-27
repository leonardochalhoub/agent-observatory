// F6a numeros-sem-sublinhado: o número com fonte é um botão sem sublinhado em repouso; o sublinhado aparece em hover e foco (anel de 2 px), o cursor é pointer e o title é "Fonte".
// Medido nas 7 telas, a 1440 e a 390, nos dois temas. Dados fictícios (fixtures).
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { abreTela, cada } from "./telas";

const NUM = "button.num[data-metric]";
const dados = (page: Page) =>
  page.evaluate((sel) => {
    const vis = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
    return [...document.querySelectorAll<HTMLElement>(sel)].filter(vis).map((e) => ({ quem: `${e.getAttribute("data-metric") ?? ""} "${e.innerText.trim().slice(0, 16)}"`, deco: getComputedStyle(e).textDecorationLine, cursor: getComputedStyle(e).cursor, title: e.title }));
  }, NUM);

test("NS-1: em repouso nenhum número com fonte tem sublinhado, nas 7 telas, dois tamanhos e dois temas", async ({ browser, start }) => {
  const app = await start();
  let vistos = 0;
  await cada(browser, app, async (page, r) => {
    const nums = await dados(page);
    vistos += nums.length;
    expect(nums.filter((n) => n.deco !== "none").map((n) => `${n.quem} ${n.deco}`), `${r}: número com sublinhado em repouso`).toEqual([]);
  });
  expect(vistos, "o teste avaliou números").toBeGreaterThan(100);
});

test("NS-2: o número é um botão com cursor pointer e a palavra Fonte no title", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r) => {
    const nums = await dados(page);
    expect(nums.filter((n) => n.cursor !== "pointer").map((n) => n.quem), `${r}: cursor`).toEqual([]);
    expect(nums.filter((n) => n.title !== "Fonte").map((n) => `${n.quem} title="${n.title}"`), `${r}: title`).toEqual([]);
  });
});

for (const tela of ["Execuções", "FinOps"] as const) {
  test(`NS-3: em ${tela}, o sublinhado aparece no hover e no foco do teclado, com anel de 2 px, e o clique abre a fonte`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: 1440, height: 900 });
    await abreTela(page, app, tela);
    const num = page.locator(NUM).first();
    await expect(num).toBeVisible();
    await expect(num).toHaveCSS("text-decoration-line", "none");
    await num.hover();
    await expect(num, "hover").toHaveCSS("text-decoration-line", "underline");
    await page.mouse.move(0, 0);
    await expect(num).toHaveCSS("text-decoration-line", "none");
    await page.keyboard.press("Tab");
    await num.focus();
    await expect(num, "foco").toHaveCSS("text-decoration-line", "underline");
    await expect(num, "anel").toHaveCSS("outline-width", "2px");
    await expect(num, "anel").toHaveCSS("outline-style", "solid");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("provenance"), "o clique abre a fonte").toBeVisible();
  });
}
