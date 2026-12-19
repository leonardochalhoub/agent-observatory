// F6f ingest-escopo: cada KPI da Ingestão diz o escopo, o zero é muted e explicado, e sem problemas o vazio tem ✓.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const IDS = ["kpi-arquivos", "kpi-linhas", "kpi-ignoradas", "kpi-ultima"];

async function ingestao(page: Page, patch: Record<string, unknown>) {
  await page.route(/\/api\/ingest/, async (route) => {
    const body = await (await route.fetch()).json();
    await route.fulfill({ json: { ...body, ...patch } }).catch(() => {});
  });
}

test("IE-1: todo rótulo de KPI da Ingestão diz o escopo: 'nesta leitura' ou 'no total'", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/ingestao"));
  await expect(page.getByTestId("kpi-ultima")).toBeVisible();
  const sem = await page.evaluate((ids) =>
    ids.flatMap((id) => {
      const t = (document.querySelector(`[data-testid="${id}"] h3`)?.textContent ?? "").toLowerCase();
      return /nesta leitura|no total/.test(t) ? [] : [`${id}: "${t}"`];
    }), IDS);
  expect(sem).toEqual([]);
});

test("IE-2: KPI de valor 0 aparece em muted e com explicação (visível ou no title); o que não é zero segue em ink", async ({ page, start }) => {
  const app = await start();
  await ingestao(page, { files: 12, linesRead: 0, ignored: 0, issues: [] });
  await page.goto(app.url("/ingestao"));
  await expect(page.getByTestId("kpi-linhas")).toBeVisible();
  const r = await page.evaluate(() => {
    const cor = (v: string) => { const e = document.createElement("i"); e.style.color = `var(${v})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };
    const dado = (id: string) => {
      const c = document.querySelector(`[data-testid="${id}"]`)!;
      const dd = c.querySelector("dd")!;
      const resto = (c.textContent ?? "").replace(/\s+/g, " ");
      return { cor: getComputedStyle(dd).color, title: (c.getAttribute("title") ?? "") + (dd.getAttribute("title") ?? ""), texto: resto };
    };
    return { muted: cor("--color-muted"), ink: cor("--color-ink"), arquivos: dado("kpi-arquivos"), linhas: dado("kpi-linhas"), ignoradas: dado("kpi-ignoradas") };
  });
  for (const k of ["linhas", "ignoradas"] as const) {
    expect(r[k].cor, `${k} em muted`).toBe(r.muted);
    expect(r[k].title.length > 15 || r[k].texto.length > 60, `${k} com explicação`).toBe(true);
  }
  expect((r.linhas.title + r.linhas.texto).toLowerCase()).toContain("nada novo desde a última");
  expect(r.arquivos.cor, "arquivos (12) fica em ink").toBe(r.ink);
});

test("IE-3: sem problemas aparece o estado vazio com ✓ e nenhuma tabela", async ({ page, start }) => {
  const app = await start();
  await ingestao(page, { ignored: 0, issues: [] });
  await page.goto(app.url("/ingestao"));
  const cartao = page.getByTestId("ingest-problemas");
  const vazio = cartao.getByTestId("estado");
  await expect(vazio).toBeVisible();
  await expect(vazio).toHaveAttribute("data-tipo", "vazio");
  await expect(vazio).toContainText("✓ Nenhum problema na última leitura");
  await expect(cartao.locator("table")).toHaveCount(0);
});

test("IE-4 (guarda): com problemas a tabela segue igual (3 colunas, 30 linhas à vista e o resto recolhido)", async ({ page, start }) => {
  const app = await start();
  const issues = Array.from({ length: 32 }, (_, i) => ({ path: `fx/a-${i + 1}.jsonl`, line: i + 1, reason: `linha ${i + 1} inválida` }));
  await ingestao(page, { ignored: 32, issues });
  await page.goto(app.url("/ingestao"));
  const cartao = page.getByTestId("ingest-problemas");
  await expect(cartao.locator("table thead th")).toHaveText(["Arquivo", "Linha", "Motivo"]);
  await expect(cartao.locator("table").first().locator("tbody tr")).toHaveCount(30);
  await expect(cartao.locator("details summary")).toHaveText("Mais 2 itens");
  await expect(cartao.getByTestId("estado")).toHaveCount(0);
});
