// F7b folha 2 (item 4 do Designer): respiro entre o tablist sticky do detalhe e o conteúdo, a 390 e a 1440, num worker e num juiz do grupo.
import type { Page } from "@playwright/test";
import { expect, node, openRun, test } from "./app";

const IDS = ["resumo", "contexto", "io", "decisoes", "tokens"];

// árvore sintética: 8 juízes e 2 workers (o mesmo gabarito de grupo-como-lista.spec.ts)
const mock = (page: Page) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const um = { ...boss.own, nanoUsd: 1_000_000_000, missing: 0, startedAt: "2026-12-14T12:05:07Z" };
    const extra = (id: number, ext: string, over: object) => ({ ...boss, id, externalId: ext, hasChildren: false, judgment: null, own: um, subtree: um, subtreeRuns: [id], ...over });
    const j = Array.from({ length: 8 }, (_, i) =>
      extra(9000 + i, `j${i}`, { name: `avaliador ${i}`, role: "judge", model: "gpt-teste", judgment: { verdict: i >= 6 ? "REFUTED" : "UPHELD", passes: 3, judgeType: "codigo", judgeTemperature: null } }));
    const w = Array.from({ length: 2 }, (_, i) => extra(5000 + i, `w${i}`, { name: `tarefa ${i}`, role: null, model: "claude-teste" }));
    await route.fulfill({
      json: {
        ...tree,
        nodes: [{ ...boss, hasChildren: true }, ...j, ...w],
        edges: [...j.map((n) => ({ from: n.id, to: tree.root, kind: "participated" })), ...w.map((n) => ({ from: tree.root, to: n.id, kind: "spawn" }))],
      },
    });
  });

async function abrirWorker(page: Page, app: any, w: number) {
  await page.setViewportSize({ width: w, height: 900 });
  await openRun(page, app, "tree-main");
  await node(page, "agent-tree-w1").click();
  await expect(page.getByTestId("detail")).toBeVisible();
  await page.mouse.move(0, 0);
}

async function abrirJuiz(page: Page, app: any, w: number) {
  await page.setViewportSize({ width: w, height: 900 });
  await mock(page);
  await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
  if (w < 900) await page.getByRole("button", { name: "Abrir o grafo", exact: true }).click();
  await expect(node(page, "tree-main")).toBeVisible();
  await page.getByTestId("node-group").filter({ hasText: /JUÍZES/ }).click();
  const linha = page.getByTestId("grupo-linha").nth(3).locator("button");
  await linha.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("detail-voltar-grupo")).toBeVisible();
  await page.mouse.move(0, 0);
}

const ABRIR = { worker: abrirWorker, juiz: abrirJuiz } as const;
const aba = (page: Page, id: string) => page.getByTestId(`detail-tab-${id}`);

// distância entre a borda de baixo do tablist e o topo do 1º filho do painel visível, e o padding-top do painel
const medida = (page: Page) =>
  page.getByTestId("detail").evaluate((d) => {
    const lista = d.querySelector('[role="tablist"]')!.getBoundingClientRect();
    const painel = d.querySelector('[role="tabpanel"]:not([hidden])');
    // há abas sem painel renderizado quando o agente não tem o dado (o juiz sem transcrição): essas não têm o que medir
    if (!painel?.firstElementChild) return null;
    const primeiro = painel.firstElementChild.getBoundingClientRect();
    return { folga: primeiro.top - lista.bottom, padding: parseFloat(getComputedStyle(painel).paddingTop) };
  });

for (const [quem, abrir] of Object.entries(ABRIR)) {
  for (const w of [390, 1440]) {
    test(`DR-1: ${quem} a ${w} px: o 1º filho de cada aba fica 12 px ou mais abaixo do tablist`, async ({ page, start }) => {
      const app = await start();
      await abrir(page, app, w);
      let medidas = 0;
      for (const id of IDS) {
        await aba(page, id).click();
        const m = await medida(page);
        if (!m) continue;
        medidas++;
        expect(m.folga, `aba ${id}`).toBeGreaterThanOrEqual(12);
      }
      expect(medidas, "abas medidas").toBeGreaterThanOrEqual(1);
    });

    test(`DR-2: ${quem} a ${w} px: o painel da aba tem padding-top de 12 px ou mais`, async ({ page, start }) => {
      const app = await start();
      await abrir(page, app, w);
      let medidas = 0;
      for (const id of IDS) {
        await aba(page, id).click();
        const m = await medida(page);
        if (!m) continue;
        medidas++;
        expect(m.padding, `aba ${id}`).toBeGreaterThanOrEqual(12);
      }
      expect(medidas, "abas medidas").toBeGreaterThanOrEqual(1);
    });

    test(`DR-3: ${quem} a ${w} px: o tablist tem fundo opaco e, com a folha rolada, nada do conteúdo aparece por cima dele (guarda)`, async ({ page, start }) => {
      const app = await start();
      await abrir(page, app, w);
      // O juiz sintético tem menos conteúdo que o worker. Com 640 px, a folha de 70vh tem 448 px e o resumo pode rolar.
      if (quem === "juiz" && w === 390) await page.setViewportSize({ width: w, height: 640 });
      const m = await page.getByTestId("detail").evaluate(async (d) => {
        const lista = d.querySelector('[role="tablist"]') as HTMLElement;
        const cor = getComputedStyle(lista).backgroundColor.match(/[\d.]+/g)!.map(Number);
        let rolavel: HTMLElement | null = lista.parentElement;
        while (rolavel && !(getComputedStyle(rolavel).overflowY === "auto" && rolavel.scrollHeight > rolavel.clientHeight)) rolavel = rolavel.parentElement;
        rolavel?.scrollTo(0, 300);
        await new Promise((r) => setTimeout(r, 100));
        const r = lista.getBoundingClientRect();
        const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { alfa: cor.length === 4 ? cor[3]! : 1, rolou: rolavel?.scrollTop ?? 0, nele: !!topo && lista.contains(topo) };
      });
      expect(m.alfa, "fundo do tablist").toBe(1);
      // a 1440 o detalhe é uma coluna da página e não rola por dentro; só a folha de 390 tem rolagem própria
      if (w < 900) expect(m.rolou, "a folha rolou").toBeGreaterThan(0);
      expect(m.nele, "elementFromPoint no meio do tablist").toBe(true);
    });
  }
}
