// F15b folha extra (traces-layout): a aba Traces não corta nada a 1440, 1867 e 390, nos 2 temas, e a linha leva ao trace dela. Dados sintéticos pela rota mockada.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const PAPEIS = ["supervisor", "worker", "sub-worker", "juiz", "agente"];
const linha = (i: number) => ({
  id: 9700 + i, name: `Agente sintético com um nome bem comprido para testar o corte ${i}`, papel: PAPEIS[i % 5], especialista: `agentspec:python:especialista-comprido-${i}`,
  project: "repositorio-com-nome-comprido", tarefa: `Tarefa sintética com um título comprido para a linha ${i}`, semProva: null, model: "claude-sonnet-5-5", effort: "low",
  temperature: "1,0 · padrão fixo da API", startedAt: "2026-12-13T12:00:00.000Z", endedAt: null, durationMs: 90_000 + i, tokens: 1_234_567_890 + i, nanoUsd: 2_500_000_000_000, spans: 1234 + i, tools: 456, errors: i % 3, status: "done",
});
const TOTAL = 35;
async function cena(page: Page) {
  await page.route("**/api/traces*", (route) => {
    const q = new URL(route.request().url()).searchParams;
    const offset = Number(q.get("offset") ?? 0);
    const rows = Array.from({ length: TOTAL }, (_, i) => linha(i)).slice(offset, offset + Number(q.get("limit") ?? 30));
    return route.fulfill({ json: { total: TOTAL, count: TOTAL, rows, opcoes: { tarefas: [], projetos: [], modelos: [] }, stats: { traces: TOTAL, spans: 1, tokens: 1, nanoUsd: 1, durationMs: 1, tools: 1, errors: 3 } } });
  });
  await page.route("**/api/traces/*", (route) => {
    const id = Number(new URL(route.request().url()).pathname.split("/").pop());
    return route.fulfill({ json: { trace: { ...linha(id - 9700), tokensBy: { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0 }, turnos: 1, chamadas: 1, contextoMax: null }, pai: null, filhos: [] } });
  });
  await page.route("**/api/runs/*/spans", (route) => route.fulfill({ json: { spans: [], total: null, runs: [], handoff: null } }));
}

/** Elementos de texto e de ação (fora de um contêiner com rolagem própria) que escapam da área visível. */
const fora = (page: Page) =>
  page.evaluate(() => {
    const W = window.innerWidth;
    const rolagem = (e: Element) => e.closest("[data-testid='traces-rolagem']");
    const bad: string[] = [];
    for (const e of document.querySelectorAll("main h1, main label, main th, main td, main button, main a, header.top a")) {
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const visivel = r.left >= -0.5 && r.right <= W + 0.5;
      if (visivel) continue;
      if (rolagem(e)) continue; // dentro do contêiner com rolagem própria
      bad.push(`${e.tagName.toLowerCase()}:${(e.textContent ?? "").trim().slice(0, 24)}@${Math.round(r.left)}-${Math.round(r.right)}`);
    }
    return bad;
  });

for (const largura of [1440, 1867, 390]) {
  for (const tema of ["light", "dark"] as const) {
    test(`TL-1: a ${largura} px (${tema}) nada fica fora da área visível e a tabela cabe sem esconder coluna`, async ({ page, start }) => {
      const app = await start();
      await cena(page);
      await page.setViewportSize({ width: largura, height: 900 });
      await page.emulateMedia({ colorScheme: tema });
      await page.goto(app.url("/traces"));
      await expect(page.getByTestId(largura > 600 ? "trace-linha" : "trace-cartao").first()).toBeVisible();
      expect(await fora(page)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      if (largura > 600) {
        // a tabela cabe: o contêiner de rolagem não precisa rolar e o último cabeçalho está dentro da tela
        const sobra = await page.getByTestId("traces-rolagem").evaluate((e) => e.scrollWidth - e.clientWidth);
        expect(sobra).toBeLessThanOrEqual(1);
        const estado = page.getByRole("columnheader", { name: "Estado" });
        expect((await estado.boundingBox())!.x + (await estado.boundingBox())!.width).toBeLessThanOrEqual(largura);
      }
      const r = await new AxeBuilder({ page }).analyze();
      expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
    });
  }
}

test("TL-2: a 984 px a tabela rola no próprio contêiner, com o cabeçalho e a coluna Agente fixos, e a página não rola", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.setViewportSize({ width: 984, height: 900 });
  await page.goto(app.url("/traces"));
  const rolagem = page.getByTestId("traces-rolagem");
  await expect(rolagem).toBeVisible();
  expect(await fora(page)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(await rolagem.evaluate((e) => getComputedStyle(e).overflowX)).toBe("auto");
  expect(await page.getByRole("columnheader", { name: "Agente" }).evaluate((e) => getComputedStyle(e).position)).toBe("sticky");
  expect(await page.getByTestId("trace-linha").first().locator("td").first().evaluate((e) => getComputedStyle(e).position)).toBe("sticky");
});

test("TL-3: clicar em qualquer célula da linha, ou Enter no nome dela, leva a /traces/<id> daquele trace (também depois de ordenar)", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(app.url("/traces"));
  await page.getByTestId("trace-linha").nth(2).locator("td").nth(4).click();
  await expect(page).toHaveURL(/\/traces\/9702$/);
  await page.goBack();
  await page.getByRole("button", { name: /Tokens/ }).click();
  await expect(page.getByTestId("trace-linha").first()).toBeVisible();
  const alvo = page.getByTestId("trace-linha").nth(3);
  const nome = await alvo.getByRole("link").first().getAttribute("href");
  await alvo.locator("td").nth(7).click();
  await expect(page).toHaveURL(new RegExp(`${nome}$`));
  await page.goBack();
  await page.getByTestId("trace-linha").nth(1).getByRole("link").first().focus();
  const href = await page.getByTestId("trace-linha").nth(1).getByRole("link").first().getAttribute("href");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`${href}$`));
});
