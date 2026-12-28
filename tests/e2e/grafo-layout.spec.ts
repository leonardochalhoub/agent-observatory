// F4 grafo-layout: 232 px, altura medida, sem sobreposição nem corte; ordem vertical, rótulos e altura da caixa.
import type { Page } from "@playwright/test";
import { expect, node, test, type App } from "./app";

const LONGO = "Avaliação-sem-espaço-nenhum-".repeat(4);
const grande = (page: Page) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const extra = (id: number, ext: string, over: object) => ({ ...boss, id, externalId: ext, hasChildren: false, judgment: null, papel: `p${id}`, ...over });
    const judges = Array.from({ length: 8 }, (_, i) =>
      extra(9000 + i, `j${i}`, { name: `${LONGO}${i}`, role: "judge", model: "gpt-teste", judgment: { verdict: `REFUTED ${LONGO}`, passes: 1, judgeType: i ? "codigo" : null, judgeTemperature: null } }));
    const workers = Array.from({ length: 6 }, (_, i) => extra(5000 + i, `w${i}`, { name: `tarefa longa ${LONGO}${i}`, role: null, hasChildren: i < 2 }));
    const subs = [0, 1].map((i) => extra(6000 + i, `s${i}`, { name: `sub ${LONGO}${i}`, role: null }));
    await route.fulfill({
      json: {
        ...tree,
        nodes: [{ ...boss, hasChildren: true }, ...judges, ...workers, ...subs],
        edges: [
          ...judges.map((j) => ({ from: j.id, to: tree.root, kind: "participated" })),
          ...workers.map((w) => ({ from: tree.root, to: w.id, kind: "spawn" })),
          ...subs.map((s, i) => ({ from: 5000 + i, to: s.id, kind: "spawn" })),
        ],
      },
    });
  });

async function abrir(page: Page, app: App, w = 1440, h = 900, expandir = true) {
  await page.setViewportSize({ width: w, height: h });
  await grande(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  // recolhido (abertura): 8 juízes e 6 workers viram 2 grupos ao lado do supervisor e dos 2 sub-workers
  if (!expandir) return expect(node(page, "tree-main")).toBeAttached();
  // papel próprio em cada nó: nenhum grupo se forma, e os 17 nós ficam no grafo
  const ir = page.getByRole("button", { name: "Ir ao SUPERVISOR", exact: true });
  if (await ir.isVisible()) await ir.click();
  await expect(page.getByTestId("node")).toHaveCount(17);
}
/** medidas do cartão em px do layout (offset*, sem o zoom) e a caixa na tela */
const medidas = (page: Page) =>
  page.locator(".react-flow__node").evaluateAll((ns) => ns.map((n) => {
    const e = n as HTMLElement;
    const r = e.getBoundingClientRect();
    return { id: e.querySelector('[data-testid="node"]')!.getAttribute("data-external-id")!, w: e.offsetWidth, x: r.x, y: r.y, r: r.right, b: r.bottom };
  }));

for (const w of [1440, 390])
  test(`L-1 a ${w} px: todo nó tem 232 px e nenhum par se cruza`, async ({ page, start }) => {
    const app = await start();
    await abrir(page, app, w);
    await expect.poll(async () => {
      const m = await medidas(page);
      const ruins = m.filter((n) => n.w !== 232).map((n) => `${n.id} ${n.w}px`);
      for (const [i, a] of m.entries())
        for (const b of m.slice(i + 1)) if (a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.b - 0.5 && b.y < a.b - 0.5) ruins.push(`${a.id}x${b.id}`);
      return ruins;
    }).toEqual([]);
  });

test("L-2: nenhum nó corta texto, na vertical nem na horizontal", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app);
  // o anel que gira em volta de quem está em andamento é enfeite e passa da caixa de propósito
  await page.addStyleTag({ content: ".react-flow__node .anel { display: none }" });
  const cortados = await page.locator(".react-flow__node").evaluateAll((ns) => ns.flatMap((n) =>
    [n, ...n.querySelectorAll("*")].filter((e) => {
      const h = e as HTMLElement;
      if (h.closest(".sr-only, .react-flow__handle") || getComputedStyle(h).display === "inline") return false;
      return h.scrollHeight > h.clientHeight + 1 || h.scrollWidth > h.clientWidth + 1;
    }).map((e) => `${e.tagName}.${e.className}: ${e.textContent!.slice(0, 30)}`)));
  expect(cortados).toEqual([]);
});

test("L-3: juiz acima do supervisor, workers abaixo dele, sub-workers abaixo dos workers", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app);
  await expect.poll(async () => {
    const m = await medidas(page);
    const boss = m.find((n) => n.id === "tree-main")!;
    const de = (p: string) => m.filter((n) => n.id.startsWith(p));
    return [de("j").every((j) => j.b < boss.y), de("w").every((n) => n.y > boss.b), de("s").every((s) => s.y > Math.max(...de("w").map((n) => n.b)))];
  }).toEqual([true, true, true]);
});

test("L-4: o supervisor tem o rótulo SUPERVISOR; a borda é a do estado, não mais a do papel", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app);
  // o rótulo é a linha inteira: "SUPERVISOR da Factory" é a especialidade que os WORKERS inventados copiam
  expect(await node(page, "tree-main").innerText()).toMatch(/^SUPERVISOR$/m);
  expect(await node(page, "w0").innerText()).not.toMatch(/^SUPERVISOR$/m);
});

test("L-5: cada juiz tem o selo 'Juiz · tipo'", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app);
  await expect(node(page, "j1")).toContainText("JUIZ · codigo");
  await expect(node(page, "j0")).toContainText("JUIZ (tipo não registrado)");
  await expect(node(page, "w0")).not.toContainText("JUIZ");
});

for (const [w, h, min] of [[1440, 900, 440], [1440, 420, 440], [390, 844, 360], [390, 380, 360]] as const)
  test(`L-6 ${w}x${h}: a caixa ocupa a janela menos o cabeçalho, com mínimo de ${min}`, async ({ page, start }) => {
    const app = await start();
    await abrir(page, app, w, h, false);
    const g = (await page.getByTestId("graph").boundingBox())!;
    const cab = (await page.getByTestId("run-cabecalho").boundingBox())!;
    expect(g.height).toBeGreaterThanOrEqual(min - 1);
    // abaixo de 900 px a altura é CSS, não medida contra o cabeçalho: a caixa cresce até caber o grafo inteiro (F6c, fit-390), com piso de 360 px
    if (w < 900) return expect(await page.getByTestId("graph").evaluate((e) => (e as HTMLElement).style.height)).toBe("");
    expect(g.height).toBeLessThanOrEqual(Math.max(min, h - cab.height) + 1);
    expect(g.height).toBeGreaterThanOrEqual(Math.max(min, h - (cab.y + cab.height) - 130) - 1);
  });
