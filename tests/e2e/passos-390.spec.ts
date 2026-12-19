// F6h passos-390: a 390 px cada passo tem 2 linhas (Nome truncado; Duração, Tokens e Equivalente em 3 colunas iguais), sem rolagem horizontal; a 1440 nada muda.
import type { Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { abrirRaiz, abrirGrupos } from "./grupos";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
function prepare(dir: string) {
  const b = { sessionId: "p390", timestamp: at(0), cwd: "/r", uuid: "q0", isSidechain: false };
  mkdirSync(join(dir, "claude", "p"), { recursive: true });
  writeFileSync(join(dir, "claude", "p", "p390.jsonl"), JSON.stringify({ ...b, type: "user", message: { role: "user", content: "vai" } }) + "\n");
}

const LONGO = "ferramenta-com-um-nome-muito-comprido-que-nao-cabe-na-primeira-linha-do-passo-a-390";
const passo = (id: string, depth: number, kind: string, extra: object = {}) => ({ id, depth, kind, name: `${kind} ${id}`, startMs: null, durationMs: 1500, status: "ok", ...extra });
const modelo = (id: string, depth: number) => passo(id, depth, "modelo", { tokens: 12345, nanoUsd: 1.5e9 });
const LISTA = [
  passo("r", 0, "agente", { run: 1, durationMs: 60000 }),
  passo("longo", 1, "ferramenta", { name: LONGO }),
  modelo("m1", 1),
  modelo("m2", 1),
  ...Array.from({ length: 40 }, (_, i) => passo(`f${i}`, 1, "ferramenta")),
];
// raiz, 4 grupos recolhidos e 5 passos diretos: o resumo que cabe em 700 px
const GRUPOS = [
  passo("r", 0, "agente", { run: 1, durationMs: 60000 }),
  ...[1, 2, 3, 4].flatMap((n) => [passo(`g${n}`, 1, "agente", { run: n + 1 }), ...Array.from({ length: 20 }, (_, i) => modelo(`g${n}m${i}`, 2))]),
  ...Array.from({ length: 5 }, (_, i) => modelo(`d${i}`, 1)),
];

async function abre(page: Page, app: any, w: number, spans: unknown[]) {
  await page.setViewportSize({ width: w, height: 844 });
  const id = app.runId("p390");
  await page.route(`**/api/runs/${id}/spans`, async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({ json: { ...data, spans } });
  });
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByRole("table", { name: "Passos da execução" })).toBeVisible();
  await abrirRaiz(page);
  await page.mouse.move(0, 0);
}
const linha = (page: Page, id: string) => page.locator(`tr[data-span-id="${id}"]`);

test("P3-1: a 390 não há rolagem horizontal, nem na página nem no contêiner da tabela, e a tabela não tem largura mínima", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, 390, LISTA);
  const r = await page.evaluate(() => {
    const c = document.querySelector(".passos-rolagem") as HTMLElement;
    const t = document.querySelector("table.passos") as HTMLElement;
    return { cs: c.scrollWidth, cc: c.clientWidth, pagina: document.documentElement.scrollWidth, minw: getComputedStyle(t).minWidth };
  });
  expect(r.cs).toBeLessThanOrEqual(r.cc);
  expect(r.pagina).toBeLessThanOrEqual(390);
  expect(r.minw).not.toBe("640px");
});

test("P3-2: a 390 cada passo tem de 44 a 56 px; as 30 linhas iniciais e os controles cabem em 1.900 px", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, 390, LISTA);
  const h = await page.getByTestId("span").evaluateAll((l) => l.map((e) => e.getBoundingClientRect().height));
  expect(h).toHaveLength(30);
  expect(Math.min(...h), `menor ${Math.min(...h)}`).toBeGreaterThanOrEqual(44);
  expect(Math.max(...h), `maior ${Math.max(...h)}`).toBeLessThanOrEqual(56);
  const alto = await page.evaluate(() => {
    const s = document.querySelector("[data-testid=span]")!.closest("section")!;
    return s.getBoundingClientRect().height;
  });
  expect(alto).toBeLessThanOrEqual(1900);
});

