// F7a passos-linha-grupo-trilho: na linha de grupo o botão "N passos" fica à direita da célula do nome, o nome ocupa 1 linha (reticências e title
// completo) e o "status não registrado" sai da linha e vai para o detalhe; o trilho de duração tem 4 px em todas as linhas, --color-muted
// (ink só na linha selecionada) e não aparece com duração 0 s.
import type { Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { abrirRaiz } from "./grupos";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
function prepare(dir: string) {
  const b = { sessionId: "pgl", timestamp: at(0), cwd: "/r", uuid: "q0", isSidechain: false };
  mkdirSync(join(dir, "claude", "p"), { recursive: true });
  writeFileSync(join(dir, "claude", "p", "pgl.jsonl"), JSON.stringify({ ...b, type: "user", message: { role: "user", content: "vai" } }) + "\n");
}

const NOME40 = "agente-de-quarenta-caracteres-exatos-ab1"; // 40 caracteres
const NOME_LONGO = "agente-" + "com-um-nome-muito-comprido-".repeat(8) + "fim";
const passo = (id: string, depth: number, kind: string, extra: object = {}) => ({ id, depth, kind, name: `${kind} ${id}`, startMs: null, durationMs: 1500, status: "ok", ...extra });
const modelo = (id: string, depth: number, extra: object = {}) => passo(id, depth, "modelo", { tokens: 100, nanoUsd: 1e9, ...extra });
const LISTA = [
  passo("r", 0, "agente", { run: 1, durationMs: 60000 }),
  passo("g40", 1, "agente", { run: 2, name: NOME40, durationMs: 30000 }),
  modelo("g40a", 2),
  modelo("g40b", 2),
  passo("glongo", 1, "agente", { run: 3, name: NOME_LONGO, durationMs: 20000 }),
  modelo("glongoa", 2),
  passo("gsem", 1, "agente", { run: 4, status: null, durationMs: 10000 }),
  modelo("gsema", 2),
  modelo("m", 1, { durationMs: 5000 }),
  passo("zero", 1, "ferramenta", { durationMs: 0 }),
];

async function abre(page: Page, app: any, w = 1440) {
  await page.setViewportSize({ width: w, height: 900 });
  const id = app.runId("pgl");
  await page.route(`**/api/runs/${id}/spans`, async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({ json: { ...data, spans: LISTA } });
  });
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByRole("table", { name: "Passos da execução" })).toBeVisible();
  await abrirRaiz(page);
  await page.mouse.move(0, 0);
}
const linha = (page: Page, id: string) => page.locator(`tr[data-span-id="${id}"]`);
const nomeTxt = (page: Page, id: string) => linha(page, id).locator('td[data-coluna="nome"] .nome-txt');

test("LG-1: a 1440 o nome de até 40 caracteres aparece sem corte, em 1 linha, e o botão do grupo não o sobrepõe", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app);
  await expect(nomeTxt(page, "g40")).toBeVisible();
  const r = await page.evaluate(() => {
    const n = document.querySelector('tr[data-span-id="g40"] td[data-coluna="nome"] .nome-txt') as HTMLElement;
    const b = document.querySelector('tr[data-span-id="g40"] .grupo-btn') as HTMLElement;
    const nr = n.getBoundingClientRect();
    const br = b.getBoundingClientRect();
    return { texto: n.textContent, corte: n.scrollWidth - n.clientWidth, alto: nr.height, nDir: nr.right, bEsq: br.left, nBase: nr.bottom, bTopo: br.top, bBase: br.bottom, nTopo: nr.top };
  });
  expect(r.texto).toContain(NOME40);
  expect(r.corte, "nome cortado").toBeLessThanOrEqual(0);
  expect(r.alto).toBeLessThanOrEqual(24);
  expect(r.nDir, "o nome termina antes do botão").toBeLessThanOrEqual(r.bEsq);
});

test("LG-2: nome maior que a célula termina em reticências, em 1 linha, e o title é o nome completo", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app);
  const t = nomeTxt(page, "glongo");
  await expect(t).toHaveAttribute("title", NOME_LONGO);
  const r = await t.evaluate((e) => ({ cortado: e.scrollWidth > e.clientWidth, ell: getComputedStyle(e).textOverflow, nowrap: getComputedStyle(e).whiteSpace, alto: e.getBoundingClientRect().height }));
  expect(r.cortado).toBe(true);
  expect(r.ell).toBe("ellipsis");
  expect(r.nowrap).toBe("nowrap");
  expect(r.alto).toBeLessThanOrEqual(24);
  const bt = await linha(page, "glongo").locator(".grupo-btn").boundingBox();
  const nt = await t.boundingBox();
  expect(nt!.x + nt!.width, "o botão não encosta no nome").toBeLessThanOrEqual(bt!.x);
});

test("LG-3: o 'status não registrado' sai da linha e fica no detalhe, que abre pela linha", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app);
  await expect(linha(page, "gsem").locator('td[data-coluna="nome"]')).not.toContainText("status não registrado");
  await expect(linha(page, "g40").locator('td[data-coluna="nome"]')).toContainText("ok");
  await linha(page, "gsem").locator('td[data-coluna="tipo"]').click();
  await expect(page.getByTestId("span-detalhe")).toContainText("status não registrado");
});

test("LG-4: o trilho tem 4 px de altura em todas as linhas, de agente, grupo, modelo e ferramenta", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app);
  const alturas = await page.locator("tr[data-span-id] .trilho").evaluateAll((l) => l.map((e) => e.getBoundingClientRect().height));
  expect(alturas.length).toBeGreaterThanOrEqual(5);
  expect(new Set(alturas)).toEqual(new Set([4]));
});

test("LG-5: o trilho é --color-muted em todas as linhas e ink só na selecionada", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app);
  const cor = () =>
    page.evaluate(() => {
      const token = (n: string) => {
        const p = document.createElement("i");
        p.style.backgroundColor = `var(${n})`;
        document.body.append(p);
        const c = getComputedStyle(p).backgroundColor;
        p.remove();
        return c;
      };
      const bg = (id: string) => getComputedStyle(document.querySelector(`tr[data-span-id="${id}"] .trilho i`) as HTMLElement).backgroundColor;
      return { muted: token("--color-muted"), ink: token("--color-ink"), r: bg("r"), g40: bg("g40"), m: bg("m") };
    });
  const antes = await cor();
  expect([antes.r, antes.g40, antes.m]).toEqual([antes.muted, antes.muted, antes.muted]);
  await linha(page, "m").locator('td[data-coluna="tipo"]').click();
  const depois = await cor();
  expect(depois.m).toBe(depois.ink);
  expect([depois.r, depois.g40]).toEqual([depois.muted, depois.muted]);
});

test("LG-6: passo com duração 0 s não tem trilho; os de duração maior que 0 têm", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app);
  await expect(linha(page, "zero").locator('td[data-coluna="duracao"]')).toContainText("0 s");
  await expect(linha(page, "zero").locator(".trilho")).toHaveCount(0);
  await expect(linha(page, "m").locator(".trilho")).toHaveCount(1);
});

test("LG-7: a 390 a linha de grupo cabe na largura, com o nome truncado, sem rolagem horizontal", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, 390);
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, h: document.querySelector('tr[data-span-id="glongo"]')!.getBoundingClientRect().height }));
  expect(r.sw).toBeLessThanOrEqual(r.iw);
  expect(r.h).toBeLessThanOrEqual(56);
});
