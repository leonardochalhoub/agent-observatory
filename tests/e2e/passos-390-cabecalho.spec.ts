// F7a passos-390-cabecalho: a 390 px o cabeçalho de colunas fica visually-hidden (continua no DOM para o leitor de tela) e cada célula
// numérica com valor leva aria-label com o nome da coluna; a 1440 nada muda.
import type { Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { abrirRaiz } from "./grupos";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
function prepare(dir: string) {
  const b = { sessionId: "pcab", timestamp: at(0), cwd: "/r", uuid: "q0", isSidechain: false };
  mkdirSync(join(dir, "claude", "p"), { recursive: true });
  writeFileSync(join(dir, "claude", "p", "pcab.jsonl"), JSON.stringify({ ...b, type: "user", message: { role: "user", content: "vai" } }) + "\n");
}

const passo = (id: string, depth: number, kind: string, extra: object = {}) => ({ id, depth, kind, name: `${kind} ${id}`, startMs: null, durationMs: 1500, status: "ok", ...extra });
const modelo = (id: string, depth: number) => passo(id, depth, "modelo", { tokens: 12345, nanoUsd: 1.5e9 });
const LISTA = [
  passo("r", 0, "agente", { run: 1, durationMs: 60000 }),
  modelo("m1", 1),
  modelo("m2", 1),
  { ...passo("sem", 1, "modelo"), tokens: null, nanoUsd: null },
  passo("f", 1, "ferramenta"),
  passo("c", 1, "contexto", { durationMs: null }),
  ...Array.from({ length: 20 }, (_, i) => passo(`f${i}`, 1, "ferramenta")),
];

async function abre(page: Page, app: any, w: number) {
  await page.setViewportSize({ width: w, height: 844 });
  const id = app.runId("pcab");
  await page.route(`**/api/runs/${id}/spans`, async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({ json: { ...data, spans: LISTA } });
  });
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByRole("table", { name: "Passos da execução" })).toBeVisible();
  await abrirRaiz(page);
  await page.mouse.move(0, 0);
}

const NOMES = { duracao: "Duração", tokens: "Tokens", equivalente: "Equivalente" } as const;

test("PC-1: a 390 o cabeçalho de colunas está visually-hidden mas segue no DOM, e a tabela não alarga a página", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, 390);
  await expect(page.locator("table.passos thead th")).toHaveText(["Tipo", "Nome ou modelo", "Duração", "Tokens", "Equivalente"]);
  const r = await page.evaluate(() => ({
    caixas: [...document.querySelectorAll("table.passos thead th")].map((e) => [e.getBoundingClientRect().width, e.getBoundingClientRect().height]),
    sw: document.documentElement.scrollWidth,
    iw: innerWidth,
  }));
  for (const [w, h] of r.caixas) expect(Math.min(w!, h!), `th ${w}x${h}`).toBeLessThanOrEqual(1);
  expect(r.sw).toBeLessThanOrEqual(r.iw);
});

test("PC-2: a 390 cada célula numérica com valor tem aria-label com o nome da coluna; célula vazia não tem", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, 390);
  const r = await page.evaluate(() =>
    ["duracao", "tokens", "equivalente"].map((col) => ({
      col,
      cheias: [...document.querySelectorAll(`tr[data-testid=span] td[data-coluna="${col}"]`)].filter((e) => (e.textContent ?? "").trim() !== "").map((e) => e.getAttribute("aria-label")),
      vazias: [...document.querySelectorAll(`tr[data-testid=span] td[data-coluna="${col}"]`)].filter((e) => (e.textContent ?? "").trim() === "").map((e) => e.getAttribute("aria-label")),
    })),
  );
  for (const { col, cheias, vazias } of r) {
    expect(cheias.length, `${col} com valor`).toBeGreaterThan(0);
    for (const l of cheias) expect(l ?? "", `aria-label de ${col}`).toContain(NOMES[col as keyof typeof NOMES]);
    for (const l of vazias) expect(l, `${col} vazia`).toBeNull();
  }
});

test("PC-3: a 390 cada passo tem no máximo 56 px e a página não rola na horizontal", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, 390);
  const h = await page.getByTestId("span").evaluateAll((l) => l.map((e) => e.getBoundingClientRect().height));
  expect(h.length).toBeGreaterThan(10);
  expect(Math.max(...h), `maior ${Math.max(...h)}`).toBeLessThanOrEqual(56);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("PC-4: a 1440 o cabeçalho segue visível, de 5 colunas, sem mudança de largura", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, 1440);
  const w = await page.locator("table.passos thead th").evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().width)));
  expect(w).toHaveLength(5);
  for (const x of w) expect(x).toBeGreaterThan(40);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
});
