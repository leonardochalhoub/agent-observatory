// Tokenomics, seletor do alto: a aba tem um só seletor de factory, o do alto. Dados INVENTADOS (tokenomics-dados.ts).
// O servidor de teste declara as três factories (tokenomics-topo.ts), e as respostas da aba vêm por rota falsa.
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { cena, quadroFalso } from "./dashboard-cena";
import { DADOS, fabricasDe, TAREFA_1 } from "./tokenomics-dados";
import { comFabricas, escolheNoTopo } from "./tokenomics-topo";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

async function abre(page: Page, app: App) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.setViewportSize({ width: 1272, height: 649 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  // /api/quadro vem da mesma cena do Dashboard (a forma da rota, em dashboard-cena.ts)
  await cena(page, { quadro: (p) => quadroFalso(p) });
  await page.goto(app.url("/tokenomics"));
  await expect(page.getByTestId("cena-titulo")).toBeVisible();
  await page.getByRole("button", { name: "Ver factories" }).click();
}

const cartao = (page: Page, nome: string) => page.getByTestId("cena-factory").filter({ hasText: nome });

test("TS-1 (B-1): a aba tem um só seletor de factory, o do alto; a barra não tem #f-f", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app);
  await expect(page.locator("#f-f")).toHaveCount(0);
  await expect(page.getByTestId("faixa-seta")).toHaveCount(1);
});

test("TS-2 (B-2, B-5): o seletor do alto filtra a aba inteira; Todas volta ao total; a tarefa sai com a troca de factory", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app);
  await escolheNoTopo(page, "padaria");
  await expect(page).toHaveURL(/factory=padaria/);
  await expect(cartao(page, "Padaria Aurora")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("recorte")).toContainText("Padaria Aurora");
  await escolheNoTopo(page, "todas");
  await expect(page).not.toHaveURL(/factory=/);
  await expect(page.getByTestId("cena-todas")).toHaveAttribute("aria-pressed", "true");
  // B-5: com uma tarefa escolhida, a troca de factory pelo alto a tira do endereço e da busca
  await page.goto(app.url(`/tokenomics?tarefa=${TAREFA_1}`));
  await expect(page.getByTestId("cena-titulo")).toBeVisible();
  await expect(page.locator("#f-t")).not.toHaveValue("");
  await escolheNoTopo(page, "horta");
  await expect(page).toHaveURL(/factory=horta/);
  await expect(page).not.toHaveURL(/tarefa=/);
  await expect(page.locator("#f-t")).toHaveValue("");
});
