// T5 nomes-repetidos no navegador: três juízes do mesmo modelo na mesma execução (início 09:01:00, 09:02:00, 09:03:00).
// R1 o grafo mostra a hora nos três; R2 a Tabela também; R3 a Linha do tempo também; R4 nunca UUID;
// R5 sem repetidos o nome fica como era.
import type { Page } from "@playwright/test";
import { expect, node, openRun, test } from "./app";

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const HORAS = ["09:01:00", "09:02:00", "09:03:00"];

const tresJuizes = (page: Page) =>
  page.route("**/api/runs/*/tree", async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const judge = (id: number, hora: string) => ({
      ...boss, id, externalId: `rep${id}`, name: "judge", role: "judge", papel: "juiz", model: "gpt-teste", hasChildren: false, judgment: null,
      own: { ...boss.own, startedAt: `2026-12-14T12:0${hora}:00Z`, endedAt: `2026-12-14T12:0${hora}:30Z` },
    });
    const extra = [judge(9001, "1"), judge(9002, "2"), judge(9003, "3")];
    await route.fulfill({
      json: { ...tree, nodes: [...tree.nodes, ...extra], edges: [...tree.edges, ...extra.map((j) => ({ from: j.id, to: tree.root, kind: "participated", evidence: "", inferred: false }))] },
    });
  });

test("R1 o grafo mostra a hora nos três nós iguais e nada nos outros", async ({ page, start }) => {
  const app = await start();
  await tresJuizes(page);
  await openRun(page, app, "tree-main");
  for (const [i, hora] of HORAS.entries()) await expect(node(page, `rep${9001 + i}`)).toHaveAttribute("title", `avaliador gpt-teste · ${hora}`);
  expect(await node(page, "tree-main").getAttribute("title")).not.toMatch(/ · \d\d:\d\d:\d\d/);
});

test("R2 a Tabela mostra o nome com a hora nas três linhas", async ({ page, start }) => {
  const app = await start();
  await tresJuizes(page);
  await openRun(page, app, "tree-main");
  await page.getByTestId("tab-tabela").click();
  await expect(page.locator('table tbody td[data-coluna="nome"]').first()).toBeVisible();
  const nomes = await page.locator('table tbody td[data-coluna="nome"]').evaluateAll((tds) => tds.map((td) => td.getAttribute("title") ?? td.textContent ?? ""));
  for (const hora of HORAS) expect(nomes).toContain(`avaliador gpt-teste · ${hora}`);
});

test("R3 a Linha do tempo mostra a hora nos três juízes iguais", async ({ page, start }) => {
  const app = await start();
  await tresJuizes(page);
  await openRun(page, app, "tree-main");
  await page.getByTestId("tab-linha").click();
  const lanes = page.locator('[data-testid="lane"][data-external-id^="rep"]');
  await expect(lanes).toHaveCount(3);
  const textos = await lanes.allInnerTexts();
  for (const [i, hora] of HORAS.entries()) expect(textos[i]).toContain(hora);
  expect(new Set(textos.map((t) => t.split("\n")[0])).size).toBe(3);
});

test("R4 nenhum nome, célula ou faixa mostra um UUID", async ({ page, start }) => {
  const app = await start();
  await tresJuizes(page);
  await openRun(page, app, "tree-main");
  await expect(node(page, "rep9003")).toBeVisible();
  const grafo = await page.getByTestId("node").evaluateAll((els) => els.map((e) => e.getAttribute("title") ?? ""));
  await page.getByTestId("tab-tabela").click();
  await expect(page.locator('table tbody td[data-coluna="nome"]').first()).toBeVisible();
  const tabela = await page.locator('table tbody td[data-coluna="nome"]').allInnerTexts();
  await page.getByTestId("tab-linha").click();
  await expect(page.getByTestId("lane").first()).toBeVisible();
  const linha = await page.getByTestId("lane").allInnerTexts();
  for (const t of [...grafo, ...tabela, ...linha]) expect(t).not.toMatch(UUID);
});

test("R5 sem nomes repetidos nada ganha hora", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  for (const t of await page.getByTestId("node").evaluateAll((els) => els.map((e) => e.getAttribute("title") ?? ""))) expect(t).not.toMatch(/ · \d\d:\d\d:\d\d/);
});
