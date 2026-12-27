import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { detailTexts, expect, expectAbsent, expectColumn, expected, expectTokens, field, node, numbers, openCard, openDetailTab, openFinops, openRun, panelOf, S, setProject, SUB, test, writeRows } from "./app";

/** Todo valor visível está preenchido: nem vazio, nem traço, nem lixo de programação. */
async function filled(page: Page, where: string, min = 1) {
  const values = page.locator("[data-metric]:visible, [data-field]:visible");
  await expect.poll(() => values.count(), { message: where }).toBeGreaterThanOrEqual(min);
  for (const text of await values.allInnerTexts()) {
    expect(text.trim(), where).not.toBe("");
    expect(text.trim(), where).not.toMatch(/^(-|–|—|\?|n\/?a)$/i);
    expect(text, where).not.toMatch(/\b(null|undefined|NaN|Invalid Date)\b/);
  }
}

test("E-NODATA campo ausente nunca vira 0, vazio ou traço sem explicação", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "dirty-main");
  await filled(page, "grafo");
  await expect(node(page, "dirty-main").getByTestId("node-own-usd")).toContainText(`parcial (${S["dirty-main"].missing} sem dado)`);
  // nenhum dado duplicado na mesma tela: o total igual ao do cartão não se repete no cabeçalho
  await expect(page.getByTestId("graph-total")).toHaveCount(0);
  let card = await openCard(page, node(page, "dirty-main"));
  await filled(page, "cartão", 9);
  await expectColumn(card.getByTestId("card-own"), S["dirty-main"], "dirty-main");
  await page.keyboard.press("Escape");
  await node(page, "dirty-main").click();
  const tabs = await detailTexts(page);
  expect(tabs.tokens).toContain("claude-fake-9");
  expect(tabs.tokens).toMatch(/sem dado/i);
  await filled(page, "detalhe");
  for (const tab of ["tab-linha", "tab-tabela"]) {
    await openRun(page, app, "dirty-main");
    await page.getByTestId(tab).click();
    const view = await panelOf(page, tab);
    await expect.poll(() => view.locator("[data-metric]").count(), { message: tab }).toBeGreaterThanOrEqual(1);
    await filled(page, tab);
  }

  await openFinops(page, app);
  await setProject(page, "f-dirty");
  await filled(page, "finops");
  const cost = page.getByTestId("finops-operacoes").locator("tr")
    .filter({ has: page.locator(`a[href="/?run=${app.runId("dirty-main")}"]`) }).locator("td.custo");
  await expect(cost).toContainText("parcial");
  await expect(cost.getByText("parcial", { exact: true })).toHaveAttribute("title", /falta o custo de [1-9]/);
  await expect(cost).toContainText(/US\$/);

  await openRun(page, app, "tree-main");
  card = await openCard(page, node(page, "agent-tree-w2"));
  await expectColumn(card.getByTestId("card-own"), SUB["agent-tree-w2"].own, "w2");
  for (const f of ["usd", "input", "output", "cache_write", "cache_read", "total"])
    await expectAbsent(field(card.getByTestId("card-own"), f), `w2.${f}`);
  await filled(page, "w2", 9);
  await expect(node(page, "agent-tree-w2").getByTestId("node-own-usd")).toContainText("sem dado");
});

/** nome da sessão isolada, message id de origem em F-DIRTY, campos ausentes e campos presentes, inclusive zeros legítimos (à mão, de make.ts) */
const ISOLATED: [string, string, string[], Record<string, number>][] = [
  ["d2-main", "msg_d2", ["input", "cache_write", "cache_write_short", "cache_write_long", "cache_read", "reasoning", "usd"], { output: 50, total: 50 }],
  ["d3-main", "msg_d3", ["usd"], { input: 10, output: 20, cache_write: 0, cache_write_short: 0, cache_write_long: 0, cache_read: 0, total: 30 }], // modelo sem preço
  ["d4-main", "msg_d4", ["usd"], { input: 100, output: 100, cache_write: 100, cache_write_short: 100, cache_write_long: 0, cache_read: 100, total: 400 }], // fast sem preço de cache
  ["d9-main", "msg_d9", ["usd", "cache_write_long"], { input: 3, output: 3, cache_write_short: 10, cache_read: 3 }], // sem o write de 1h
];

