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

// Folha risco-recusada: o lado da factory do cartão "Quando não dá certo" mostra o custo das tentativas recusadas (US$). Dados INVENTADOS.
// `nano` é nano-dólar (US$ × 1e9), como a resposta da API; `usd` põe "≈" e as casas.
const contratar = (page: Page) => page.locator('[data-bloco="risco"] [data-cartao="contratar"] [data-lado="factory"]');
const US = (d: number) => d * 1e9;
/** Uma recusada por item, na data e factory da janela; `nano` null é caso sem preço. */
const recusadas = (nanos: (number | null)[], dia = "2026-12-22") => nanos.map((nano) => ({ dia, factory: "padaria", nano }));

test("RR-1 (B-2): com dez casos ou mais, sai a mediana em US$, p90, p99, quantos e a soma; fora da janela não entra", async ({ page, start }) => {
  // US$ 1 a 10 e 20: 11 casos. Mediana na posição 5: US$ 6. p90 na posição 9: US$ 10. p99 na 9,9: 10 + 0,9 × (20 − 10) = US$ 19. Soma: 55 + 20 = US$ 75.
  // O caso de US$ 500 em 10/12 está antes de 18/12 (início da janela da página) e não pode entrar.
  const app = await start();
  await abre(page, app);
  const nanos = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20].map(US);
  await page.route(/\/api\/tokenomics(\?.*)?$/, (r) => r.fulfill({ json: { ...DADOS_LADO, risco: { primeiro: [], recusadas: [...recusadas(nanos), ...recusadas([US(500)], "2026-12-10")] } } }));
  await page.reload();
  await expect(contratar(page).locator("b")).toHaveText("≈ US$ 6,00");
  await expect(contratar(page)).toContainText("por tentativa recusada (mediana)");
  await expect(contratar(page)).toContainText("p90 ≈ US$ 10,00, p99 ≈ US$ 19,00, 11 casos");
  await expect(contratar(page)).toContainText("todas as recusadas do período somam ≈ US$ 75,00");
  await expect(contratar(page)).not.toContainText("sem custo calculado");
});

test("RR-2 (B-2): com menos de dez casos, o maior e quantos; o caso sem custo fica fora e é contado", async ({ page, start }) => {
  // US$ 2, 4 e 9 com custo, e um sem preço: mediana US$ 4 (posição 1 de 3); maior US$ 9; soma US$ 15, parcial (1 sem dado).
  const app = await start();
  await abre(page, app);
  await page.route(/\/api\/tokenomics(\?.*)?$/, (r) => r.fulfill({ json: { ...DADOS_LADO, risco: { primeiro: [], recusadas: recusadas([US(2), US(4), US(9), null]) } } }));
  await page.reload();
  await expect(contratar(page).locator("b")).toHaveText("≈ US$ 4,00");
  await expect(contratar(page)).toContainText("o maior foi ≈ US$ 9,00, 3 casos");
  await expect(contratar(page)).toContainText("1 sem custo calculado");
  await expect(contratar(page)).toContainText("todas as recusadas do período somam ≈ US$ 15,00 parcial (1 sem dado)");
});

test("RR-3 (B-2): registro sem nenhuma recusada no período diz que não houve, sem número nem sem dado", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await page.route(/\/api\/tokenomics(\?.*)?$/, (r) => r.fulfill({ json: { ...DADOS_LADO, risco: { primeiro: [], recusadas: [] } } }));
  await page.reload();
  await expect(contratar(page).locator("b")).toHaveText("nenhuma recusada no período");
  await expect(contratar(page)).not.toContainText("sem dado");
  await expect(contratar(page)).not.toContainText("por tentativa recusada");
});

test("RR-4 (B-2): sem o registro (recusadas null), o lado diz sem dado e o aviso de registro faltando, nunca zero", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await page.route(/\/api\/tokenomics(\?.*)?$/, (r) => r.fulfill({ json: { ...DADOS_LADO, risco: { primeiro: [], recusadas: null } } }));
  await page.reload();
  await expect(contratar(page).locator("b")).toHaveText("sem dado");
  await expect(contratar(page)).toContainText("falta o registro do risco medido");
});

test("RR-5 (B-2): se nenhuma tentativa tem custo calculado, sem dado com a contagem; a frase de registro faltando não sai", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await page.route(/\/api\/tokenomics(\?.*)?$/, (r) => r.fulfill({ json: { ...DADOS_LADO, risco: { primeiro: [], recusadas: recusadas([null, null]) } } }));
  await page.reload();
  await expect(contratar(page).locator("b")).toHaveText("sem dado");
  await expect(contratar(page)).toContainText("2 sem custo calculado");
  await expect(contratar(page)).not.toContainText("falta o registro do risco medido");
  await expect(contratar(page)).not.toContainText("todas as recusadas do período somam");
});
