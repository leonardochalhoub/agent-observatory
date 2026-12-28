import type { Locator } from "@playwright/test";
import { detailTexts, expect, expectAbsent, expectTokens, field, node, openDetailTab, openRun, test } from "./app";

/** As linhas data-field do painel: têm de existir. */
async function rows(panel: Locator, name: string) {
  await expect(field(panel, name).first(), name).toBeVisible();
  return field(panel, name).all();
}

test("E-HISTUI o nó abre com abas, entrada, saída, ferramenta e modelo; o que a fonte não registrou é dito", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "solo-main");
  await node(page, "solo-main").click();
  const tabs = await detailTexts(page);
  for (const want of ["analise o arquivo sintético", "vou ler o arquivo", "resposta sintética msg_solo_2", "Read", "dados.txt", "conteúdo sintético do arquivo"])
    expect(tabs.io, want).toContain(want);
  expect(tabs.io, "thinking vazio").toContain("pensamento · texto omitido pelo provedor");
  // F79 parte 6: o modelo sai com o nome curto, em negrito; o técnico fica no title
  expect(tabs.tokens).toContain("Sonnet 5.5");
  const tokens = await openDetailTab(page, "tokens");
  for (const [name, value] of [["input", 100], ["output", 1000], ["cache_write", 7000], ["cache_read", 65000], ["total", 73100]] as const)
    for (const row of await rows(tokens, name)) await expectTokens(row, value, name);

  await openRun(page, app, "tree-main");
  await node(page, "agent-tree-w2").click();
  const w2 = await detailTexts(page);
  expect(w2.tokens).toContain("Sonnet 5.5");
  expect(w2.tokens, "tokens ausentes").toContain("sem dado");
  const absent = await openDetailTab(page, "tokens");
  for (const name of ["input", "output", "cache_write", "cache_read", "total"])
    for (const row of await rows(absent, name)) await expectAbsent(row, name);

  // F-CODEX
  await openRun(page, app, "codex-main");
  await node(page, "codex-main").click();
  const codex = await detailTexts(page);
  expect(codex.io).toContain("pedido sintético ao codex");
  expect(codex.tokens).toContain("gpt-6.3-astra");
  const panel = await openDetailTab(page, "tokens");
  for (const [name, value] of [["input", 1800], ["output", 350], ["cache_write", 300], ["cache_read", 3900], ["total", 6350]] as const)
    for (const row of await rows(panel, name)) await expectTokens(row, value, `codex ${name}`);
});
