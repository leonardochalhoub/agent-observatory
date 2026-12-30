import { readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "./app";
import type { Locator, Page } from "@playwright/test";

const AGORA = "2026-12-24T15:00:00.000Z";
const prontas = [
  { numero: 603, fechada: "2026-12-23T12:00:00.000Z" },
  { numero: 601, fechada: "2026-12-21T12:00:00.000Z" },
  { numero: 605, fechada: "2026-12-24T12:00:00.000Z" },
  { numero: 602, fechada: "2026-12-22T12:00:00.000Z" },
  { numero: 604, fechada: "2026-12-23T18:00:00.000Z" },
];
const cronologica = [605, 604, 603, 602, 601];
function estoque(dir: string) {
  const orca = `${dir}/bin/orca`;
  const cria = (numero: number, status: string, closedAt: string | null) => ({ uid: `item-${numero}`, number: numero, title: `Tarefa ${numero}`, status, createdAt: "2026-12-20T12:00:00.000Z", updatedAt: closedAt ?? "2026-12-20T12:00:00.000Z", closedAt, links: [] });
  const itens = [...prontas.map((x) => cria(x.numero, "done", x.fechada)), cria(611, "planned", null), cria(612, "planned", null)];
  const corpo = readFileSync(orca, "utf8").replace(
    'else if (cmd === "worktree ps --json")',
    `else if (cmd === "bot item list --bot bot-a --all --json --limit 100") out({ items: ${JSON.stringify(itens)}, nextCursor: null });\nelse if (cmd === "bot item list --bot bot-b --all --json --limit 100") out({ items: [], nextCursor: null });\nelse if (cmd === "worktree ps --json")`,
  );
  writeFileSync(orca, corpo);
}
const card = (page: Page, n: number) => page.locator(`[data-testid="quadro-cartao"][data-numero="${n}"]`);
const ids = (alvo: Locator) => alvo.locator('[data-testid="quadro-cartao"]').evaluateAll((els) => els.map((el) => Number((el as HTMLElement).dataset.numero)));
async function sendToTop(page: Page, n: number) {
  const button = page.getByRole("button", { name: `Mudar a posição de “Tarefa ${n}”`, exact: true });
  await button.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Para o topo", exact: true }).focus();
  await page.keyboard.press("Enter");
}

// A-1: Dashboard e Agile usam a ordenação automática das datas reais do mesmo endpoint.
test("T376-A-1: cinco concluídas seguem a cronologia no Dashboard e no quadro Agile", async ({ page, start }) => {
  const app = await start({ prepare: estoque, env: { OBS_NOW: AGORA } });
  // o Agile filtra a Concluída pelo período no relógio do navegador: o mesmo instante do servidor
  await page.clock.setFixedTime(new Date(AGORA));
  const api = await app.json("/api/quadro?periodo=semana");
  expect(api.colunas.find((c: any) => c.id === "concluida").cartoes.map((c: any) => c.numero)).toEqual(cronologica);
  await page.setViewportSize({ width: 1248, height: 900 });
  await page.goto(app.url("/?periodo=semana"));
  const dashboard = page.getByTestId("coluna-concluida");
  await expect(card(page, 605)).toBeVisible();
  const antesExpandir = await ids(dashboard);
  expect(antesExpandir).toEqual(cronologica.slice(0, antesExpandir.length));
  const verTodas = dashboard.getByTestId("coluna-mais");
  await expect(verTodas).toHaveAccessibleName("Ver todas (5)");
  await verTodas.click();
  await expect(dashboard.locator('[data-testid="quadro-cartao"]')).toHaveCount(5);
  expect(await ids(dashboard)).toEqual(cronologica);

  await page.goto(app.url("/agile?visao=quadro&por=nada"));
  const concluidas = page.locator(".qe-cel[data-situacao=concluida]");
  await expect(concluidas.locator('[data-testid="quadro-cartao"]').first()).toBeVisible();
  expect(await ids(concluidas)).toEqual(cronologica);
  await expect(page.locator(".sprint-barra")).toHaveCount(0);
});

// A-3: guardar ordem em Planejada não altera Concluída; guardar e restaurar nela recupera a cronologia.
test("T376-A-3: ordem manual fica isolada por coluna e restaurar Concluída recupera a cronologia", async ({ page, start }) => {
  const app = await start({ prepare: estoque, env: { OBS_NOW: AGORA } });
  await page.clock.setFixedTime(new Date(AGORA));
  await page.setViewportSize({ width: 1272, height: 1600 });
  const pedidos: unknown[] = [];
  await page.route("**/api/quadro/ordem", async (route) => { pedidos.push(route.request().postDataJSON()); await route.continue(); });
  await page.goto(app.url("/agile?visao=quadro&por=nada"));
  const planejada = page.locator(".qe-cel[data-situacao=planejada]");
  await expect(card(page, 611)).toBeVisible(); await expect(card(page, 612)).toBeVisible();
  expect(await ids(planejada)).toEqual([612, 611]);
  await sendToTop(page, 611);
  await expect.poll(() => pedidos.length).toBe(1);
  expect(pedidos[0]).toEqual({ topo: [611], coluna: "planejada" });
  const seloPlan = page.getByTestId("coluna-planejada").getByTestId("coluna-ordem").getByRole("button");
  await expect(seloPlan).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");
  const concluida = page.locator(".qe-cel[data-situacao=concluida]");
  const listaAntes = await ids(concluida);
  expect(listaAntes).toEqual(cronologica);
  await sendToTop(page, 601);
  await expect.poll(() => pedidos.length).toBe(2);
  expect(pedidos[1]).toEqual({ topo: [601], coluna: "concluida" });
  const seloDone = page.getByTestId("coluna-concluida").getByTestId("coluna-ordem").getByRole("button");
  await expect(seloDone).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");
  expect(await ids(concluida)).toEqual([601, 605, 604, 603, 602]);
  await page.reload();
  await expect.poll(() => ids(planejada)).toEqual([611, 612]);
  await expect.poll(() => ids(concluida)).toEqual([601, 605, 604, 603, 602]);
  await seloDone.click();
  await expect.poll(() => pedidos.length).toBe(3);
  expect(pedidos[2]).toEqual({ automatica: [601], coluna: "concluida" });
  // na ordem automática o selo deixa de ser botão: é o robô, uma imagem com nome
  await expect(seloDone).toHaveCount(0);
  await expect(page.getByTestId("coluna-concluida").getByTestId("coluna-ordem").getByRole("img", { name: "Ordem dos bots" })).toBeVisible();
  await expect.poll(() => ids(concluida)).toEqual(cronologica);
  await expect(seloPlan).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");
  expect(await ids(planejada)).toEqual([611, 612]);
});
