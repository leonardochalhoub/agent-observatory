import type { Page } from "@playwright/test";
import { dateTime, expect, node, openRun, test } from "./app";

// árvore do servidor, alterada na resposta (o navegador pede a mesma rota duas vezes: grafo e linha)
const withTree = (page: Page, change: (tree: any) => void) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    change(tree);
    await route.fulfill({ json: tree });
  });
const lane = (page: Page, ext: string) => page.locator(`[data-testid="lane"][data-external-id="${ext}"]`);
const find = (tree: any, ext: string) => tree.nodes.find((n: any) => n.externalId === ext);
const WORKER = "agent-tree-w2"; // trabalhador de tree-main
const openLinha = async (page: Page, app: any, run: string) => {
  await openRun(page, app, run);
  await page.getByTestId("tab-linha").click();
  await expect(page.getByTestId("tab-linha")).toHaveAttribute("aria-selected", "true");
};

test("E-R1-1 uma faixa por agente; parado sem fim não tem barra; eixo real", async ({ page, start }) => {
  const app = await start();
  const a = "2026-12-13T12:00:00.000Z";
  const b = "2026-12-13T13:00:00.000Z";
  await withTree(page, (tree) => {
    for (const n of tree.nodes) Object.assign(n, { status: "done" }), Object.assign(n.own, { startedAt: a, endedAt: b });
    const w = find(tree, WORKER);
    w.own.endedAt = null;
    tree.nodes.push({ ...w, id: 9300, externalId: "rodando", status: "running", own: { ...w.own, endedAt: b } });
  });
  const total = (await app.json(`/api/runs/${app.runId("tree-main")}/tree`)).nodes.length + 1;
  await openLinha(page, app, "tree-main");
  await expect(page.locator('[data-testid="lane"]')).toHaveCount(total);
  await expect(page.locator('[data-testid="lane-bar"]')).toHaveCount(total - 1);
  await expect(lane(page, WORKER).getByTestId("lane-bar")).toHaveCount(0);
  await expect(lane(page, "rodando").getByTestId("lane-bar")).toHaveCount(1);
  await expect(page.getByTestId("axis-start")).toHaveText(dateTime(a));
  await expect(page.getByTestId("axis-end")).toContainText("agora, ");
});

test("E-R1-2 juiz: a faixa aparece com o tipo; sem prova, tipo não registrado", async ({ page, start }) => {
  const app = await start();
  await withTree(page, (tree) => {
    const boss = find(tree, "tree-main");
    tree.nodes.push(
      { ...boss, id: 9100, externalId: "j-tipo", name: "judge", role: "judge", judgment: { verdict: "APPROVED", passes: 1, judgeType: "Databricks", judgeTemperature: null } },
      { ...boss, id: 9101, externalId: "j-sem-tipo", name: "judge", role: "judge", judgment: null },
    );
  });
  await openLinha(page, app, "tree-main");
  await expect(lane(page, "j-tipo")).toContainText("juiz");
  await expect(lane(page, "j-tipo")).toContainText("tipo: Databricks");
  await expect(lane(page, "j-sem-tipo")).toContainText("tipo: não registrado");
});

test("E-R1-3 mais de 30 agentes: 30 faixas à vista e o resto recolhido em Mais N itens", async ({ page, start }) => {
  const app = await start();
  await withTree(page, (tree) => {
    const boss = find(tree, "tree-main");
    const extra = Array.from({ length: 53 }, (_, i) => ({ ...boss, id: 5000 + i, externalId: `x${5000 + i}`, name: `tarefa ${i}`, role: null, hasChildren: false, judgment: null }));
    tree.nodes.push(...extra);
    tree.edges.push(...extra.map((w) => ({ from: tree.root, to: w.id, kind: "spawn", evidence: "teste", inferred: false })));
  });
  const total = (await app.json(`/api/runs/${app.runId("tree-main")}/tree`)).nodes.length + 53;
  await openLinha(page, app, "tree-main");
  await expect(page.locator('[data-testid="lane"]:visible')).toHaveCount(30);
  await expect(page.getByText(`Mais ${total - 30} itens`)).toBeVisible();
  await expect(page.locator('[data-testid="lane"]')).toHaveCount(total);
});

test("E-R1-4 nomes iguais: duas faixas, cada uma com o seu id", async ({ page, start }) => {
  const app = await start();
  await withTree(page, (tree) => {
    const w = find(tree, WORKER);
    tree.nodes.push({ ...w, id: 9200, externalId: "gemeo" }, { ...w, id: 9201, externalId: WORKER + "-b" });
  });
  await openLinha(page, app, "tree-main");
  await expect(lane(page, "gemeo")).toBeVisible();
  await expect(lane(page, WORKER + "-b")).toBeVisible();
});