test("P3-3: linha 1 é o Nome em 1 linha, truncado, com o completo no title; linha 2 tem Duração, Tokens e Equivalente em 3 colunas iguais", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, 390, LISTA);
  const longo = linha(page, "longo");
  await expect(longo.locator('td[data-coluna="nome"]')).toHaveAttribute("title", LONGO);
  const g = await page.evaluate(() => {
    const box = (id: string, col: string) => document.querySelector(`tr[data-span-id="${id}"] td[data-coluna="${col}"]`)!.getBoundingClientRect();
    const nome = document.querySelector(`tr[data-span-id="longo"] td[data-coluna="nome"]`) as HTMLElement;
    const cs = getComputedStyle(nome);
    const n = box("m1", "nome");
    const d = box("m1", "duracao");
    const t = box("m1", "tokens");
    const e = box("m1", "equivalente");
    return { nomeH: box("longo", "nome").height, truncado: nome.scrollWidth > nome.clientWidth, ellipsis: cs.textOverflow, nowrap: cs.whiteSpace, nTop: n.top, nBottom: n.bottom, dTop: d.top, tTop: t.top, eTop: e.top, w: [d.width, t.width, e.width] };
  });
  expect(g.nomeH).toBeLessThanOrEqual(24);
  expect(g.truncado).toBe(true);
  expect(g.ellipsis).toBe("ellipsis");
  expect(g.nowrap).toBe("nowrap");
  expect(g.dTop).toBeGreaterThanOrEqual(g.nBottom - 1); // a linha 2 começa depois da linha 1
  expect(Math.abs(g.tTop - g.dTop)).toBeLessThanOrEqual(1);
  expect(Math.abs(g.eTop - g.dTop)).toBeLessThanOrEqual(1);
  expect(Math.abs(g.w[0]! - g.w[1]!)).toBeLessThanOrEqual(1);
  expect(Math.abs(g.w[1]! - g.w[2]!)).toBeLessThanOrEqual(1);
});

test("P3-4: a 390, com os grupos recolhidos, os Passos cabem em 700 px; Enter e Espaço na linha abrem o detalhe sem rolagem horizontal", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, 390, GRUPOS);
  await expect(page.getByTestId("span")).toHaveCount(10);
  const alto = await page.locator("table.passos").evaluate((e) => e.getBoundingClientRect().height);
  expect(alto, `tabela ${alto}`).toBeLessThanOrEqual(700);
  const l = linha(page, "d0");
  await l.focus();
  await page.keyboard.press("Enter");
  await expect(l).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("Space");
  await expect(l).not.toHaveAttribute("aria-current", "true");
  const sw = await page.evaluate(() => ({ p: document.documentElement.scrollWidth, c: (document.querySelector(".passos-rolagem") as HTMLElement).scrollWidth <= (document.querySelector(".passos-rolagem") as HTMLElement).clientWidth }));
  expect(sw.p).toBeLessThanOrEqual(390);
  expect(sw.c).toBe(true);
});

test("P3-5: a 1440 nada muda: tabela de 5 colunas, cabeçalho visível, largura mínima de 640 px e linhas de 32 a 44 px", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, 1440, LISTA);
  const r = await page.evaluate(() => {
    const t = document.querySelector("table.passos") as HTMLElement;
    const th = [...t.querySelectorAll("thead th")].map((e) => getComputedStyle(e).position);
    return { minw: getComputedStyle(t).minWidth, disp: getComputedStyle(t.querySelector("tbody td")!).display, th, h: [...document.querySelectorAll("[data-testid=span]")].map((e) => e.getBoundingClientRect().height) };
  });
  expect(r.minw).toBe("640px");
  expect(r.disp).toBe("table-cell");
  expect(r.th).toEqual(Array(5).fill("static"));
  expect(Math.min(...r.h)).toBeGreaterThanOrEqual(32);
  expect(Math.max(...r.h)).toBeLessThanOrEqual(44);
  await abrirGrupos(page);
});

test("P3-6: a 390, passo sem tokens nem preço ('equivalente não registrado') não alarga a tabela nem a página", async ({ page, start }) => {
  const app = await start({ prepare });
  const sem = [passo("r", 0, "agente", { run: 1, status: null }), { ...passo("m", 1, "modelo"), tokens: null, nanoUsd: null }, passo("a", 1, "agente", { run: 2, status: null }), { ...passo("f", 1, "ferramenta"), status: null }];
  await abre(page, app, 390, sem);
  const r = await page.evaluate(() => {
    const c = document.querySelector(".passos-rolagem") as HTMLElement;
    const t = document.querySelector("table.passos") as HTMLElement;
    return { cs: c.scrollWidth, cc: c.clientWidth, tw: t.getBoundingClientRect().width, pagina: document.documentElement.scrollWidth };
  });
  expect(r.cs).toBeLessThanOrEqual(r.cc);
  expect(r.tw).toBeLessThanOrEqual(r.cc);
  expect(r.pagina).toBeLessThanOrEqual(390);
});
