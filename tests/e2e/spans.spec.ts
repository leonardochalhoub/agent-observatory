import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { abrirRaiz, mostrarTudo } from "./grupos";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
/** Uma execução sintética com 40 ferramentas, para passar do corte de 30. */
function prepare(dir: string) {
  const base = (s: number) => ({ sessionId: "muitos", timestamp: at(s), cwd: "/r", uuid: `m${s}`, isSidechain: false });
  const rows: unknown[] = [{ ...base(0), type: "user", message: { role: "user", content: "vai" } }];
  for (let i = 0; i < 40; i++) {
    rows.push({ ...base(2 * i + 1), type: "assistant", message: { id: `id${i}`, role: "assistant", model: "claude-x", content: [{ type: "tool_use", id: `t${i}`, name: "Bash", input: {} }], usage: { input_tokens: 1, output_tokens: 1 } } });
    rows.push({ ...base(2 * i + 2), type: "user", message: { role: "user", content: [{ type: "tool_result", tool_use_id: `t${i}`, content: "ok", is_error: i === 0 }] } });
  }
  mkdirSync(join(dir, "claude", "p"), { recursive: true });
  writeFileSync(join(dir, "claude", "p", "muitos.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
}

test("a lista Passos sob o grafo mostra os mesmos passos da API, 30 à vista e o resto recolhido", async ({ page, start }) => {
  const app = await start({ prepare });
  const id = app.runId("muitos");
  const { spans, total } = await app.json(`/api/runs/${id}/spans`);
  expect(spans).toHaveLength(81); // raiz, 40 chamadas de modelo e 40 ferramentas
  const models = spans.filter((s: any) => s.kind === "modelo");
  expect(models).toHaveLength(40);
  const sum = (key: string) => models.reduce((t: number | null, s: any) => (s[key] === null ? t : (t ?? 0) + s[key]), null);
  expect([sum("tokens"), sum("nanoUsd")]).toEqual([total.tokens.total, total.nanoUsd]);
  expect(total).toEqual((await app.json(`/api/runs/${id}/tree`)).total);
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByRole("heading", { name: "Passos" })).toBeVisible();
  const items = page.getByTestId("span");
  await expect(items).toHaveCount(1); // F7a: a raiz tem 80 filhos diretos e vem recolhida
  await abrirRaiz(page);
  await expect(items).toHaveCount(30); // 30 à vista; o resto vem com "Mostrar mais"
  await expect(page.getByTestId("spans-total")).toContainText("80 tokens");
  expect(await items.evaluateAll((els) => els.map((e) => [e.getAttribute("data-span-id"), e.getAttribute("data-depth")]))).toEqual(spans.slice(0, 30).map((s: any) => [s.id, String(s.depth)]));
  await expect(items.filter({ visible: true })).toHaveCount(30);
  await expect(items.filter({ hasText: /^modelo/ }).first().locator('td[data-coluna="nome"]')).toContainText("(inferida)");
  await expect(items.filter({ hasText: /^modelo/ }).first().locator('td[data-coluna="tokens"]')).toHaveText("2");
  const bash0 = items.filter({ hasText: "Bash" }).nth(0);
  await expect(bash0.locator('td[data-coluna="nome"]')).toContainText("Bash · erro");
  await expect(bash0.locator('td[data-coluna="duracao"]')).toHaveText("1 s erro"); // o trilho do erro também diz "erro" (F6h)
  await expect(items.filter({ hasText: "Bash" }).nth(1).locator('td[data-coluna="nome"]')).toContainText("ok");
  // F7a: o "status não registrado" sai da linha e fica no detalhe
  await expect(items.nth(0)).not.toContainText("status não registrado");
  await items.nth(0).locator('td[data-coluna="tipo"]').click();
  await expect(page.getByTestId("span-detalhe").first()).toContainText("status não registrado");
  await items.nth(0).locator('td[data-coluna="tipo"]').click();
  await mostrarTudo(page);
  await expect(items).toHaveCount(81);
  expect(await items.evaluateAll((els) => els.map((e) => [e.getAttribute("data-span-id"), e.getAttribute("data-depth")]))).toEqual(spans.map((s: any) => [s.id, String(s.depth)]));
});

test("rota de passos: id inválido é 400 e inexistente é 404, como a da árvore", async ({ start }) => {
  const app = await start();
  for (const path of ["x", "999999"]) {
    const [a, b] = await Promise.all(["spans", "tree"].map((r) => fetch(app.url(`/api/runs/${path}/${r}`))));
    expect(a!.status).toBe(b!.status);
    expect(a!.ok).toBe(false);
  }
});

test("filtro por tipo e só erros mantém os ancestrais e não muda o total", async ({ page, start }) => {
  const app = await start({ prepare });
  await page.goto(app.url(`/?run=${app.runId("muitos")}`));
  const items = page.getByTestId("span");
  await mostrarTudo(page);
  await expect(items).toHaveCount(81);
  const total = await page.getByTestId("spans-total").textContent();
  await page.getByLabel("Só erros").check();
  await expect(items).toHaveCount(2);
  await expect(items.nth(0).locator('td[data-coluna="tipo"]')).toHaveText("agente");
  await expect(items.nth(1).locator('td[data-coluna="nome"]')).toContainText("erro");
  await page.getByLabel("Tipo de passo").selectOption("modelo");
  await expect(items).toHaveCount(0);
  await expect(page.getByText("Nenhum passo com este filtro.")).toBeVisible();
  await page.getByLabel("Só erros").uncheck();
  await expect(items).toHaveCount(30); // 30 à vista de 41 (modelo mostra o resto)
  await expect(page.getByTestId("passos-contador")).toHaveText("mostrando 30 de 41");
  await mostrarTudo(page);
  await expect(items).toHaveCount(41);
  await expect(page.getByTestId("spans-total")).toHaveText(total!);
});

test("ferramenta, agente e modelo abrem entrada e saída da API", async ({ page, start }) => {
  const app = await start({ prepare });
  const id = app.runId("muitos");
  const { spans } = await app.json(`/api/runs/${id}/spans`);
  const tool = spans.find((s: any) => s.kind === "ferramenta");
  const detail = await app.json(`/api/runs/${id}/spans/${tool.id}`);
  expect([detail.input.text, detail.output.text]).toEqual(["{}", "ok"]);
  for (const [path, status] of [[`${id}/spans/a999999`, 404], [`${id}/spans/f999999`, 404], [`999999/spans/${tool.id}`, 404], [`x/spans/${tool.id}`, 400]] as const)
    expect((await fetch(app.url(`/api/runs/${path}`))).status, path).toBe(status);
  await page.goto(app.url(`/?run=${id}`));
  await mostrarTudo(page);
  await expect(page.getByTestId("span")).toHaveCount(81);
  for (const [step, texts] of [[spans.find((s: any) => s.kind === "agente"), ["vai", "não registrada"]], [spans.find((s: any) => s.kind === "modelo"), ["vai", "Bash {}"]]] as const) {
    const li = page.locator(`[data-span-id="${step.id}"]`);
    await li.click();
    await expect(page.getByTestId("span-input")).toHaveText(texts[0]);
    await expect(page.getByTestId("span-output")).toHaveText(texts[1]);
    await li.click();
  }
  const item = page.locator(`[data-span-id="${tool.id}"]`);
  await expect(item).toHaveAttribute("aria-expanded", "false");
  await item.click();
  await expect(item).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("span-input")).toHaveText("{}");
  await expect(page.getByTestId("span-output")).toHaveText("ok");
  await item.click();
  await expect(page.getByTestId("span-input")).toHaveCount(0);
});

// F6g: as barras saem da lista (a tabela tem só texto); o trilho de duração com a mesma proporção volta na F6h. Aqui fica a guarda: nenhuma barra, e o filtro não muda os passos.
test("a lista de Passos não tem barras nem trilhos; o filtro Só erros continua mostrando o passo com erro", async ({ page, start }) => {
  const app = await start({ prepare });
  const id = app.runId("muitos");
  await page.goto(app.url(`/?run=${id}`));
  await mostrarTudo(page);
  await expect(page.getByTestId("span")).toHaveCount(81);
  await expect(page.getByTestId("span-bar")).toHaveCount(0);
  await expect(page.getByTestId("span-track")).toHaveCount(0);
  await page.getByLabel("Só erros").check();
  await expect(page.getByTestId("span")).toHaveCount(2);
  await expect(page.getByTestId("span-bar")).toHaveCount(0);
});
