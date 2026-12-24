// T-20261222-factory-no-painel: a factory da faixa vale no Dashboard, no Quadro e no FinOps.
// Factories inventadas (Factory Aurora e Factory Brisa) no arquivo gerado pelo teste; nada real. Servidor de produção (`npm run build` antes).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { cena, colunas } from "./dashboard-cena";

const LETRAS_64 = "a".repeat(64);
const faixaNome = (page: any) => page.getByTestId("faixa-nome");
const faixaSeta = (page: any) => page.getByTestId("faixa-seta");
const faixaTitulo = (page: any) => page.getByTestId("faixa-titulo");

function comFactories(start: any) {
  let arquivo = "";
  const env: Record<string, string> = {};
  return start({
    env,
    prepare: (dir: string) => {
      arquivo = join(dir, "factories.yaml");
      writeFileSync(arquivo, "- id: aurora\n  nome: Factory Aurora\n  resumo: Inventada.\n  repos: [f-tree]\n- id: brisa\n  nome: Factory Brisa\n  resumo: Inventada.\n  repos: [f-brisa]\n");
      env.OBS_FACTORIES = arquivo;
    },
  });
}

async function escolhe(page: any, id: string) {
  await faixaSeta(page).click();
  await page.locator(`[data-testid="faixa-lista"] [data-id="${id}"]`).click();
}

test("FP-1 o Dashboard cabe em 1272 × 649, com todas e com uma factory (A-3)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/"));
  const altura = () => page.evaluate(() => document.documentElement.scrollHeight);
  // altura da página igual à janela: nada rola para baixo
  expect(await altura(), "com todas").toBe(649);
  await escolhe(page, "aurora");
  expect(await altura(), "com uma factory").toBe(649);
});

test("FP-2 escolher no Dashboard não pede /api/dashboard nem /api/quadro de novo (B-1)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.goto(app.url("/"));
  await expect(faixaNome(page)).toContainText("Todas as factories");
  const pedidos: string[] = [];
  page.on("request", (r: any) => { if (/\/api\/(dashboard|quadro)/.test(r.url())) pedidos.push(r.url()); });
  await escolhe(page, "brisa");
  await expect(faixaNome(page)).toContainText("Factory Brisa");
  // o pedido de antes já chegou; a troca não gera outro
  expect(pedidos, "pedidos depois da escolha").toEqual([]);
});

test("FP-3 factory sem nada no Dashboard: a frase com o nome e o botão Todas as factories (B-5)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.goto(app.url("/"));
  await escolhe(page, "brisa");
  // sem tarefa e sem execução no banco da prova, a Brisa aparece vazia
  await expect(page.getByText("A factory «Brisa» ainda não tem tarefas.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Todas as factories" })).toBeVisible();
});

test("FP-5 FinOps: a tela guarda o antigo com aria-busy até o novo chegar, e a troca rápida mostra só a última (B-8, B-12)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.goto(app.url("/finops"));
  await expect(faixaTitulo(page)).toHaveText("FinOps");
  // segura a resposta: o conteúdo antigo fica marcado sem limite de tempo
  await page.route("**/api/finops*", () => {});
  await escolhe(page, "aurora");
  await expect(page.locator('[aria-busy="true"]').first()).toBeVisible();
  await escolhe(page, "brisa");
  await expect(faixaNome(page)).toContainText("Factory Brisa");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
});

test("FP-6 entrada: factory malformada é ignorada; desconhecida diz o id e oferece Todas as factories (G)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.goto(app.url(`/finops?factory=${LETRAS_64}`));
  await expect(faixaNome(page)).toContainText("Todas as factories");
  await page.goto(app.url("/?factory=zzz-nao-existe"));
  await expect(page.getByText(/zzz-nao-existe/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Todas as factories" })).toBeVisible();
});

test("FP-7 legado: /finops?factory=brisa abre com o título na faixa e sem h1 da página (B-11)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.goto(app.url("/finops?factory=brisa"));
  await expect(faixaNome(page)).toContainText("Factory Brisa");
  await expect(faixaTitulo(page)).toHaveText("FinOps");
  await expect(page.locator("main h1")).toHaveCount(0);
});

test("FP-8 a linha do título do quadro tem 28 px com a conexão em espera, e a conta de cada coluna já nasce igual à de depois (B-13)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.setViewportSize({ width: 1248, height: 790 });
  await cena(page);
  // segura /api/stream por 1,5 s: a linha mostra "reconectando…" e, sem o CSS, cresce de 28 para 52 px
  await page.route("**/api/stream*", async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.abort();
  });
  await page.goto(app.url("/"));
  const cab = await page.locator(".quadro-cab").evaluate((e) => Math.round(e.getBoundingClientRect().height));
  expect(cab, "altura da linha do título (B-13)").toBe(28);
  // a contagem por coluna já é a de depois: cinco colunas, com o total da cena (colunas() tem 2,3,3,0,4 cartões)
  const esperado = Object.values(colunas()).map((c) => c.length);
  await expect(page.locator('[data-testid="coluna-total"]')).toHaveCount(5);
  const contas = await page.locator('[data-testid="coluna-total"]').evaluate((els) => els.map((e) => parseInt(e.childNodes[0]?.textContent ?? "", 10)));
  expect(contas, "conta por coluna no primeiro instante").toEqual(esperado);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});
