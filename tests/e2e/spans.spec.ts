import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";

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
  const { spans } = await app.json(`/api/runs/${id}/spans`);
  expect(spans).toHaveLength(41);
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByRole("heading", { name: "Passos" })).toBeVisible();
  const items = page.getByTestId("span");
  await expect(items).toHaveCount(41);
  expect(await items.evaluateAll((els) => els.map((e) => [e.getAttribute("data-span-id"), e.getAttribute("data-depth")]))).toEqual(spans.map((s: any) => [s.id, String(s.depth)]));
  await expect(items.filter({ visible: true })).toHaveCount(30);
  await expect(items.nth(1)).toContainText("Bash · 1 s · erro");
  await expect(items.nth(2)).toContainText("ok");
  await expect(items.nth(0)).toContainText("status não registrado");
  await page.getByText("Mais 11 itens").click();
  await expect(items.filter({ visible: true })).toHaveCount(41);
});

test("rota de passos: id inválido é 400 e inexistente é 404, como a da árvore", async ({ start }) => {
  const app = await start();
  for (const path of ["x", "999999"]) {
    const [a, b] = await Promise.all(["spans", "tree"].map((r) => fetch(app.url(`/api/runs/${path}/${r}`))));
    expect(a!.status).toBe(b!.status);
    expect(a!.ok).toBe(false);
  }
});