test("E-NODATA cada campo ausente de cada chamada suja mostra sem dado no próprio campo, nunca zero", async ({ page, start }) => {
  const app = await start({
    calls: expected.totals.calls + ISOLATED.length + 1,
    prepare: (dir) => {
      const dirty = readFileSync(join(dir, "claude", "f-dirty", "dirty-main.jsonl"), "utf8").split("\n");
      for (const [session, id] of ISOLATED) {
        const row = JSON.parse(dirty.find((l) => l.includes(`"id":"${id}"`))!);
        row.sessionId = session;
        row.uuid = `${session}-u`;
        row.message.id = `${id}-isolada`;
        writeRows(join(dir, "claude", "f-dirty", `${session}.jsonl`), [row]);
      }
      // Codex: registro sem cached_input_tokens (resp_absent), todos os campos ausentes
      const bad = join(dir, "codex", "sessions", "2026", "12", "12", "rollout-2026-12-12T17-20-00-codex-bad.jsonl");
      const rows = readFileSync(bad, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
      const meta = rows[0];
      meta.payload.session_id = meta.payload.id = "cx-absent";
      const record = rows.find((r) => r.payload.response_id === "resp_absent");
      Object.assign(record.payload, { session_id: "cx-absent", thread_id: "cx-absent", response_id: "resp_absent-isolada" });
      writeRows(join(dir, "codex", "sessions", "2026", "12", "12", "rollout-2026-12-12T17-20-00-cx-absent.jsonl"), [meta, rows[1], record]);
    },
  });
  await openFinops(page, app);
  await setProject(page, "f-dirty");
  const unpriced = page.getByTestId("finops-operacoes").locator("tr")
    .filter({ has: page.locator(`a[href="/?run=${app.runId("d3-main")}"]`) }).locator("td.custo");
  await expect(unpriced).toHaveText("custo não calculado");
  await expect(unpriced.locator("[data-metric]")).toHaveCount(0);

  const all: [string, string[], Record<string, number>][] = [
    ...ISOLATED.map(([s, , absent, present]) => [s, absent, present] as [string, string[], Record<string, number>]),
    ["cx-absent", ["usd", "input", "output", "cache_write", "cache_read", "total"], {}],
  ];
  for (const [session, absent, present] of all) {
    await openRun(page, app, session);
    const money = node(page, session).getByTestId("node-own-usd");
    await expect(money, session).toContainText("sem dado");
    expect(numbers(await money.innerText()), session).toEqual([]);
    await expect(page.getByTestId("graph-total"), session).toHaveCount(0);
    const own = (await openCard(page, node(page, session))).getByTestId("card-own");
    // cada campo ausente, no seu elemento, no cartão e na aba Tokens do detalhe; o elemento tem de existir
    const check = async (scope: Locator, where: string) => {
      // a aba Tokens tem entrada, saída, escrita e leitura de cache e custo (pedido do dono, detalhe-c B-3): sem linhas de 5 min, 1 h e raciocínio
      for (const name of absent.filter((n) => !/_(short|long)$|^reasoning$/.test(n))) {
        const row = field(scope, name);
        await expect(row.first(), `${where}.${name}`).toBeVisible();
        for (const one of await row.all()) await expectAbsent(one, `${where}.${name}`);
      }
      for (const [name, value] of Object.entries(present).filter(([n]) => !/_(short|long)$|^reasoning$/.test(n))) {
        await expect(field(scope, name).first(), `${where}.${name}`).toBeVisible();
        for (const one of await field(scope, name).all()) await expectTokens(one, value, `${where}.${name}`);
      }
    };
    const inCard = absent.filter((n) => !/_(short|long)$|^reasoning$/.test(n));
    for (const name of inCard) {
      await expectAbsent(field(own, name), `${session}.${name}`);
    }
    for (const [name, value] of Object.entries(present).filter(([n]) => !/_(short|long)$/.test(n))) await expectTokens(field(own, name), value, `${session}.${name}`);
    await filled(page, `${session} cartão`, 9);
    await page.keyboard.press("Escape");
    await node(page, session).click();
    const panel = await openDetailTab(page, "tokens");
    await check(panel, `${session} detalhe`);
    // linha do tempo e tabela mostram as mesmas categorias: zero legítimo é "0", ausente é "sem dado"
    // a faixa da linha do tempo mostra duração, equivalente e tokens uma vez (dono, linha-r1 B-4): sem categorias
    for (const tab of ["tab-linha", "tab-tabela"]) {
      const shownFields = (n: string) => tab === "tab-tabela" || n === "usd" || n === "total";
      await openRun(page, app, session);
      await page.getByTestId(tab).click();
      const view = await panelOf(page, tab);
      for (const name of inCard.filter(shownFields)) {
        await expect(field(view, name).first(), `${session} ${tab}.${name}`).toBeVisible();
        for (const one of await field(view, name).all()) await expectAbsent(one, `${session} ${tab}.${name}`);
      }
      for (const [name, value] of Object.entries(present).filter(([n]) => !/_(short|long)$/.test(n) && shownFields(n))) {
        await expect(field(view, name).first(), `${session} ${tab}.${name}`).toBeVisible();
        for (const one of await field(view, name).all()) await expectTokens(one, value, `${session} ${tab}.${name}`);
      }
    }
  }
});
