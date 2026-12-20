// F6g passos-tabela: a lista de Passos vira tabela densa (Tipo, Nome ou modelo, Duração, Tokens, Equivalente) com a linha inteira clicável; sem "Detalhe", sem barras, sem lista.
import type { Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { abrirRaiz, abrirGrupos, mostrarTudo } from "./grupos";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
/** Uma execução sintética com 40 ferramentas, para passar do corte de 30. */
function prepare(dir: string) {
  const base = (s: number) => ({ sessionId: "muitos", timestamp: at(s), cwd: "/r", uuid: `m${s}`, isSidechain: false });
  const rows: unknown[] = [{ ...base(0), type: "user", message: { role: "user", content: "vai" } }];
  for (let i = 0; i < 40; i++) {
    rows.push({ ...base(2 * i + 1), type: "assistant", message: { id: `id${i}`, role: "assistant", model: "claude-x", content: [{ type: "tool_use", id: `t${i}`, name: "Bash", input: {} }], usage: { input_tokens: 1, output_tokens: 1 } } });
    rows.push({ ...base(2 * i + 2), type: "user", message: { role: "user", content: [{ type: "tool_result", tool_use_id: `t${i}`, content: "ok", is_error: i === 0 }] } });
  }
  mkdirSync(join(dir, "claude", "p"), { recursive: true });
  writeFileSync(join(dir, "claude", "p", "muitos.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
}

const linhas = (page: Page) => page.getByTestId("span");
async function abre(page: Page, app: any, w = 1440) {
  await page.setViewportSize({ width: w, height: 900 });
  await page.goto(app.url(`/?run=${app.runId("muitos")}`));
  await expect(page.getByRole("table", { name: "Passos da execução" }).first()).toBeVisible();
  await abrirRaiz(page);
  await page.mouse.move(0, 0);
}

test("PT-1: Passos é uma tabela com cabeçalho de colunas, sem lista, sem botão Detalhe e sem barras", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app);
  const t = page.getByRole("table", { name: "Passos da execução" }).first();
  await expect(t.locator("thead th")).toHaveText(["Tipo", "Nome ou modelo", "Duração", "Tokens", "Equivalente"]);
  expect(await t.locator("thead th").evaluateAll((l) => l.map((e) => e.getAttribute("scope")))).toEqual(Array(5).fill("col"));
  await mostrarTudo(page);
  await expect(linhas(page)).toHaveCount(81);
  expect(await linhas(page).first().evaluate((e) => e.tagName)).toBe("TR");
  const r = await page.evaluate(() => {
    const s = document.querySelector("[data-testid=span]")!.closest("section")!;
    return { li: s.querySelectorAll("li").length, detalhe: [...s.querySelectorAll("button")].filter((b) => b.textContent?.trim() === "Detalhe").length, barras: s.querySelectorAll('[data-testid="span-track"], [data-testid="span-bar"]').length };
  });
  expect(r).toEqual({ li: 0, detalhe: 0, barras: 0 });
});

test("PT-2: todo passo da API está na tabela, com tipo, duração, tokens e equivalente iguais aos de antes", async ({ page, start }) => {
  const app = await start({ prepare });
  const id = app.runId("muitos");
  const { spans } = await app.json(`/api/runs/${id}/spans`);
  await abre(page, app);
  await mostrarTudo(page);
  const ids = await linhas(page).evaluateAll((l) => l.map((e) => e.getAttribute("data-span-id")));
  expect(ids).toEqual(spans.map((s: any) => s.id));
  const modelo = linhas(page).filter({ hasText: /^modelo/ }).first();
  await expect(modelo.locator('td[data-coluna="tipo"]')).toHaveText("modelo");
  await expect(modelo.locator('td[data-coluna="tokens"]')).toContainText("2");
  await expect(modelo.locator('td[data-coluna="nome"]')).toContainText("(inferida)");
  const bash = linhas(page).filter({ hasText: "Bash" }).first();
  await expect(bash.locator('td[data-coluna="duracao"]')).toContainText("1 s");
  await expect(bash.locator('td[data-coluna="nome"]')).toContainText("erro");
  await expect(linhas(page).filter({ hasText: "Bash" }).nth(1).locator('td[data-coluna="nome"]')).toContainText("ok");
  // F7a: o "status não registrado" sai da linha e fica no detalhe
  const primeira = linhas(page).first();
  await expect(primeira.locator('td[data-coluna="nome"]')).not.toContainText("status não registrado");
  await primeira.locator('td[data-coluna="tipo"]').click();
  await expect(page.getByTestId("span-detalhe")).toContainText("status não registrado");
});

test("PT-3: Enter e Espaço na linha abrem o mesmo detalhe de antes; só um aberto por vez, com aria-current e aria-expanded", async ({ page, start }) => {
  const app = await start({ prepare });
  const id = app.runId("muitos");
  const { spans } = await app.json(`/api/runs/${id}/spans`);
  await abre(page, app);
  const tool = page.locator(`[data-span-id="${spans.find((s: any) => s.kind === "ferramenta").id}"]`);
  await expect(tool).toHaveAttribute("tabindex", "0");
  await tool.focus();
  await page.keyboard.press("Enter");
  await expect(tool).toHaveAttribute("aria-current", "true");
  await expect(tool).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("span-input")).toHaveText("{}");
  await expect(page.getByTestId("span-output")).toHaveText("ok");
  const ag = page.locator(`[data-span-id="${spans.find((s: any) => s.kind === "agente").id}"]`);
  await ag.focus();
  await page.keyboard.press("Space");
  await expect(ag).toHaveAttribute("aria-current", "true");
  await expect(tool).not.toHaveAttribute("aria-current", "true");
  await expect(page.getByTestId("span-input")).toHaveText("vai");
  await expect(page.getByTestId("span-output")).toHaveText("não registrada");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("span-input")).toHaveCount(0);
  await expect(ag).toHaveAttribute("aria-expanded", "false");
  await tool.click();
  await expect(page.getByTestId("span-input")).toHaveText("{}");
});

