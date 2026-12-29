// Tarefa 384: total do período à vista nos gráficos e detalhe do dia em altura fixa. Dados INVENTADOS.
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS } from "./tokenomics-dados";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo", hasTouch: true });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const G = 1_234_567_890;
const balde = (chave: string, n: number, chamadas: number) => ({ chave, entra: n * 3, sai: n, nova: n, gravada: n, relida: n, chamadas });

async function abre(page: Page, app: App, largura: number, noTempo: ReturnType<typeof balde>[]) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.setViewportSize({ width: largura, height: 800 });
  const total = { chamadas: 3, ferramentas: 0, nova: 1, gravada: 1, relida: 1, sai: 1, raciocinio: 0, nanoUsd: 1, semPreco: 0 };
  await page.route(/\/api\/tokenomics\/camadas(\?.*)?$/, (r) => r.fulfill({ json: { nivel: "tudo", caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }], linhas: [], quantas: 0, pagina: null, paginas: null, total, noTempo } }));
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS }));
  await page.goto(app.url("/tokenomics?periodo=intervalo&de=2026-12-21&ate=2026-12-24"));
  await expect(page.locator("#camadas [data-grafico]")).toHaveCount(2);
}

const painel = (page: Page, nome: string) => page.locator(`#camadas [data-grafico="${nome}"]`);

for (const [largura, altura] of [[1272, 40], [390, 80]] as const) {
  test(`B-1..B-3: total em repouso e detalhe em ${altura} px sem mexer a página (${largura} px)`, async ({ page, start }) => {
    const app = await start();
    await abre(page, app, largura, [balde("2026-12-22", G, 1), balde("2026-12-23", G, 2)]);
    await expect(painel(page, "entrou").getByTestId("grafico-total")).toHaveText("Total: 7.407.407.340 tokens");
    await expect(painel(page, "saiu").getByTestId("grafico-total")).toHaveText("Total: 2.469.135.780 tokens");
    const medidas = () => page.locator("#camadas .camadas-grafico").evaluate((el) => ({
      alturas: [...el.querySelectorAll(".camadas-grafico-leitura")].map((x) => x.getBoundingClientRect().height),
      barras: [...el.querySelectorAll(".camadas-grafico-barras")].map((x) => x.getBoundingClientRect().top - el.getBoundingClientRect().top),
      pagina: document.documentElement.scrollHeight,
      sobra: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    const antes = await medidas();
    expect(antes.alturas).toEqual([altura, altura]);
    expect(antes.sobra).toBeLessThanOrEqual(0);
    const ponto = painel(page, "entrou").locator('button[data-dia="2026-12-23"]');
    for (const acao of [() => ponto.focus(), () => ponto.hover(), () => ponto.tap()]) {
      await acao();
      await expect(page.getByTestId("barra-valor")).toBeVisible();
      expect(await medidas()).toEqual(antes);
    }
  });
}

test("B-1: sem chamada no período não há medida: 'sem dado', nunca zero", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, 390, [balde("2026-12-22", 0, 0)]);
  await expect(page.locator("#camadas").getByTestId("grafico-total")).toHaveText(["Total: sem dado", "Total: sem dado"]);
});
