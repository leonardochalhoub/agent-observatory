// Folha risco-licoes: o cartão "Quando alguém sai" mostra, do lado da factory, quantas lições estão escritas. Dados INVENTADOS.
import { expect, test, type App } from "./app";
import { DADOS_LADO, fabricasDe } from "./tokenomics-dados";
import type { Page } from "@playwright/test";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

/** Abre a aba com a resposta inventada (DADOS_LADO, sem `risco`: o cartão da factory diz "sem dado"). */
async function abre(page: Page, app: App, caminho = "/tokenomics?periodo=6meses", tema: "claro" | "escuro" = "claro", largura = 1272) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.context().addCookies([{ name: "obs-tema", value: tema === "escuro" ? "dark" : "light", url: app.origin }]);
  await page.emulateMedia({ colorScheme: tema === "escuro" ? "dark" : "light" });
  await page.setViewportSize({ width: largura, height: 649 });
  await page.route(/\/api\/tokenomics(\?.*)?$/, (r) => r.fulfill({ json: DADOS_LADO }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.goto(app.url(caminho));
  await expect(page.locator("#b1 h1")).toBeVisible();
}

const sair = (page: Page) => page.locator('[data-bloco="risco"] [data-cartao="sair"] [data-lado="factory"]');
const como = (licoes: number | null) => ({ estado: "ok", medida: { numeros: { licoes } } });

test("RL-1 (B-1): com a medida, o lado da factory diz quantas lições estão escritas", async ({ page, start }) => {
  const app = await start();
  await page.route(/\/api\/agile\/como$/, (r) => r.fulfill({ json: como(42) }));
  await abre(page, app);
  await expect(sair(page).locator("b")).toHaveText("42 lições escritas");
  await expect(sair(page)).toContainText("o que uma tentativa ensina fica escrito para a próxima");
  await expect(sair(page)).not.toContainText("sem dado");
});

test("RL-2 (B-2): sem a medida, continua sem dado, nunca zero", async ({ page, start }) => {
  const app = await start();
  await page.route(/\/api\/agile\/como$/, (r) => r.fulfill({ json: { estado: "sem-medida", motivo: "ausente" } }));
  await abre(page, app);
  await expect(sair(page).locator("b")).toHaveText("sem dado");
});

const render = (page: Page) => page.locator('[data-bloco="risco"] [data-cartao="render"] [data-lado="factory"]');
const casos = (segundos: number[]) => segundos.map((s) => ({ dia: "2026-12-22", factory: "todas-as-que-houver", segundos: s }));

test("RL-3 (B-1, B-2): com dez casos ou mais, o tempo até o primeiro especialista sai com mediana, p90, p99 e quantos", async ({ page, start }) => {
  // 10, 20, …, 110 s: mediana 60 s; p90 100 s; p99 109 s; 11 casos
  const app = await start();
  await abre(page, app);
  await page.route(/\/api\/tokenomics(\?.*)?$/, (r) => r.fulfill({ json: { ...DADOS_LADO, risco: { primeiro: casos([10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110]) } } }));
  await page.reload();
  await expect(render(page).locator("b")).toHaveText("60 s");
  await expect(render(page)).toContainText("até o primeiro especialista começar (mediana)");
  await expect(render(page)).toContainText("p90 100 s, p99 109 s, 11 casos");
});

test("RL-4 (B-2): com menos de dez casos sai a mediana, o maior e quantos; sem caso, sem dado", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expect(render(page).locator("b")).toHaveText("sem dado");
  await page.route(/\/api\/tokenomics(\?.*)?$/, (r) => r.fulfill({ json: { ...DADOS_LADO, risco: { primeiro: casos([14, 22, 600]) } } }));
  await page.reload();
  await expect(render(page).locator("b")).toHaveText("22 s");
  await expect(render(page)).toContainText("o maior foi 10 min, 3 casos");
});
