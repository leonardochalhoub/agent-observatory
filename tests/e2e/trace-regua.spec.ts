// Tarefa 386, trace-regua-acabamento: eixo do tempo legível, marcas sem sobrepor a 390 px, alvo de 44 px e respiro das linhas.
// Dados inventados ("Loja Aurora") pelas rotas mockadas de trace-na-ordem-cena.ts.
import type { Page } from "@playwright/test";
import { cena, passosDe58, TRACE_ID, trace } from "./trace-na-ordem-cena";
import { expect, test, type App } from "./app";

const marcas = (page: Page) => page.locator(".tno-eixo-pista > span");
const TELAS = [[1272, 649], [390, 844]] as const;

async function abrir(page: Page, app: App, durationMs: number, width = 1272, height = 649) {
  await page.setViewportSize({ width, height });
  await cena(page, { trace: { ...trace, durationMs }, passos: passosDe58() });
  await page.goto(app.url(`/traces/${TRACE_ID}`));
  await expect(page.getByTestId("passo").first()).toBeVisible();
}

test("RA-1: acima de 1 minuto o eixo vem em min e s, ou h e min, sem decimal", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app, 107_000);
  await expect(marcas(page)).toHaveText(["0 s", "27 s", "54 s", "1 min 20 s", "1 min 47 s"]);
  await page.unrouteAll();
  await abrir(page, app, 6_720_000);
  await expect(marcas(page)).toHaveText(["0 s", "28 min 00 s", "56 min 00 s", "1 h 24 min", "1 h 52 min"]);
});

test("RA-2: a 390 px as marcas visíveis do eixo não se sobrepõem", async ({ page, start }) => {
  const app = await start();
  for (const durationMs of [59_999, 107_000, 6_720_000]) {
    await abrir(page, app, durationMs, 390, 844);
    const caixas = await marcas(page).evaluateAll((es) => es.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => [r.left, r.right]));
    expect(caixas.length, `${durationMs}: começo, meio e fim`).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < caixas.length; i++) expect(caixas[i]![0]! - caixas[i - 1]![1]!, `${durationMs}: marcas ${i} e ${i + 1}`).toBeGreaterThanOrEqual(4);
    expect(caixas[0]![0]!).toBeGreaterThanOrEqual(0);
    expect(caixas.at(-1)![1]!).toBeLessThanOrEqual(390);
    await page.unrouteAll();
  }
});

test("RA-3: Entrada, Saída e Metadados têm alvo de 44 × 44 px", async ({ page, start }) => {
  const app = await start();
  for (const [width, height] of TELAS) {
    await abrir(page, app, 90_000, width, height);
    const linha = page.getByTestId("passo").nth(1);
    await linha.evaluate((e) => e.scrollIntoView({ block: "center" }));
    for (const nome of ["Entrada", "Saída", "Metadados"]) {
      const fora = await linha.getByRole("button", { name: nome, exact: true }).evaluate((botao) => {
        const r = botao.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        return [[0, -21.5], [0, 21.5], [-21.5, 0], [21.5, 0]].filter(([dx, dy]) => document.elementFromPoint(x + dx!, y + dy!) !== botao).map(String);
      });
      expect(fora, `${width}: ${nome}`).toEqual([]);
    }
    await page.unrouteAll();
  }
});

test("RA-4: a linha tem o mesmo respiro em cima e embaixo", async ({ page, start }) => {
  const app = await start();
  for (const [width, height] of TELAS) {
    await abrir(page, app, 90_000, width, height);
    const [cima, baixo] = await page.getByTestId("passo").nth(1).evaluate((li) => {
      const r = li.getBoundingClientRect();
      const conteudo = [...li.querySelectorAll('[data-testid="passo-nome"], [data-testid="passo-resumo"], [data-botao], [data-testid="passo-barra"]')].map((e) => e.getBoundingClientRect());
      return [Math.min(...conteudo.map((c) => c.top)) - r.top, r.bottom - Math.max(...conteudo.map((c) => c.bottom))];
    });
    expect(Math.min(cima!, baixo!), `${width}: ${cima} em cima, ${baixo} embaixo`).toBeGreaterThanOrEqual(3);
    expect(Math.abs(cima! - baixo!), `${width}: ${cima} em cima, ${baixo} embaixo`).toBeLessThanOrEqual(2);
    await page.unrouteAll();
  }
});
