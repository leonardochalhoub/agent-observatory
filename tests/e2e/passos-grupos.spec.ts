// F6h passos-grupos: cada agente filho com passos vira linha de grupo, recolhida por padrão, com "N passos" e o resumo (duração e equivalente) na própria linha.
import type { Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { abrirGrupos } from "./grupos";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
function prepare(dir: string) {
  const b = { sessionId: "grupos", timestamp: at(0), cwd: "/r", uuid: "g0", isSidechain: false };
  mkdirSync(join(dir, "claude", "p"), { recursive: true });
  writeFileSync(join(dir, "claude", "p", "grupos.jsonl"), JSON.stringify({ ...b, type: "user", message: { role: "user", content: "vai" } }) + "\n");
}

const passo = (id: string, depth: number, kind: string, extra: object = {}) => ({ id, depth, kind, name: `${kind} ${id}`, startMs: null, durationMs: 1000, status: "ok", ...extra });
const modelo = (id: string, depth: number, nano: number | null, extra: object = {}) => passo(id, depth, "modelo", { tokens: 7, nanoUsd: nano, ...extra });
// raiz; grupo g1 (agente filho, 4 passos: dois modelos de 1 e 2, uma ferramenta com erro, e o neto g2 com 1 modelo); grupo g3 (1 passo); agente sem filhos; dois modelos da raiz (3 e 0,5)
const SPANS = [
  passo("r", 0, "agente", { durationMs: 60000, run: 1 }),
  passo("g1", 1, "agente", { durationMs: 12000, run: 2 }),
  modelo("g1m1", 2, 1e9),
  modelo("g1m2", 2, 2e9),
  passo("g1f", 2, "ferramenta", { status: "erro" }),
  passo("g2", 2, "agente", { durationMs: 3000, run: 3 }),
  modelo("g2m", 3, 4e9),
  passo("g3", 1, "agente", { durationMs: 2000, run: 4 }),
  modelo("g3m", 2, 5e9),
  passo("g4", 1, "agente", { durationMs: 1000, run: 5 }),
  modelo("rm1", 1, 3e9),
  modelo("rm2", 1, 5e8),
];
// grupo g1: 5 passos filhos (g1m1, g1m2, g1f, g2, g2m); equivalente 1 + 2 + 4 = 7; g2: 1 passo, equivalente 4; g3: 1 passo
const linhas = (page: Page) => page.getByTestId("span");
const botao = (page: Page, id: string) => page.locator(`tr[data-span-id="${id}"] .grupo-btn`);

async function abre(page: Page, app: any, w = 1440, spans: unknown[] = SPANS) {
  await page.setViewportSize({ width: w, height: 900 });
  const id = app.runId("grupos");
  await page.route(`**/api/runs/${id}/spans`, async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({ json: { ...data, spans } });
  });
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByRole("table", { name: "Passos da execução" }).first()).toBeVisible();
  await page.mouse.move(0, 0);
}

test("PG-1: os grupos vêm recolhidos: só as linhas do nível de cima, com o botão 'N passos' e os filhos fora do DOM", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app);
  const ids = await linhas(page).evaluateAll((l) => l.map((e) => e.getAttribute("data-span-id")));
  expect(ids).toEqual(["r", "g1", "g3", "g4", "rm1", "rm2"]);
  await expect(botao(page, "g1")).toHaveText(/5 passos/);
  await expect(botao(page, "g1")).toHaveAttribute("aria-expanded", "false");
  await expect(botao(page, "g3")).toHaveText(/1 passo$/);
  // raiz e agente sem filhos não têm botão
  await expect(botao(page, "r")).toHaveCount(0);
  await expect(botao(page, "g4")).toHaveCount(0);
  expect(await page.locator('tr[data-span-id="g1m1"], tr[data-span-id="g2"]').count()).toBe(0);
});

