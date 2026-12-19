// F7a passos-raiz-grupo: a raiz dos Passos com mais de 10 filhos diretos vira um grupo recolhido (N passos, duração e equivalente na linha);
// aberta, mostra 30 por vez; com 10 filhos diretos ou menos, ou com filtro ativo, o comportamento é o da F6h.
import type { Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, usd } from "./app";
import { abrirGrupos } from "./grupos";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
function prepare(dir: string) {
  const b = { sessionId: "praiz", timestamp: at(0), cwd: "/r", uuid: "q0", isSidechain: false };
  mkdirSync(join(dir, "claude", "p"), { recursive: true });
  writeFileSync(join(dir, "claude", "p", "praiz.jsonl"), JSON.stringify({ ...b, type: "user", message: { role: "user", content: "vai" } }) + "\n");
}

const passo = (id: string, depth: number, kind: string, extra: object = {}) => ({ id, depth, kind, name: `${kind} ${id}`, startMs: null, durationMs: 1500, status: "ok", ...extra });
const modelo = (id: string, depth: number, nano = 1.5e9) => passo(id, depth, "modelo", { tokens: 100, nanoUsd: nano });
const raiz = passo("r", 0, "agente", { run: 1, durationMs: 60000 });
// 42 filhos diretos (> 10): 8 modelos, 3 ferramentas, 1 agente com 2 modelos abaixo e mais 30 ferramentas
const MUITOS = [
  raiz,
  ...Array.from({ length: 8 }, (_, i) => modelo(`m${i}`, 1)),
  ...Array.from({ length: 3 }, (_, i) => passo(`f${i}`, 1, "ferramenta")),
  passo("g", 1, "agente", { run: 2 }),
  modelo("g1", 2, 2e9),
  modelo("g2", 2, 2e9),
  ...Array.from({ length: 30 }, (_, i) => passo(`x${i}`, 1, "ferramenta", { status: i === 7 ? "erro" : "ok" })),
];
const SOMA_NANO = 8 * 1.5e9 + 2 * 2e9;
// 10 filhos diretos: a raiz não é grupo
const POUCOS = [raiz, ...Array.from({ length: 10 }, (_, i) => modelo(`m${i}`, 1))];
// 15 filhos diretos, cada um com poucos passos abaixo
const QUINZE = [raiz, ...Array.from({ length: 15 }, (_, i) => modelo(`m${i}`, 1))];

async function abre(page: Page, app: any, spans: unknown[], w = 1440) {
  await page.setViewportSize({ width: w, height: 900 });
  const id = app.runId("praiz");
  await page.route(`**/api/runs/${id}/spans`, async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({ json: { ...data, spans } });
  });
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByRole("table", { name: "Passos da execução" })).toBeVisible();
  await page.mouse.move(0, 0);
}
const btnRaiz = (page: Page) => page.locator('tr[data-span-id="r"] .grupo-btn');

test("RG-1: com mais de 10 filhos diretos a raiz vem como grupo recolhido: 1 linha, aria-expanded=false e o total de passos no botão", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, MUITOS);
  await expect(page.getByTestId("span")).toHaveCount(1);
  await expect(btnRaiz(page)).toHaveAttribute("aria-expanded", "false");
  await expect(btnRaiz(page)).toContainText(`${MUITOS.length - 1} passos`);
  await expect(page.getByTestId("passos-contador")).toContainText("mostrando 1 de 1");
  const alto = await page.locator("table.passos").evaluate((e) => e.getBoundingClientRect().height);
  expect(alto, `tabela ${alto}`).toBeLessThanOrEqual(700);
});

test("RG-2: o resumo da raiz bate com a soma dos filhos: duração da raiz e equivalente somado dos modelos de baixo", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, MUITOS);
  const l = page.locator('tr[data-span-id="r"]');
  await expect(l.locator('td[data-coluna="duracao"]')).toContainText("1 min");
  await expect(l.locator('td[data-coluna="equivalente"]')).toHaveText(usd(SOMA_NANO));
});

test("RG-3: aberta, a raiz mostra 30 por vez: 30 linhas, 'Mostrar mais N' soma o resto e o contador acompanha", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, MUITOS);
  await btnRaiz(page).click();
  await expect(btnRaiz(page)).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("span")).toHaveCount(30);
  await expect(page.getByTestId("passos-contador")).toContainText(`mostrando 30 de ${MUITOS.length - 2}`); // o grupo g segue recolhido: 2 passos fora
  const mais = page.getByRole("button", { name: /^Mostrar mais/ });
  await mais.click();
  await expect(page.getByTestId("span")).toHaveCount(MUITOS.length - 2);
});

test("RG-4: com 10 filhos diretos ou menos nada muda: a raiz não é grupo e as linhas aparecem", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, POUCOS);
  await expect(btnRaiz(page)).toHaveCount(0);
  await expect(page.getByTestId("span")).toHaveCount(POUCOS.length);
});

test("RG-5: com filtro ativo (Só erros ou Tipo de passo) a raiz vem aberta e o botão fica desabilitado", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, MUITOS);
  await page.getByLabel("Só erros").check();
  await expect(btnRaiz(page)).toBeDisabled();
  await expect(btnRaiz(page)).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator('tr[data-span-id="x7"]')).toBeVisible();
  await page.getByLabel("Só erros").uncheck();
  await expect(btnRaiz(page)).toBeEnabled();
  await expect(btnRaiz(page)).toHaveAttribute("aria-expanded", "false");
  await page.getByLabel("Tipo de passo").selectOption("agente");
  await expect(btnRaiz(page)).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator('tr[data-span-id="g"]')).toBeVisible();
});

test("RG-6: nenhum passo some: abrindo a raiz e os grupos aparecem todos, com a mesma ordem da API", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app, MUITOS);
  await abrirGrupos(page);
  expect(await page.getByTestId("span").evaluateAll((l) => l.map((e) => e.getAttribute("data-span-id")))).toEqual(MUITOS.map((s: any) => s.id));
});

test("RG-7: com 15 filhos diretos a raiz recolhida mede até 700 px a 1440 e a 390, sem rolagem horizontal", async ({ page, start }) => {
  const app = await start({ prepare });
  for (const w of [1440, 390]) {
    await abre(page, app, QUINZE, w);
    await expect(btnRaiz(page)).toHaveAttribute("aria-expanded", "false");
    const r = await page.evaluate(() => ({ alto: document.querySelector("table.passos")!.getBoundingClientRect().height, sw: document.documentElement.scrollWidth, iw: innerWidth }));
    expect(r.alto, `tabela a ${w}`).toBeLessThanOrEqual(700);
    expect(r.sw).toBeLessThanOrEqual(r.iw);
  }
});
