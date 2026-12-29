// Folha codigo-por-dia: o bloco "Pelo tamanho do código", a segunda conta do Engenheiro N vezes. Dados INVENTADOS (Padaria Aurora e Horta Vizinha).
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS_LADO, fabricasDe } from "./tokenomics-dados";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

// Fim de cada dia por factory (código, teste). O começo do período de 18/12 é o fim de 17/12.
// Padaria: 10.000 de código e 4.000 de teste no período. Horta: 3.000 e 1.000.
// Suas horas (inventadas) no período: baixo 40, provável 50, alto 60.
// Conta à mão, de todas as factories (B e E de cada cenário, fator 0,7, 2,45 pessoas-mês, 136,5 h por pessoa-mês):
//   provável: (10,232172 + 2,553222) × 136,5 = 1.745,2 h; ÷ 50 = 34,9 → "35×" (10 ou mais: sem casa decimal)
//   baixo: 1.370,9 h (todas, baixo) ÷ 60 (suas horas altas) = 22,8 → "23×"
//   alto: 3.939,5 h (todas, alto) ÷ 40 (suas horas baixas) = 98,5 → "98×"
const CODIGO = {
  padaria: { "2026-12-17": [0, 0], "2026-12-24": [10000, 4000] },
  horta: { "2026-12-17": [0, 0], "2026-12-24": [3000, 1000] },
};
const DADOS_CODIGO = {
  ...DADOS_LADO,
  dono: { porDia: [{ dia: "2026-12-22", baixo: 40, provavel: 50, alto: 60 }], mensagens: 3, respostas: 2 },
  codigo: CODIGO,
};
const FONTE = "https://www.cs.montana.edu/courses/spring2004/352/public/cocomo/modelman.pdf";

/** Abre a aba com a resposta inventada (DADOS_CODIGO por padrão); a rota de factories segue o período pedido. */
async function abre(page: Page, app: App, caminho = "/tokenomics?periodo=6meses", dados: unknown = DADOS_CODIGO, largura = 1272) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.context().addCookies([{ name: "obs-tema", value: "light", url: app.origin }]);
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: largura, height: 649 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: dados }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.goto(app.url(caminho));
  await expect(page.locator("#b1 h1")).toBeVisible();
}

const bloco = (page: Page) => page.locator('[data-bloco="engenheiro"] [data-n="codigo"]');

test("CG-1 (B-3): o bloco mostra a segunda conta: N vezes provável com 'estimativa', a faixa, as linhas do período, a fórmula, a fonte e o que enfraquece", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expect(bloco(page)).toContainText("Pelo tamanho do código");
  await expect(bloco(page)).toContainText("35×");
  await expect(bloco(page)).toContainText("estimativa");
  await expect(bloco(page)).toContainText("entre 23× e 98×");
  await expect(bloco(page)).toContainText("13.000 linhas de código e 5.000 de teste no período");
  await expect(bloco(page)).toContainText("pessoas-mês = 2,45");
  await expect(bloco(page)).toContainText("COCOMO II");
  await expect(bloco(page)).toContainText("1997");
  await expect(bloco(page)).toContainText("hipótese");
  await expect(bloco(page).locator("a")).toHaveAttribute("href", FONTE);
});

test("CG-2 (B-2, R-11): com uma factory, as linhas são só dela; o N continua o de todas, e o bloco diz por quê", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=6meses&factory=padaria");
  await expect(bloco(page)).toContainText("10.000 linhas de código e 4.000 de teste no período");
  await expect(bloco(page)).toContainText("35×");
  await expect(bloco(page)).toContainText("o número é de todas");
});

test("CG-3 (B-3): sem o registro do código por dia, o bloco diz 'sem dado' e não mostra número", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=6meses", { ...DADOS_LADO, codigo: null });
  await expect(bloco(page)).toContainText("sem dado");
  await expect(bloco(page)).toContainText("Falta o registro do código por dia");
  await expect(bloco(page)).not.toContainText("×");
});

test("CG-4 (B-3, R-10): a segunda conta não vira o número grande, e cabe a 390 px sem rolar para o lado", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=6meses", DADOS_CODIGO, 390);
  await expect(bloco(page)).toBeVisible();
  await expect(bloco(page).locator(".gigante")).toHaveCount(0);
  const rola = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(rola).toBeLessThanOrEqual(0);
});