test("PG-2: o resumo do grupo bate com a soma dos filhos: contagem, duração do agente e equivalente", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app);
  const g1 = linhas(page).and(page.locator('[data-span-id="g1"]'));
  await expect(g1.locator('td[data-coluna="duracao"]')).toHaveText("12 s");
  // o equivalente do grupo é a soma dos modelos de baixo (1 + 2 + 4 = 7): o mesmo texto de um modelo avulso de 7 não existe; compara com o formato dos avulsos
  const soma = await g1.locator('td[data-coluna="equivalente"]').innerText();
  expect(soma).toMatch(/^≈ US\$ 7,00$/);
  expect(await linhas(page).and(page.locator('[data-span-id="rm1"]')).locator('td[data-coluna="equivalente"]').innerText()).toMatch(/^≈ US\$ 3,00$/);
  const g3 = linhas(page).and(page.locator('[data-span-id="g3"]'));
  await expect(g3.locator('td[data-coluna="equivalente"]')).toHaveText(/^≈ US\$ 5,00$/);
  // sem filho de modelo ou sem grupo, o equivalente do agente fica vazio
  await expect(linhas(page).and(page.locator('[data-span-id="g4"]')).locator('td[data-coluna="equivalente"]')).toHaveText("");
});

test("PG-3: o botão alterna com clique, Enter e Espaço; a linha do grupo continua abrindo o detalhe do agente", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app);
  const b = botao(page, "g1");
  await expect(b).toBeVisible();
  await b.click();
  await expect(b).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator('tr[data-span-id="g1m1"]')).toBeVisible();
  await expect(page.locator('tr[data-span-id="g2"]')).toBeVisible(); // o neto vem recolhido
  await expect(page.locator('tr[data-span-id="g2m"]')).toHaveCount(0);
  await expect(page.getByTestId("span-detalhe")).toHaveCount(0); // o botão não abre o detalhe
  await b.focus();
  await page.keyboard.press("Enter");
  await expect(b).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator('tr[data-span-id="g1m1"]')).toHaveCount(0);
  await page.keyboard.press("Space");
  await expect(b).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Space");
  await expect(b).toHaveAttribute("aria-expanded", "false");
  // a linha (fora do botão) abre o detalhe do agente e não mexe no grupo
  await page.locator('tr[data-span-id="g1"] td[data-coluna="tipo"]').click();
  await expect(page.locator('tr[data-span-id="g1"]')).toHaveAttribute("aria-current", "true");
  await expect(b).toHaveAttribute("aria-expanded", "false");
});

test("PG-4: abrindo todos os grupos, todo passo da API está na tabela, na ordem, com os mesmos números", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app);
  await abrirGrupos(page);
  const ids = await linhas(page).evaluateAll((l) => l.map((e) => e.getAttribute("data-span-id")));
  expect(ids).toEqual(SPANS.map((s) => s.id));
  await expect(linhas(page).and(page.locator('[data-span-id="g2m"]')).locator('td[data-coluna="tokens"]')).toHaveText("7");
  // g2m é a única chamada do g2 (o valor está no cartão): fica vazio; g1m2 é uma de duas e mostra o valor
  await expect(linhas(page).and(page.locator('[data-span-id="g1m2"]')).locator('td[data-coluna="equivalente"]')).toHaveText(/^≈ US\$ 2,00$/);
  await expect(botao(page, "g1")).toHaveAttribute("aria-expanded", "true");
});

test("PG-5: com filtro ativo os grupos ficam abertos e o resultado não some; o recuo é de 16 px por nível, até 2", async ({ page, start }) => {
  const app = await start({ prepare });
  await abre(page, app);
  await page.getByLabel("Só erros").check();
  await expect(linhas(page).and(page.locator('[data-span-id="g1f"]'))).toHaveCount(1);
  await expect(botao(page, "g1")).toHaveAttribute("aria-expanded", "true");
  await expect(botao(page, "g1")).toBeDisabled();
  await page.getByLabel("Só erros").uncheck();
  await expect(linhas(page)).toHaveCount(6);
  await expect(botao(page, "g1")).toHaveAttribute("aria-expanded", "false");
  await abrirGrupos(page);
  const pl = await page.evaluate(() => [...document.querySelectorAll("[data-testid=span]")].map((e) => parseFloat(getComputedStyle(e.querySelector('td[data-coluna="nome"]')!).paddingLeft)));
  const depth = await linhas(page).evaluateAll((l) => l.map((e) => Number(e.getAttribute("data-depth"))));
  expect(pl).toEqual(depth.map((d) => 8 + Math.min(d, 2) * 16));
});
