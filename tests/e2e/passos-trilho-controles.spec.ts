// F6h passos-trilho-controles: trilho fino de duração na coluna Duração; controles numa barra de 36 px com contador; "Mostrar mais N" no lugar de "Mais N itens".
import type { Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { abrirRaiz } from "./grupos";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
function prepare(dir: string) {
  const b = { sessionId: "trilho", timestamp: at(0), cwd: "/r", uuid: "t0", isSidechain: false };
  mkdirSync(join(dir, "claude", "p"), { recursive: true });
  writeFileSync(join(dir, "claude", "p", "trilho.jsonl"), JSON.stringify({ ...b, type: "user", message: { role: "user", content: "vai" } }) + "\n");
}

const passo = (id: string, depth: number, kind: string, ms: number | null, extra: object = {}) => ({ id, depth, kind, name: `${kind} ${id}`, startMs: null, durationMs: ms, status: "ok", ...extra });
/** Raiz e três ferramentas do nível 1 (400 s, 200 s e 500 ms, que a tela mostra como "1 s"), uma com erro; mais um agente de nível 2 de 10 s, só para provar que a base é o nível. */
const TRES = [passo("r", 0, "agente", 60000), passo("a", 1, "ferramenta", 400000), passo("b", 1, "ferramenta", 200000), passo("c", 1, "ferramenta", 500, { status: "erro" }), passo("d", 1, "ferramenta", null)];
const MUITOS = [passo("r", 0, "agente", 60000), ...Array.from({ length: 70 }, (_, i) => passo(`f${i}`, 1, "ferramenta", 1000 + i))];

const linhas = (page: Page) => page.getByTestId("span");
async function abre(page: Page, app: any, spans: unknown[], w = 1440) {
  await page.setViewportSize({ width: w, height: 900 });
  const id = app.runId("trilho");
  await page.route(`**/api/runs/${id}/spans`, async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({ json: { ...data, spans } });
  });
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByRole("table", { name: "Passos da execução" })).toBeVisible();
  await abrirRaiz(page);
  await page.mouse.move(0, 0);
}
const trilho = (page: Page, id: string) => page.locator(`tr[data-span-id="${id}"] .trilho`);

test("TC-1: o trilho é fino (4 px), aria-hidden, com a largura proporcional ao maior do mesmo nível e mínimo de 2 px", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, TRES);
  await expect(trilho(page, "a")).toHaveAttribute("aria-hidden", "true");
  const m = await page.evaluate(() => {
    const t = (id: string) => document.querySelector(`tr[data-span-id="${id}"] .trilho`) as HTMLElement;
    const w = (id: string) => t(id).firstElementChild!.getBoundingClientRect().width;
    return { h: ["a", "b", "c"].map((id) => t(id).getBoundingClientRect().height), total: t("a").getBoundingClientRect().width, a: w("a"), b: w("b"), c: w("c"), r: w("r") };
  });
  expect(m.h).toEqual([4, 4, 4]);
  expect(Math.abs(m.a - m.total)).toBeLessThanOrEqual(1); // o maior do nível ocupa a coluna inteira
  expect(Math.abs(m.b - m.total / 2)).toBeLessThanOrEqual(1.5); // 200 s de 400 s
  expect(Math.abs(m.c - 2)).toBeLessThanOrEqual(0.5); // 500 ms ("1 s" na tela): mínimo de 2 px
  expect(m.r, "a raiz é sozinha no nível 0: a base é o próprio valor").toBeGreaterThan(0);
  // passo sem duração não tem trilho
  await expect(trilho(page, "d")).toHaveCount(0);
});

