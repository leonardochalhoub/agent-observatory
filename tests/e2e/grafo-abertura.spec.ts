import type { Page } from "@playwright/test";
import { expect, node, test, expandirGrupos } from "./app";

// 83 juízes e 53 workers sintéticos injetados na resposta da árvore, no formato do servidor
const crowd = async (page: Page) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const extra = (id: number, over: object) => ({ ...boss, id, externalId: `x${id}`, hasChildren: false, judgment: null, ...over });
    const judges = Array.from({ length: 83 }, (_, i) =>
      extra(9000 + i, { name: "judge", role: "judge", model: i ? "gpt-teste" : null, judgment: { verdict: "REFUTED", passes: null, judgeType: null, judgeTemperature: null } }));
    const workers = Array.from({ length: 53 }, (_, i) => extra(5000 + i, { name: `tarefa ${i}\nsegunda linha`, role: null }));
    await route.fulfill({
      json: {
        ...tree,
        nodes: [boss, ...judges, ...workers],
        edges: [
          ...judges.map((j) => ({ from: j.id, to: tree.root, kind: "participated" })),
          ...workers.map((w) => ({ from: tree.root, to: w.id, kind: "spawn" })),
        ],
      },
    });
  });

const box = async (l: ReturnType<typeof node>) => (await l.boundingBox())!;
const boxes = async (page: Page, prefix: string) => Promise.all((await page.locator(`[data-external-id^="${prefix}"]`).all()).map(box));
const within = (g: any, b: any) => b.x >= g.x && b.y >= g.y && b.x + b.width <= g.x + g.width && b.y + b.height <= g.y + g.height;

for (const [w, h] of [[1920, 1080], [1600, 900]] as const)
  test(`${w}x${h}: abre no supervisor vendo juízes e workers; juiz completo na face; botões`, async ({ page, start }) => {
    await page.setViewportSize({ width: w, height: h });
    const app = await start();
    await crowd(page);
    await page.goto(app.url(`/?run=${app.runId("tree-main")}`));
    await expandirGrupos(page);
    await page.getByRole("button", { name: "Ir ao supervisor", exact: true }).click();
    await expect(page.getByTestId("node")).toHaveCount(137);
    const boss = node(page, "tree-main");
    const graph = page.getByTestId("graph");
    await graph.scrollIntoViewIfNeeded();
    const opened = async () => {
      const g = await box(graph as any);
      const b = await box(boss);
      return within(g, b) && Math.abs(b.x + b.width / 2 - (g.x + g.width / 2)) < 5;
    };
    await expect.poll(opened).toBe(true);
    const g = await box(graph as any);
    const judges = await boxes(page, "x9");
    const workers = await boxes(page, "x5");
    const nearest = Math.max(...judges.map((b) => b.y));
    const first = Math.min(...workers.map((b) => b.y));
    // cartão inteiro na face é alto: a fileira de juízes mais próxima aparece ao menos em parte
    expect(judges.filter((b) => Math.abs(b.y - nearest) < 2 && b.y + b.height > g.y && b.x >= g.x && b.x + b.width <= g.x + g.width).length).toBeGreaterThanOrEqual(5);
    expect(workers.filter((b) => Math.abs(b.y - first) < 2 && within(g, b)).length).toBeGreaterThanOrEqual(4);
    expect(new Set(judges.map((b) => Math.round(b.y))).size).toBeLessThanOrEqual(7);
    // texto legível e nenhum cartão sobre outro
    expect((await box(boss)).width).toBeGreaterThanOrEqual(104);
    const all = [...judges, ...workers, await box(boss)];
    for (const [i, a] of all.entries())
      for (const b of all.slice(i + 1))
        expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);

    await expect(node(page, "x9001")).toContainText("avaliador gpt-teste");
    await expect(node(page, "x9000")).toContainText("avaliador sem modelo registrado");
    await expect(node(page, "x9001").getByText("judge", { exact: true })).toHaveCount(0);

    // sem modo compacto: o juiz mostra tudo na própria face
    await expect(page.getByTestId("judge-detail")).toHaveCount(0);
    for (const text of ["avaliador gpt-teste", "gpt-teste · "]) await expect(node(page, "x9001")).toContainText(text);
    // o resto saiu da face e está no cartão do agente
    await page.locator(".react-flow__node").filter({ has: node(page, "x9001") }).press("Enter");
    for (const text of ["veredito: REFUTED", "passes:", "início:", "duração:", "tipo:", "temperatura:", "contexto máximo:"])
      await expect(page.getByTestId("agent-card")).toContainText(text);
    await page.keyboard.press("Escape");
    // o tooltip guarda o nome inteiro
    await expect(node(page, "x5000")).toHaveAttribute("title", "tarefa 0\nsegunda linha");
    await expect(node(page, "x9001")).toHaveAttribute("title", /^avaliador gpt-teste( · \d\d:\d\d:\d\d( \(\d+\))?)?$/);
    await page.getByRole("button", { name: "Centralizar tudo", exact: true }).click();
    await expect.poll(async () => {
      const at = await box(graph as any);
      return [...(await boxes(page, "x")), await box(boss)].filter((b) => within(at, b)).length;
    }).toBe(137);
    await page.getByRole("button", { name: "Ir ao supervisor", exact: true }).press("Enter");
    await expect.poll(opened).toBe(true);
    await expect.poll(async () => (await box(boss)).width).toBeGreaterThanOrEqual(104);
  });
