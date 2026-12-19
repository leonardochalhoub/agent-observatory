// F6g abas-uma-linha: as abas do detalhe numa linha só, com sublinhado, fixas no topo do painel, rótulos curtos e nome acessível com o texto visível.
import type { Page } from "@playwright/test";
import { expect, node, openRun, test } from "./app";

async function abrirWorker(page: Page, app: any, w: number, h = 900) {
  await page.setViewportSize({ width: w, height: h });
  await openRun(page, app, "tree-main");
  await node(page, "agent-tree-w1").click();
  await expect(page.getByTestId("detail")).toBeVisible();
  await page.mouse.move(0, 0);
}
const aba = (page: Page, id: string) => page.getByTestId(`detail-tab-${id}`);
const IDS = ["resumo", "contexto", "io", "decisoes", "tokens"];

test("AU-1: a 380 e a 390 px as cinco abas têm o mesmo offsetTop e o rótulo curto", async ({ page, start }) => {
  const app = await start();
  for (const w of [1440, 390]) {
    await abrirWorker(page, app, w);
    await expect(page.getByTestId("detail").getByRole("tab")).toHaveText(["Resumo", "Contexto", "E/S", "Decisões", "Tokens"]);
    const tops = await page.getByRole("tablist", { name: "Abas do detalhe" }).evaluate((t) => [...t.querySelectorAll('[role="tab"]')].map((e) => (e as HTMLElement).offsetTop));
    expect(new Set(tops).size, `largura ${w}: offsetTop ${tops}`).toBe(1);
  }
});

test("AU-2: a 1440 o tablist cabe (scrollWidth ≤ clientWidth); a 320 pode rolar, mas nenhuma aba muda de linha", async ({ page, start }) => {
  const app = await start();
  await abrirWorker(page, app, 1440);
  const t = page.getByRole("tablist", { name: "Abas do detalhe" });
  const m = await t.evaluate((e) => ({ sw: e.scrollWidth, cw: e.clientWidth, nowrap: getComputedStyle(e).flexWrap }));
  expect(m.sw, `scrollWidth ${m.sw} > clientWidth ${m.cw}`).toBeLessThanOrEqual(m.cw);
  expect(m.nowrap).toBe("nowrap");
  await abrirWorker(page, app, 320);
  const tops = await t.evaluate((e) => [...e.querySelectorAll('[role="tab"]')].map((x) => (x as HTMLElement).offsetTop));
  expect(new Set(tops).size, `a 320: offsetTop ${tops}`).toBe(1);
});

