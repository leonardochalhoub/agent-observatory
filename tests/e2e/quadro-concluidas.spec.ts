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
async function moveToTop(page: Page, moving: Locator, first: Locator) {
  const a = (await moving.boundingBox())!; const b = (await first.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2, b.y + 4, { steps: 8 }); await page.mouse.up();
}

// A-1: Dashboard e Agile usam a ordenação automática das datas reais do mesmo endpoint.
test("T376-A-1: cinco concluídas seguem a cronologia no Dashboard e no quadro Agile", async ({ page, start }) => {
  const app = await start({ prepare: estoque, env: { OBS_NOW: AGORA } });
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
  await page.setViewportSize({ width: 1272, height: 1600 });
  await page.goto(app.url("/"));
  const planejada = page.getByTestId("coluna-planejada");
  await expect(card(page, 611)).toBeVisible(); await expect(card(page, 612)).toBeVisible();
  await moveToTop(page, card(page, 612), card(page, 611));
  const seloPlan = planejada.getByTestId("coluna-ordem").getByRole("button");
  await expect(seloPlan).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");
  const concluida = page.getByTestId("coluna-concluida");
  const listaAntes = await ids(concluida);
  expect(listaAntes).toEqual(cronologica);
  const top = card(page, 601); const primeiro = card(page, 605);
  await moveToTop(page, top, primeiro);
  const seloDone = concluida.getByTestId("coluna-ordem").getByRole("button");
  await expect(seloDone).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");
  expect(await ids(concluida)).not.toEqual(cronologica);
  await seloDone.click();
  await expect(seloDone).toHaveAccessibleName(/Ordem dos bots/);
  await expect.poll(() => ids(concluida)).toEqual(cronologica);
  await expect(seloPlan).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");
});