test("E-R1-5 teclado: setas, Home e End trocam de aba e levam o foco", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  await page.getByTestId("tab-arquitetura").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("tab-linha")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByTestId("tab-linha")).toBeFocused();
  await expect(page.getByTestId("tab-linha")).toHaveAttribute("tabindex", "0");
  await expect(page.getByTestId("tab-arquitetura")).toHaveAttribute("tabindex", "-1");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("tab-arquitetura")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(page.getByTestId("tab-tabela")).toBeFocused(); // a última aba agora é Tabela
  await page.keyboard.press("Home");
  await expect(page.getByTestId("tab-arquitetura")).toBeFocused();
  await page.keyboard.press("ArrowLeft"); // volta: da primeira para a última
  await expect(page.getByTestId("tab-tabela")).toBeFocused();
  await page.keyboard.press("ArrowRight"); // volta: da última para a primeira
  await expect(page.getByTestId("tab-arquitetura")).toBeFocused();
});

test("E-R1-6 execução que não existe: a aba diz que não encontrou e não desenha faixa", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/?run=999999"));
  await page.getByTestId("tab-linha").click();
  await expect(page.getByText("Execução não encontrada.")).toBeVisible();
  await expect(page.locator('[data-testid="lane"]')).toHaveCount(0);
});

// achado do juiz: a barra é a duração exata (sem largura mínima) e nada passa da borda
const only = (page: Page, spans: [string, string][]) =>
  withTree(page, (tree) => {
    const root = tree.nodes.find((n: any) => n.id === tree.root);
    tree.nodes = spans.map(([startedAt, endedAt], i) => ({ ...root, id: i ? 9400 + i : root.id, externalId: i ? `s${i}` : "solo-main", status: "done", own: { ...root.own, startedAt, endedAt } }));
    tree.edges = [];
  });
const box = async (page: Page, ext: string, el: string) => (await lane(page, ext).locator(el).boundingBox())!;

test("E-R1-7 agente curtíssimo no fim da janela: barra proporcional, traço visível e nada fora da faixa", async ({ page, start }) => {
  const app = await start();
  await only(page, [["2026-12-13T12:00:00.000Z", "2026-12-13T13:00:00.000Z"], ["2026-12-13T12:59:59.000Z", "2026-12-13T13:00:00.000Z"]]);
  await openLinha(page, app, "solo-main");
  const track = await box(page, "s1", ".lane");
  const bar = (await lane(page, "s1").getByTestId("lane-bar").evaluate((e) => e.getBoundingClientRect().width));
  expect(bar).toBeCloseTo(track.width / 3600, 1);
  const tick = await box(page, "s1", '[data-testid="lane-start"]');
  expect(tick.width).toBeCloseTo(2, 0);
  expect(tick.x + tick.width).toBeLessThanOrEqual(track.x + track.width + 0.5);
});

test("E-R1-8 janela de um instante: sem barra cheia, só o traço de início", async ({ page, start }) => {
  const app = await start();
  const t = "2026-12-13T12:00:00.000Z";
  await only(page, [[t, t]]);
  await openLinha(page, app, "solo-main");
  expect(await lane(page, "solo-main").getByTestId("lane-bar").evaluate((e) => e.getBoundingClientRect().width)).toBe(0);
  await expect(lane(page, "solo-main").getByTestId("lane-start")).toBeVisible();
});

test("E-R1-9 fim antes do início diz que os horários são inconsistentes; cada métrica uma vez; o eixo tem fonte", async ({ page, start }) => {
  const app = await start();
  await only(page, [["2026-12-13T12:00:00.000Z", "2026-12-13T13:00:00.000Z"], ["2026-12-13T12:30:00.000Z", "2026-12-13T12:10:00.000Z"]]);
  await openLinha(page, app, "solo-main");
  await expect(lane(page, "s1")).toContainText("horários inconsistentes");
  await expect(lane(page, "s1").getByTestId("lane-bar")).toHaveCount(0);
  for (const field of ["duracao", "usd", "total", "inicio", "fim"]) {
    await expect(lane(page, "s1").locator(`[data-field="${field}"]`)).toHaveCount(field === "inicio" || field === "fim" ? 0 : 1);
  }
  await expect(page.getByTestId("axis-start").getByRole("button")).toBeVisible();
  await expect(page.getByTestId("axis-end").getByRole("button")).toBeVisible();
});
