// F7c trilho-zero: o critério do trilho é o texto mostrado: duração "0 s" (inclusive arredondada de menos de 500 ms) não tem trilho no DOM; de "1 s" para cima mantém o trilho de 4 px.
import type { Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { abrirRaiz, mostrarTudo } from "./grupos";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
function prepare(dir: string) {
  const b = { sessionId: "tz", timestamp: at(0), cwd: "/r", uuid: "z0", isSidechain: false };
  mkdirSync(join(dir, "claude", "p"), { recursive: true });
  writeFileSync(join(dir, "claude", "p", "tz.jsonl"), JSON.stringify({ ...b, type: "user", message: { role: "user", content: "vai" } }) + "\n");
}
const passo = (id: string, ms: number | null) => ({ id, depth: 1, kind: "ferramenta", name: `ferramenta ${id}`, startMs: null, durationMs: ms, status: "ok" });
// 0 ms, 1 ms e 499 ms mostram "0 s"; 500 ms mostra "1 s"; 3 s e 4 s mostram o valor
const LISTA = [{ ...passo("r", 60000), depth: 0, kind: "agente", run: 1 }, passo("z0", 0), passo("z1", 1), passo("z499", 499), passo("u500", 500), passo("t3", 3000), passo("t4", 4000)];

async function abre(page: Page, app: any, spans: unknown[], w = 1440) {
  await page.setViewportSize({ width: w, height: 900 });
  const id = app.runId("tz");
  await page.route(`**/api/runs/${id}/spans`, async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({ json: { ...data, spans } });
  });
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByRole("table", { name: "Passos da execução" })).toBeVisible();
  await abrirRaiz(page);
  await page.mouse.move(0, 0);
}
const celula = (page: Page, id: string) => page.locator(`tr[data-span-id="${id}"] td[data-coluna="duracao"]`);

test("TZ-1: duração mostrada como 0 s (0, 1 e 499 ms) não tem trilho no DOM", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, LISTA);
  for (const id of ["z0", "z1", "z499"]) {
    await expect(celula(page, id), id).toContainText("0 s");
    await expect(celula(page, id).locator(".trilho"), `trilho de ${id}`).toHaveCount(0);
  }
});

test("TZ-2: de 1 s para cima (inclusive 500 ms, que a tela mostra como 1 s) o trilho segue com 4 px", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, LISTA);
  for (const id of ["u500", "t3", "t4"]) {
    await expect(celula(page, id).locator(".trilho"), `trilho de ${id}`).toHaveCount(1);
    expect((await celula(page, id).locator(".trilho").boundingBox())!.height, id).toBe(4);
  }
  await expect(celula(page, "u500")).toContainText("1 s");
});

test("TZ-3: na execução da fixture, nenhuma linha cujo texto de duração é 0 s tem trilho, e as outras com duração têm", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(app.url(`/?run=${app.runId("sup-main")}`));
  await expect(page.getByRole("table", { name: "Passos da execução" })).toBeVisible();
  await mostrarTudo(page);
  const linhas = await page.evaluate(() =>
    [...document.querySelectorAll('.passos tr[data-span-id] td[data-coluna="duracao"]')].map((td) => ({ texto: (td.textContent ?? "").trim(), trilhos: td.querySelectorAll(".trilho").length })),
  );
  expect(linhas.length, "a fixture tem linhas com duração").toBeGreaterThan(0);
  const zero = linhas.filter((l) => /^0 s\b/.test(l.texto));
  const comTrilho = zero.filter((l) => l.trilhos > 0);
  expect(comTrilho, "linhas de 0 s com trilho").toEqual([]);
  const medidas = linhas.filter((l) => /\d/.test(l.texto) && !/^0 s\b/.test(l.texto));
  expect(medidas.filter((l) => l.trilhos !== 1).map((l) => l.texto), "linhas com duração ≥ 1 s sem trilho").toEqual([]);
});
