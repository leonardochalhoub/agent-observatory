import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { edges, expect, expectColumn, expectTokens, exact, dateTime, metric, expectUsd, expected, field, inspect, node, openCard, painted, usd, openRun, S, SUB, test } from "./app";

const FIELDS = ["usd", "input", "output", "cache_write", "cache_read", "total", "inicio", "fim", "duracao"];

const values = async (page: Page) => {
  const own = page.getByTestId("agent-card").getByTestId("card-own");
  return Promise.all(FIELDS.map((f) => field(own, f).innerText()));
};
const seriousAxe = async (page: Page) =>
  (await new AxeBuilder({ page }).include('[data-testid="agent-card"]').analyze()).violations
    .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);

const sees = (target: Locator, value: string) => expect.poll(async () => (await inspect(target)).shown, { message: `na tela: ${value}` }).toContain(value.replace(/\s/g, " "));

const partial = (target: Locator, missing: number) =>
  missing ? expect(target).toContainText(`parcial (${missing} sem dado)`) : expect(target).not.toContainText("parcial");

/** Abre o cartão pelo teclado: Tab até o foco estar no nó pedido. */
async function focusCard(page: Page, id: string) {
  await page.getByTestId("tab-arquitetura").focus();
  let inside = false;
  for (let i = 0; i < 300 && !inside; i++) {
    await page.keyboard.press("Tab");
    inside = await page.evaluate((want) => {
      const a = document.activeElement;
      const own = a?.closest('[data-testid="node"]');
      const below = a?.querySelectorAll('[data-testid="node"]');
      return (own ?? (below?.length === 1 ? below[0] : null))?.getAttribute("data-external-id") === want;
    }, id);
  }
  expect(inside, `${id} recebe foco por Tab`).toBe(true);
}

test("E-CARD-2 cartão de agente com filhos: as duas colunas campo a campo por hover, teclado e toque", async ({ page, browser, start }) => {
  const app = await start();
  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const phone = await mobile.newPage();
  for (const [root, id] of [["tree-main", "tree-main"], ["tree-main", "agent-tree-w1"], ["sup-main", "sup-main"], ["tree-bot-a", "tree-bot-a"]] as const)
    for (const mode of ["hover", "teclado", "toque"] as const) {
      const view = mode === "toque" ? phone : page;
      await openRun(view, app, root);
      const card = view.getByTestId("agent-card");
      if (mode === "hover") await openCard(view, node(view, id));
      else if (mode === "teclado") {
        await view.mouse.move(0, 0);
        await focusCard(view, id);
      } else await node(view, id).tap();
      await expect(card, `${id} ${mode}`).toBeVisible();
      for (const [column, title, m] of [["card-own", "Só este agente", SUB[id].own], ["card-subtree", "Com os filhos", SUB[id].subtree]] as const) {
        await expect(card.getByText(title).first(), `${id} ${mode}`).toBeVisible();
        await expectColumn(card.getByTestId(column), m, `${id} ${mode} ${column}`);
        if (mode !== "toque") continue;
        for (const f of FIELDS) {
          const row = (await field(card.getByTestId(column), f).boundingBox())!;
          expect(row.x, `${id} ${column}.${f} cabe na tela`).toBeGreaterThanOrEqual(0);
          expect(row.x + row.width, `${id} ${column}.${f} cabe na tela`).toBeLessThanOrEqual(390);
        }
      }
    }
  await mobile.close();
});