test("TC-2: trilho em --color-subtle com preenchimento --color-muted (nunca preto); com erro, --color-expense e o texto 'erro'", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, TRES);
  await expect(trilho(page, "a")).toHaveCount(1);
  const cor = await page.evaluate(() => {
    const token = (v: string) => {
      const p = document.createElement("span");
      p.style.color = `var(${v})`;
      document.body.appendChild(p);
      const c = getComputedStyle(p).color;
      p.remove();
      return c;
    };
    const bg = (el: Element) => getComputedStyle(el).backgroundColor;
    const t = (id: string) => document.querySelector(`tr[data-span-id="${id}"] .trilho`) as HTMLElement;
    return { subtle: token("--color-subtle"), muted: token("--color-muted"), expense: token("--color-expense"), ink: token("--color-ink"), fundo: bg(t("a")), cheio: bg(t("a").firstElementChild!), erro: bg(t("c").firstElementChild!) };
  });
  expect(cor.fundo).toBe(cor.subtle);
  expect(cor.cheio).toBe(cor.muted);
  expect(cor.cheio).not.toBe(cor.ink);
  expect(cor.erro).toBe(cor.expense);
  await expect(linhas(page).and(page.locator('[data-span-id="c"]')).locator('td[data-coluna="duracao"]')).toContainText("erro");
  await expect(linhas(page).and(page.locator('[data-span-id="a"]')).locator('td[data-coluna="duracao"]')).not.toContainText("erro");
});

test("TC-3: nenhum trilho nem traço fora da coluna Duração", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, TRES);
  const r = await page.evaluate(() => {
    const s = document.querySelector("[data-testid=span]")!.closest("section")!;
    const fora = [...s.querySelectorAll(".trilho")].filter((e) => !e.closest('td[data-coluna="duracao"]')).length;
    return { fora, total: s.querySelectorAll(".trilho").length, hr: s.querySelectorAll("hr").length, barras: s.querySelectorAll('[data-testid="span-track"], [data-testid="span-bar"]').length };
  });
  expect(r).toEqual({ fora: 0, total: 4, hr: 0, barras: 0 });
});

test("TC-4: Tipo de passo, Só erros e o contador ficam numa barra de 36 px, com rótulos visíveis", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, MUITOS);
  const barra = page.locator(".controles-passos");
  await expect(barra).toBeVisible();
  await expect(barra.getByLabel("Tipo de passo")).toBeVisible();
  await expect(barra.getByLabel("Só erros")).toBeVisible();
  await expect(barra.getByText("Tipo de passo")).toBeVisible();
  await expect(barra.getByText("Só erros")).toBeVisible();
  await expect(page.getByTestId("passos-contador")).toHaveText("mostrando 30 de 71");
  const h = await barra.evaluate((e) => e.getBoundingClientRect().height);
  expect(Math.abs(h - 36)).toBeLessThanOrEqual(1);
});

test("TC-5: 30 linhas à vista; 'Mostrar mais N' soma 30 (ou o restante) e o contador acompanha; sem 'Mais N itens'", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, MUITOS);
  await expect(linhas(page)).toHaveCount(30);
  await expect(page.getByText(/^Mais \d+ itens?$/)).toHaveCount(0);
  const mais = page.getByRole("button", { name: /^Mostrar mais/ });
  await expect(mais).toHaveText("Mostrar mais 30");
  await mais.click();
  await expect(linhas(page)).toHaveCount(60);
  await expect(page.getByTestId("passos-contador")).toHaveText("mostrando 60 de 71");
  await expect(mais).toHaveText("Mostrar mais 11");
  await mais.click();
  await expect(linhas(page)).toHaveCount(71);
  await expect(page.getByTestId("passos-contador")).toHaveText("mostrando 71 de 71");
  await expect(mais).toHaveCount(0);
});

test("TC-6: 'Só erros' mostra só os passos com erro (e os ancestrais), o contador fica coerente; sem nenhum, 'Nenhum passo com erro'", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, TRES);
  await page.getByLabel("Só erros").check();
  await expect(linhas(page)).toHaveCount(2); // a raiz (ancestral) e o passo c
  await expect(linhas(page).and(page.locator('[data-span-id="c"]'))).toHaveCount(1);
  await expect(page.getByTestId("passos-contador")).toHaveText("mostrando 2 de 2");
  await page.getByLabel("Só erros").uncheck();
  await expect(linhas(page)).toHaveCount(5);
  await page.unroute(`**/api/runs/${app.runId("trilho")}/spans`);
  const sem = TRES.map((s) => ({ ...s, status: "ok" }));
  await page.route(`**/api/runs/${app.runId("trilho")}/spans`, async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({ json: { ...data, spans: sem } });
  });
  await page.reload();
  await page.getByLabel("Só erros").check();
  await expect(page.getByText("Nenhum passo com erro")).toBeVisible();
  await expect(linhas(page)).toHaveCount(0);
});