test("AU-3: a aba ativa tem sublinhado de 2 px em ink e texto ink; as inativas não têm sublinhado e o texto passa de 4,5:1; 13 px e padding 8×10", async ({ page, start }) => {
  const app = await start();
  await abrirWorker(page, app, 1440);
  const r = await page.getByTestId("detail").evaluate((d) => {
    const cor = (v: string) => { const e = document.createElement("i"); e.style.color = `var(${v})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };
    const lum = (c: string) => { const [r, g, b] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => { const x = Number(v) / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
    const razao = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
    const fundo = getComputedStyle(d).backgroundColor;
    const tabs = [...d.querySelectorAll('[role="tab"]')].map((e) => {
      const s = getComputedStyle(e);
      return { sel: e.getAttribute("aria-selected") === "true", borda: parseFloat(s.borderBottomWidth), bordaCor: s.borderBottomColor, cor: s.color, fundo: s.backgroundColor, px: parseFloat(s.fontSize), pad: [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(parseFloat) };
    });
    return { ink: cor("--color-ink"), tabs, contraste: tabs.filter((t) => !t.sel).map((t) => razao(t.cor, fundo)) };
  });
  const ativa = r.tabs.filter((t) => t.sel);
  expect(ativa).toHaveLength(1);
  expect(ativa[0]!.borda).toBe(2);
  expect(ativa[0]!.bordaCor).toBe(r.ink);
  expect(ativa[0]!.cor).toBe(r.ink);
  for (const t of r.tabs) {
    expect(t.px).toBe(13);
    expect(t.pad.slice(1, 2).concat(t.pad.slice(3))).toEqual([10, 10]);
    expect([t.pad[0], t.pad[2]]).toEqual([8, 8]);
    expect(t.fundo, "sem fundo preenchido").not.toBe(r.ink);
    if (!t.sel) expect(t.borda === 0 || t.bordaCor === "rgba(0, 0, 0, 0)").toBe(true);
  }
  for (const c of r.contraste) expect(c).toBeGreaterThanOrEqual(4.5);
});

test("AU-4: roles e ligações; só a ativa tem tabindex 0; setas, Home e End movem foco e seleção", async ({ page, start }) => {
  const app = await start();
  await abrirWorker(page, app, 1440);
  const r = await page.getByTestId("detail").evaluate((d) =>
    [...d.querySelectorAll('[role="tab"]')].map((t) => {
      const p = document.getElementById(t.getAttribute("aria-controls") ?? "");
      return { sel: t.getAttribute("aria-selected"), ti: t.getAttribute("tabindex"), painel: p?.getAttribute("role"), rotulo: p?.getAttribute("aria-labelledby") === t.id };
    }));
  expect(r.map((x) => x.painel)).toEqual(Array(5).fill("tabpanel"));
  expect(r.every((x) => x.rotulo)).toBe(true);
  expect(r.map((x) => x.ti)).toEqual(["0", "-1", "-1", "-1", "-1"]);
  await aba(page, "resumo").focus();
  await page.keyboard.press("ArrowRight");
  await expect(aba(page, "contexto")).toBeFocused();
  await expect(aba(page, "contexto")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(aba(page, "tokens")).toBeFocused();
  await page.keyboard.press("Home");
  await expect(aba(page, "resumo")).toHaveAttribute("aria-selected", "true");
  await expect(aba(page, "resumo")).toHaveAttribute("tabindex", "0");
});

test("AU-5: depois de rolar o painel, o tablist continua no topo (top = 0), com o fundo do painel e borda inferior de 1 px", async ({ page, start }) => {
  const app = await start();
  await abrirWorker(page, app, 1440, 360);
  const r = await page.getByTestId("detail-corpo").evaluate(async (d) => {
    d.scrollTop = 300;
    await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
    const t = d.querySelector('[role="tablist"]')!;
    const s = getComputedStyle(t);
    return { rolou: d.scrollTop, topo: Math.round(t.getBoundingClientRect().top - d.getBoundingClientRect().top), fundo: s.backgroundColor, fundoPainel: getComputedStyle(d.closest("[data-testid=detail]")!).backgroundColor, borda: parseFloat(s.borderBottomWidth) };
  });
  expect(r.rolou, "o painel rolou").toBeGreaterThan(0);
  expect(Math.abs(r.topo), `tablist a ${r.topo} px do topo do painel`).toBeLessThanOrEqual(1);
  expect(r.fundo).toBe(r.fundoPainel);
  expect(r.borda).toBe(1);
});

test("AU-6: a aba tem altura ≥ 32 px a 1440 e ≥ 44 px a 390", async ({ page, start }) => {
  const app = await start();
  for (const [w, min] of [[1440, 32], [390, 44]] as const) {
    await abrirWorker(page, app, w);
    const hs = await page.getByTestId("detail").evaluate((d) => [...d.querySelectorAll('[role="tab"]')].map((e) => e.getBoundingClientRect().height));
    for (const h of hs) expect(h, `a ${w}`).toBeGreaterThanOrEqual(min);
  }
});

test("AU-7: o nome acessível contém o texto visível; E/S diz 'E/S, entrada e saída' e tem title; Resumo abre selecionada", async ({ page, start }) => {
  const app = await start();
  await abrirWorker(page, app, 1440);
  await expect(aba(page, "resumo")).toHaveAttribute("aria-selected", "true");
  const io = aba(page, "io");
  await expect(io).toHaveAttribute("aria-label", "E/S, entrada e saída");
  await expect(io).toHaveAttribute("title", "Entrada e saída");
  for (const id of IDS) {
    const t = aba(page, id);
    const visivel = ((await t.textContent()) ?? "").trim();
    const nome = (await t.getAttribute("aria-label")) ?? visivel;
    expect(nome.toLowerCase(), id).toContain(visivel.toLowerCase());
  }
  await expect(page.getByRole("tab", { name: "E/S, entrada e saída" })).toHaveCount(1);
});