test("E-CARD-1 hover, Tab e toque abrem o mesmo cartão; Esc e toque fora fecham; axe limpo; cabe a 390 px", async ({ page, browser, start }) => {
  const app = await start();
  const card = page.getByTestId("agent-card");
  await openRun(page, app, "solo-main");

  await openCard(page, node(page, "solo-main"));
  await expectColumn(card.getByTestId("card-own"), S["solo-main"], "hover");
  const hovered = await values(page);
  expect(await seriousAxe(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();

  await page.mouse.move(0, 0);
  await page.getByTestId("tab-arquitetura").focus();
  let inside = false;
  for (let i = 0; i < 100 && !inside; i++) {
    await page.keyboard.press("Tab");
    inside = await page.evaluate(() => !!document.activeElement?.closest('[data-testid="node"]') || !!document.activeElement?.querySelector('[data-testid="node"]'));
  }
  expect(inside, "o nó recebe foco por Tab").toBe(true);
  await expect(card).toBeVisible();
  expect(await values(page)).toEqual(hovered);
  await page.keyboard.press("Escape");
  await expect(card).toBeHidden();

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const phone = await mobile.newPage();
  await openRun(phone, app, "solo-main");
  const touched = phone.getByTestId("agent-card");
  await node(phone, "solo-main").tap();
  await expect(touched).toBeVisible();
  await expect(phone.getByTestId("card-open")).toBeVisible();
  expect(await values(phone)).toEqual(hovered);
  const box = (await touched.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(box.y + box.height).toBeLessThanOrEqual(844);
  expect(await seriousAxe(phone)).toEqual([]);
  const outside = await phone.evaluate((b) => (b.y > 40 ? b.y / 2 : (b.y + b.height + window.innerHeight) / 2), box);
  await phone.touchscreen.tap(5, outside);
  await expect(touched).toBeHidden();
  await mobile.close();
});

test("E-CARD-2 supervisor, worker e neto iguais ao gabarito; com os filhos sem handoff, sem contar duas vezes e sem somar durações", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");

  let card = await openCard(page, node(page, "tree-main"));
  await expect(card).toContainText("Só este agente");
  await expect(card).toContainText("Com os filhos");
  await expectColumn(card.getByTestId("card-own"), SUB["tree-main"].own, "tree-main own");
  await expectColumn(card.getByTestId("card-subtree"), SUB["tree-main"].subtree, "tree-main subtree");

  card = await openCard(page, node(page, "agent-tree-w1"));
  await expectColumn(card.getByTestId("card-own"), SUB["agent-tree-w1"].own, "w1 own");
  await expectColumn(card.getByTestId("card-subtree"), SUB["agent-tree-w1"].subtree, "w1 subtree");

  card = await openCard(page, node(page, "agent-tree-neto"));
  await expectColumn(card.getByTestId("card-own"), SUB["agent-tree-neto"].own, "neto own");

  // duração da árvore: sup-main 20 min, apesar dos 2 e 3 min dos filhos
  await openRun(page, app, "sup-main");
  card = await openCard(page, node(page, "sup-main"));
  await expectColumn(card.getByTestId("card-own"), SUB["sup-main"].own, "sup own");
  await expectColumn(card.getByTestId("card-subtree"), SUB["sup-main"].subtree, "sup subtree");

  // handoff para bot-b não entra
  await openRun(page, app, "tree-bot-a");
  await expect(node(page, "tree-bot-b")).toBeVisible();
  await expect.poll(() => edges(page)).toEqual(["tree-bot-a>tree-bot-b:handoff", "tree-bot-a>tree-worker-wt:spawn"]);
  card = await openCard(page, node(page, "tree-bot-a"));
  await expectColumn(card.getByTestId("card-own"), SUB["tree-bot-a"].own, "bot-a own");
  await expectColumn(card.getByTestId("card-subtree"), SUB["tree-bot-a"].subtree, "bot-a subtree");
  // bot-a + worker = 0,00048; com o handoff (bot-b) daria 0,00072
  await expect(field(card.getByTestId("card-subtree"), "usd")).toContainText("≈ US$ 0,00048");
  await expect(card.getByTestId("card-subtree")).not.toContainText("0,00072");
});

test("E-CARD-3 sem contagem é sem dado ou parcial, nó sem execução ainda não rodou, grupo é soma de 6 agentes", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  let card = await openCard(page, node(page, "tree-main"));
  await expect(field(card.getByTestId("card-subtree"), "usd")).toContainText("parcial (1 sem dado)");
  card = await openCard(page, node(page, "agent-tree-w2"));
  await expectColumn(card.getByTestId("card-own"), SUB["agent-tree-w2"].own, "w2");
  await expect(card).not.toContainText(/US\$\s*0/);

  const role = "fabrica:T-20261212-fake-task:supervisor";
  await openRun(page, app, role);
  card = await openCard(page, node(page, role));
  await expect(card).toContainText("ainda não rodou");
  await expect(card).not.toContainText(/US\$\s*0/);
  for (const f of ["input", "output", "cache_write", "cache_read", "total"])
    for (const row of await field(card, f).all()) await expect(row).not.toHaveText(/(^|\s)0(\s|$)/);

  await openRun(page, app, "six-main");
  card = await openCard(page, page.getByTestId("node-group"));
  await expect(card).toContainText("soma de 6 agentes");
  const six = [1, 2, 3, 4, 5, 6].map((i) => S[`agent-six-${i}`]);
  const sum = (pick: (s: any) => number) => six.reduce((a, s) => a + pick(s), 0);
  const write = sum((s) => s.tokens.cacheWriteShort + s.tokens.cacheWriteLong);
  for (const [name, value] of [["input", sum((s) => s.tokens.input)], ["output", sum((s) => s.tokens.output)], ["cache_write", write], ["cache_read", sum((s) => s.tokens.cacheRead)], ["total", sum((s) => s.tokens.total)]] as const)
    await expectTokens(field(card, name).first(), value, `grupo.${name}`);
  await expectUsd(field(card, "usd").first(), sum((s) => s.nanoUsd));
  await expect(metric(field(card, "inicio").first())).toHaveText(exact(dateTime(six[0].startedAt)));
  await expect(metric(field(card, "fim").first())).toHaveText(exact(dateTime(six[5].endedAt)));
});

test("E-CARD-4 sem interagir: próprio e um único com descendentes em cada card; topo é a união", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-main");
  await expect(page.getByTestId("node")).toHaveCount(4);
  await expect(page.getByTestId("agent-card")).toBeHidden();
  const parents = ["tree-main", "agent-tree-w1"];
  let shownSubtrees = 0;
  for (const id of ["tree-main", "agent-tree-w1", "agent-tree-neto", "agent-tree-w2"]) {
    const own = node(page, id).getByTestId("node-own-usd");
    const sub = node(page, id).getByTestId("node-subtree-usd");
    await expect(own, id).toHaveCount(1);
    await expect(sub, id).toHaveCount(1);
    if (SUB[id].own.nanoUsd === null) {
      await expect(own).toContainText("sem dado");
      await expect(own).not.toContainText(/\d/);
      await painted(own, id);
      await sees(own, "sem dado");
    } else {
      await expectUsd(own, SUB[id].own.nanoUsd);
      await sees(own, usd(SUB[id].own.nanoUsd));
      await partial(own, SUB[id].own.missing);
    }
    if (parents.includes(id)) {
      await expect(sub).toContainText(/com descendentes/i);
      await expectUsd(sub, SUB[id].subtree.nanoUsd);
      await sees(sub, usd(SUB[id].subtree.nanoUsd));
      await sees(sub, "com descendentes");
      await partial(sub, SUB[id].subtree.missing);
      shownSubtrees += SUB[id].subtree.nanoUsd;
    } else {
      await expect(sub).toContainText("sem descendentes");
      await expect(sub).not.toContainText("US$");
      await sees(sub, "sem descendentes");
      shownSubtrees += SUB[id].subtree.nanoUsd ?? 0;
    }
    expect((await node(page, id).innerText()).match(/(com|sem) descendentes/gi), id).toHaveLength(1);
  }
  const union = expected.subtrees.executionTotals["tree-main"].nanoUsd;
  await expect(page.getByTestId("run-total-usd")).toHaveCount(1);
  await expectUsd(page.getByTestId("run-total-usd"), union);
  await sees(page.getByTestId("run-total-usd"), usd(union));
  await partial(page.getByTestId("run-total-usd"), expected.subtrees.executionTotals["tree-main"].missing);
  expect(union).toBeLessThan(shownSubtrees);
  expect(union).toBe(["tree-main", "agent-tree-w1", "agent-tree-neto", "agent-tree-w2"].reduce((a, id) => a + (SUB[id].own.nanoUsd ?? 0), 0));
});