test("PT-4: linha de 32 a 44 px a 1440, sem estouro, números à direita; selecionada com borda de 3 px em ink; foco com anel de 2 px; nada em fundo ink fora da selecionada", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app);
  const r = await page.evaluate(() => {
    const cor = (v: string) => { const e = document.createElement("i"); e.style.color = `var(${v})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };
    const rs = [...document.querySelectorAll("[data-testid=span]")].filter((e) => (e as HTMLElement).checkVisibility());
    const alturas = rs.map((e) => e.getBoundingClientRect().height);
    const num = rs[1]!.querySelectorAll('td[data-coluna="duracao"], td[data-coluna="tokens"], td[data-coluna="equivalente"]');
    return { ink: cor("--color-ink"), min: Math.min(...alturas), max: Math.max(...alturas), sw: document.documentElement.scrollWidth, iw: innerWidth, n: rs.length, num: [...num].map((e) => [getComputedStyle(e).textAlign, getComputedStyle(e).fontVariantNumeric.includes("tabular-nums")]) };
  });
  expect(r.n).toBe(30);
  expect(r.min, `menor linha ${r.min}`).toBeGreaterThanOrEqual(32);
  expect(r.max, `maior linha ${r.max}`).toBeLessThanOrEqual(44);
  expect(r.sw).toBeLessThanOrEqual(r.iw);
  for (const [al, tab] of r.num) { expect(al).toBe("right"); expect(tab).toBe(true); }
  const tool = linhas(page).filter({ hasText: "Bash" }).first();
  await tool.focus();
  const anel = await tool.evaluate((e) => parseFloat(getComputedStyle(e).outlineWidth));
  expect(anel).toBeGreaterThanOrEqual(2);
  await page.keyboard.press("Enter");
  const sel = await tool.evaluate((e) => { const td = e.querySelector("td")!; const s = getComputedStyle(td); return [parseFloat(s.borderLeftWidth), s.borderLeftColor]; });
  expect(sel[0]).toBe(3);
  expect(sel[1]).toBe(r.ink);
  const pretos = await page.evaluate((ink) => [...document.querySelectorAll("[data-testid=span], [data-testid=span] td")].filter((e) => getComputedStyle(e).backgroundColor === ink).length, r.ink);
  expect(pretos).toBe(0);
});

test("PT-5: a 390 cada linha tem 44 px ou mais e a página não estoura; o recuo é de 16 px por nível, até 2 níveis", async ({ page, start }) => {
  const app = await start({ prepare });
  const id = app.runId("muitos");
  const passo = (n: number, depth: number, kind: string) => ({ id: `${kind[0]}${n}`, depth, kind, name: `${kind} ${n}`, startMs: null, durationMs: 1000, status: "ok", tokens: 5, nanoUsd: 1e9 });
  await page.route(`**/api/runs/${id}/spans`, async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({ json: { ...data, spans: [passo(1, 0, "agente"), passo(2, 1, "agente"), passo(3, 2, "agente"), passo(4, 3, "agente")] } });
  });
  await abre(page, app, 390);
  await abrirGrupos(page);
  const r = await page.evaluate(() => {
    const rs = [...document.querySelectorAll("[data-testid=span]")];
    const pl = (e: Element) => parseFloat(getComputedStyle(e.querySelector('td[data-coluna="nome"]')!).paddingLeft);
    return { min: Math.min(...rs.map((e) => e.getBoundingClientRect().height)), sw: document.documentElement.scrollWidth, p: rs.map(pl) };
  });
  expect(r.min, `menor linha ${r.min}`).toBeGreaterThanOrEqual(44);
  expect(r.sw).toBeLessThanOrEqual(390);
  expect(r.p[1]! - r.p[0]!).toBe(16);
  expect(r.p[2]! - r.p[1]!).toBe(16);
  expect(r.p[3]).toBe(r.p[2]);
});

test("PT-6: o filtro Só erros e Tipo de passo continuam, com a tabela e os ancestrais; 'Mostrar mais' mostra o resto", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app);
  await expect(linhas(page).filter({ visible: true })).toHaveCount(30);
  await mostrarTudo(page);
  await expect(linhas(page).filter({ visible: true })).toHaveCount(81);
  await page.getByLabel("Só erros").check();
  await expect(linhas(page)).toHaveCount(2);
  await page.getByLabel("Tipo de passo").selectOption("modelo");
  await expect(linhas(page)).toHaveCount(0);
  await expect(page.getByText("Nenhum passo com este filtro.")).toBeVisible();
});
