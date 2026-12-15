import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { expect, openRun, test } from "./app";

/** Clica no número e devolve os "arquivo:linha" da janela da fonte, já com o registro lido da fixture. */
async function sources(page: Page, dir: string, num: Locator) {
  await num.click();
  const panel = page.getByTestId("provenance");
  await expect(panel).toBeVisible();
  const files = (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith(".jsonl")).map((f) => join(dir, f));
  const refs = (await panel.locator("code").allInnerTexts()).map((t) => {
    const [, path, line] = /^(.*):(\d+)$/.exec(t.trim())!;
    const file = files.find((f) => f.endsWith(path!.replace(/^(…|\.\.\.|~)/, "")))!;
    return { file, line: Number(line), at: Date.parse(JSON.parse(readFileSync(file, "utf8").split("\n")[Number(line) - 1]!).timestamp) };
  });
  const rule = await panel.innerText();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  return { refs, rule };
}

const seconds = (text: string) => {
  const [, h, m, s] = /^(?:(\d+) h )?(?:(\d+) min ?)?(?:(\d+) s)?/.exec(text)!;
  return Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0);
};

async function solo(page: Page, start: any) {
  const app = await start();
  await openRun(page, app, "solo-main");
  return app;
}
const step = (page: Page, text: string | RegExp) => page.getByTestId("span").filter({ hasText: text }).first();

test("P1 os tokens de uma chamada apontam a linha dela", async ({ page, start }) => {
  const app = await solo(page, start);
  const num = step(page, "13.220 tokens").locator('[data-metric][data-field="total"]');
  await expect(num).toHaveText("13.220");
  const { refs } = await sources(page, app.dir, num);
  expect(refs.map((r) => r.line)).toEqual([7]);
});

test("P2 o equivalente de uma chamada aponta a mesma linha", async ({ page, start }) => {
  const app = await solo(page, start);
  const num = step(page, "13.220 tokens").locator('[data-metric][data-field="usd"]');
  await expect(num).toHaveText(/^≈ US\$ (<)?\d/);
  const { refs, rule } = await sources(page, app.dir, num);
  expect(refs.map((r) => r.line)).toEqual([7]);
  expect(rule).toContain("Regra: Equivalente em API (estimativa)");
});

for (const [caso, kind] of [["P3 a duração inferida da chamada aponta o evento anterior e a chamada", "modelo:"], ["P4 a duração da ferramenta aponta a chamada e o resultado", "ferramenta:"]] as const)
  test(caso, async ({ page, start }) => {
    const app = await solo(page, start);
    const num = step(page, kind).locator('[data-metric][data-field="duracao"]');
    const text = await num.innerText();
    const { refs } = await sources(page, app.dir, num);
    expect(refs).toHaveLength(2);
    expect(Math.abs(refs[1]!.at - refs[0]!.at) / 1000).toBe(seconds(text));
  });

test("P5 a duração do agente aponta o primeiro e o último registro dele", async ({ page, start }) => {
  const app = await solo(page, start);
  const num = step(page, "agente:").locator('[data-metric][data-field="duracao"]');
  await expect(num).toHaveText("1 min 55 s");
  const { refs } = await sources(page, app.dir, num);
  const at = refs.map((r) => r.at);
  expect((Math.max(...at) - Math.min(...at)) / 1000).toBe(115);
});

test("P6 o total das chamadas aponta as linhas de todas as chamadas", async ({ page, start }) => {
  const app = await solo(page, start);
  const num = page.getByTestId("spans-total").locator('[data-metric][data-field="total"]');
  const { refs } = await sources(page, app.dir, num);
  // a fonte traz só as linhas que sustentam algum valor: toda chamada tem a sua
  const ids = refs.map((r) => JSON.parse(readFileSync(r.file, "utf8").split("\n")[r.line - 1]!).message.id);
  expect([...new Set(ids)].sort()).toEqual(["msg_solo_1", "msg_solo_2", "msg_solo_3", "msg_solo_4"]);
});

test("P7 sem preço não há número para clicar", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("solo-main");
  await page.route(`**/api/runs/${id}/spans`, async (route) => {
    const data = await (await route.fetch()).json();
    for (const s of data.spans) if (s.kind === "modelo") s.nanoUsd = null;
    await route.fulfill({ json: data });
  });
  await openRun(page, app, "solo-main");
  await expect(step(page, "modelo:")).toContainText("equivalente não registrado");
  await expect(step(page, "modelo:").locator('[data-field="usd"]')).toHaveCount(0);
});

test("P8 pedido de fonte malformado é recusado", async ({ start }) => {
  const app = await start();
  for (const q of ["field=total&call=x", "field=duracao&step=z1", "field=duracao&step=m", "field=total&call=-1"])
    expect((await fetch(app.url(`/api/provenance?${q}`))).status, q).toBe(400);
});

test("P9 com handoff, a fonte do total traz só as execuções somadas nele", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "tree-bot-a");
  const num = page.getByTestId("spans-total").locator('[data-metric][data-field="total"]');
  const total = (await (await fetch(app.url(`/api/runs/${app.runId("tree-bot-a")}/spans`))).json()).total.tokens.total;
  const { refs } = await sources(page, app.dir, num);
  let soma = 0;
  const vistos = new Map<string, number>();
  for (const r of refs) {
    const m = JSON.parse(readFileSync(r.file, "utf8").split("\n")[r.line - 1]!).message;
    const u = m.usage;
    const t = u.input_tokens + u.output_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
    vistos.set(m.id, Math.max(t, vistos.get(m.id) ?? 0));
  }
  for (const t of vistos.values()) soma += t;
  await expect(num).toHaveText(total.toLocaleString("pt-BR"));
  expect(soma).toBe(total);
});

test("P10 chamada repetida: a duração do passo aponta a linha do horário da chamada", async ({ page, start }) => {
  const app = await start();
  await openRun(page, app, "dup-main");
  const num = step(page, "modelo:").locator('[data-metric][data-field="duracao"]');
  const text = await num.innerText();
  const { refs } = await sources(page, app.dir, num);
  expect(refs).toHaveLength(2);
  expect(Math.abs(refs[1]!.at - refs[0]!.at) / 1000).toBe(seconds(text));
});
