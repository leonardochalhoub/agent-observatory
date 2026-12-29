// Primeira tela da Tokenomics: três tempos num cartão, factories recolhidas, datas em dia/mês/ano, "Exportar", índice e a hora da leitura.
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { dashboardFalso } from "./dashboard-cena";
import { DADOS_TRES, fabricasDe } from "./tokenomics-dados";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 180_000 });

const minutos = (h: number) => Array.from({ length: 24 }, (_, i) => (i < h ? 60 : 0));
const linha = (dia: string, factory: string, horasAgente: number, horasRelogio: number, horasAbertas: number) =>
  ({ dia, factory, horasAgente, horasRelogio, media: 1, pico: 1, usd: 1, horasAbertas });
// padaria 4 h e 2 h por dia; horta 2 h no primeiro: soma 14 h, com agente 8 h, conversa aberta 22 h
const DADOS = {
  ...DADOS_TRES,
  horasDoDia: { padaria: { "2026-12-22": minutos(4), "2026-12-23": minutos(6) }, horta: { "2026-12-22": minutos(4) } },
  dias: [
    linha("2026-12-22", "todas", 8, 4, 10), linha("2026-12-23", "todas", 6, 4, 12),
    linha("2026-12-22", "padaria", 4, 4, 5), linha("2026-12-23", "padaria", 6, 4, 7),
  ],
};
const INTERVALO = "/tokenomics?periodo=intervalo&de=2026-12-22&ate=2026-12-23";
const soma = { chamadas: 3, ferramentas: 0, nova: 1_234_567_890, gravada: 2_000_000, relida: 9_876_543, sai: 1_000_000, raciocinio: null, nanoUsd: null, semPreco: 0 };
const parte = { ms: 50_400_000, horas: 14, custoCentavos: 3200, semPreco: [], execucoes: 4 };
const zero = { ms: 0, horas: 0, custoCentavos: 0, semPreco: [], execucoes: 0 };

async function abre(page: Page, app: App, caminho = INTERVALO, largura = 1272, altura = 649) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.setViewportSize({ width: largura, height: altura });
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS }));
  await page.route(/\/api\/tokenomics\/camadas(\?.*)?$/, (r) => r.fulfill({ json: { nivel: "tudo", caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }], total: soma, linhas: [], quantas: 0, pagina: null, paginas: null, noTempo: [] } }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => {
    const f = fabricasDe("intervalo");
    return r.fulfill({ json: { ...f, factories: [...f.factories, { ...f.factories[0], id: "estufa", nome: "Estufa Aurora" }] } });
  });
  await page.route(/\/api\/dashboard(\?.*)?$/, (r) => r.fulfill({ json: dashboardFalso("intervalo", {
    custo: { nanoUsd: 32_000_000_000, antes: null, semPreco: 0, modelosSemPreco: [] },
    tempo: { ms: 151_200_000, antes: null }, trabalho: { ms: 50_400_000 },
    origens: { agentes: parte, conversasVinculadas: zero, semVinculo: { ...zero, cobertura: { estado: "zero" } }, total: parte }, porFactory: {},
  }) }));
  await page.goto(app.url(caminho));
  await expect(page.getByTestId("tokenomics-topo-horas")).toBeVisible();
}

const horas = (page: Page) => page.getByTestId("tokenomics-topo-horas").locator("li");

test("B-1/B-9: um cartão com os três tempos; a união não passa dos outros dois; 'Tempo de atividade' saiu", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expect(horas(page)).toHaveText(["Execução somada 14,0 h", "Com ao menos um agente ativo 8,0 h", "Conversa aberta com pausas 22,0 h"]);
  await expect(page.getByTestId("duas-contas")).toContainText("Horas de execução: 14,0 h");
  await expect(page.getByText("Tempo de atividade")).toHaveCount(0);
});

test("B-2: factory sem linha de dia mostra 'sem dado' no que falta, nunca zero", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await page.getByRole("button", { name: "Ver factories" }).click();
  await page.getByTestId("cena-factory").filter({ hasText: "Horta" }).click();
  await expect(page.getByTestId("factory-escolhida")).toHaveText("Horta Vizinha");
  await expect(horas(page)).toHaveText(["Execução somada 4,0 h", "Com ao menos um agente ativo sem dado", "Conversa aberta com pausas sem dado"]);
});

for (const [largura, altura] of [[1272, 649], [390, 844]] as const) {
  test(`B-3/B-4: os quatro indicadores inteiros na primeira tela em ${largura}`, async ({ page, start }) => {
    const app = await start();
    await abre(page, app, "/tokenomics?periodo=semana", largura, altura);
    await expect(page.getByTestId("cena-titulo")).toHaveText("4 factories");
    await expect(page.getByTestId("factory-escolhida")).toHaveText("Todas as factories");
    await expect(page.getByTestId("cena-todas")).toBeHidden();
    await expect(page.getByTestId("tokenomics-topo-tokens")).toContainText("1.247");
    const fim = await page.locator(".topo-cartao").evaluateAll((els) => ({ n: els.length, fundo: Math.max(...els.map((e) => e.getBoundingClientRect().bottom)), sobra: document.documentElement.scrollWidth - innerWidth }));
    console.log(`fim dos 4 indicadores em ${largura}: ${Math.ceil(fim.fundo)} px`);
    await page.screenshot({ path: `/tmp/elisa384-bia/tela-${largura}.png`, fullPage: false });
    expect(fim.n).toBe(4);
    expect(fim.fundo).toBeLessThanOrEqual(altura);
    expect(fim.sobra).toBeLessThanOrEqual(0);
  });
}

test("B-5: De e Até só em Personalizado, em dia/mês/ano; data que não existe não muda nada", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=semana");
  await expect(page.locator("#f-de")).toHaveCount(0);
  await abre(page, app);
  const de = page.locator("#f-de");
  await expect(de).toHaveValue("22/12/2026");
  await de.fill("31/02/2026");
  await de.press("Enter");
  await expect(de).toHaveAttribute("aria-invalid", "true");
  await expect(horas(page).first()).toContainText("14,0 h");
  await de.fill("23/12/2026");
  await de.press("Enter");
  await expect(horas(page).first()).toContainText("6,0 h");
});

test("B-6/B-7/B-8: PDF dentro de Exportar, índice leva à seção e a leitura é em Brasília", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expect(page.getByTestId("baixar-apresentacao")).toBeVisible();
  await expect(page.getByRole("radio", { name: "Retrato" })).toBeHidden();
  await page.locator(".exportar summary").click();
  await expect(page.getByRole("radio", { name: "Retrato" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Paisagem" })).toBeVisible();
  await page.locator(".exportar summary").click();
  await expect(page.getByText(/Leitura em \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}:\d{2} \(Brasília\)\./)).toBeVisible();
  const indice = page.getByRole("navigation", { name: "Índice da página" });
  for (const alvo of await indice.getByRole("link").evaluateAll((l) => l.map((a) => a.getAttribute("href")!))) await expect(page.locator(alvo), alvo).toHaveCount(1);
  await indice.getByRole("link", { name: "Como contamos" }).click();
  await expect(page.locator("#b8")).toBeInViewport();
});
