// T-20261222-factory-no-painel: a factory da faixa vale no Dashboard, no Quadro e no FinOps.
// Factories inventadas (Factory Aurora e Factory Brisa) no arquivo gerado pelo teste; nada real. Servidor de produção (`npm run build` antes).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "./app";
import { cena, colunas, dashboardFalso, quadroFalso } from "./dashboard-cena";

const LETRAS_65 = "a".repeat(65);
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
  // o primeiro carregamento termina antes de começar a contar (o nome da faixa já vem no HTML)
  await expect(page.getByTestId("indicadores")).toHaveAttribute("aria-busy", "false");
  await expect(page.getByTestId("quadro")).toHaveAttribute("aria-busy", "false");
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

test("FP-5 FinOps: o antigo fica com aria-busy até o novo chegar, o pedido leva a factory, e a troca rápida mostra só a última (B-7, B-8, B-12)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.goto(app.url("/finops"));
  await expect(faixaTitulo(page)).toHaveText("FinOps");
  // segura a resposta até o teste soltar: o conteúdo antigo fica marcado sem limite de tempo
  let solta!: () => void;
  const porta = new Promise<void>((r) => (solta = r));
  const pedidos: string[] = [];
  await page.route("**/api/finops?*", async (route) => {
    pedidos.push(new URL(route.request().url()).searchParams.get("factory") ?? "");
    await porta;
    await route.continue().catch(() => {});
  });
  await escolhe(page, "aurora");
  await expect(page.locator('[aria-busy="true"]').first()).toBeVisible();
  await escolhe(page, "brisa");
  await expect(faixaNome(page)).toContainText("Factory Brisa");
  solta();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  expect(pedidos.at(-1), "o último pedido é o da última escolha").toBe("brisa");
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("FP-6 entrada: factory malformada é ignorada; desconhecida diz o id e oferece Todas as factories (G)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.goto(app.url(`/finops?factory=${LETRAS_65}`));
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

test("FP-8 a pílula na faixa tem altura estável, nunca diz reconectando ao abrir e os cartões por coluna já nascem como depois (B-13)", async ({ page, start }) => {
  const app = await comFactories(start);
  await page.setViewportSize({ width: 1248, height: 790 });
  await cena(page);
  // Segura /api/stream por 1,5 s para medir na conexão inicial.
  await page.route("**/api/stream*", async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    await route.abort().catch(() => {});
  });
  await page.goto(app.url("/"));
  await expect(page.getByTestId("quadro-cartao").first()).toBeVisible();
  // A faixa comum aprovada contém a pílula compacta, de 28 px.
  const pilula = page.getByTestId("faixa").locator(".ao-pilula");
  await expect(pilula).toBeVisible();
  await expect(page.locator("body")).not.toContainText("reconectando");
  expect((await pilula.boundingBox())!.height).toBe(28);
  const alturaDoTitulo = (await page.locator(".quadro-cab").boundingBox())!.height;
  const aVista = () => Promise.all(Object.keys(colunas()).map((id) => page.getByTestId(`coluna-${id}`).getByTestId("quadro-cartao").count()));
  const noComeco = await aVista();
  await page.waitForTimeout(2500);
  expect(noComeco, "cartões por coluna no primeiro instante").toEqual(await aVista());
  expect((await pilula.boundingBox())!.height).toBe(28);
  expect((await page.locator(".quadro-cab").boundingBox())!.height).toBe(alturaDoTitulo);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("FP-9 os números e os cartões do Dashboard são os da factory escolhida (B-1, B-2, B-4)", async ({ page, start }) => {
  const app = await comFactories(start);
  // cena: 3 cartões em andamento, só o 511 é da Brisa; a Brisa teve 7 execuções das 1491
  const marcadas = () => {
    const c = colunas();
    const com = (l: ReturnType<typeof colunas>["andamento"]) => l.map((x) => ({ ...x, factoryId: x.numero === 511 ? "brisa" : "aurora" }));
    return Object.fromEntries(Object.entries(c).map(([k, v]) => [k, com(v)])) as unknown as ReturnType<typeof colunas>;
  };
  const base = dashboardFalso();
  const brisa = { custo: { ...base.custo, nanoUsd: 2_000_000_000 }, execucoes: { total: 7, antes: 3 }, tempo: base.tempo, aceite: base.aceite };
  await cena(page, {
    dashboard: (p) => dashboardFalso(p, { porFactory: { brisa } }),
    quadro: (p) => ({ ...quadroFalso(p, marcadas()), porFactory: { brisa: { total: 1, canceladas: 0, concluidasFora: 0, concluidasAntes: 0 } } }),
  });
  await page.goto(app.url("/"));
  await expect(page.getByTestId("indicadores")).toContainText("1.491");
  await escolhe(page, "brisa");
  await expect(page.getByTestId("indicadores")).not.toContainText("1.491");
  await expect(page.getByTestId("indicadores")).toContainText("7");
  const andamento = page.getByTestId("coluna-andamento");
  await expect(andamento.getByTestId("quadro-cartao")).toHaveCount(1);
  await expect(andamento.getByTestId("coluna-total")).toContainText("1");
  await expect(andamento.getByTestId("quadro-cartao")).toHaveAttribute("data-numero", "511");
});
