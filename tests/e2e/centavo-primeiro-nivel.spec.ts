// T-20261222-centavo-primeiro-nivel: o bloco "Cada centavo tem dono" na aba Tokenomics (CP-1 a CP-6).
// A resposta de `/api/tokenomics` é a inventada de centavo-dados.ts. Nenhum número aqui é real: cada um tem a conta ao lado.
// Ganchos do DOM: `#centavo` (a seção), `[data-papel]` (cada linha do primeiro nível, com o valor no texto), `[data-total]` (o total).
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS_CENTAVO } from "./centavo-dados";
import { comFabricas, escolheNoTopo } from "./tokenomics-topo";
import { fabricasDe } from "./tokenomics-dados";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 120_000 });
expect.configure({ timeout: 15_000 });

type Opcoes = { idioma?: "pt" | "es" | "en"; tema?: "claro" | "escuro"; largura?: number };

async function abre(page: Page, app: App, caminho: string, o: Opcoes = {}): Promise<void> {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: o.idioma ?? "pt", url: app.origin }]);
  if (o.tema) await page.context().addCookies([{ name: "obs-tema", value: o.tema === "escuro" ? "dark" : "light", url: app.origin }]);
  await page.emulateMedia({ colorScheme: o.tema === "escuro" ? "dark" : "light" });
  await page.setViewportSize({ width: o.largura ?? 1272, height: 649 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS_CENTAVO }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.goto(app.url(caminho));
  await expect(page.locator("#b1 h1")).toBeVisible();
}

const bloco = (page: Page) => page.locator("#centavo");
const periodo = (page: Page, nome: string) => page.getByRole("group", { name: "Período" }).getByRole("button", { name: nome, exact: true });
/** "US$ 9,00" → 900 centavos (o ponto é separador de milhar). */
const centavosDe = (texto: string): number => {
  const m = texto.match(/US\$\s?([\d.]+),(\d{2})/);
  if (!m) throw new Error(`sem valor em: ${texto}`);
  return Number(m[1]!.replace(/\./g, "")) * 100 + Number(m[2]);
};

test("CP-1 (B-1, B-2, B-3, B-4, B-6): seis meses, português: título, texto, seis linhas que somam o total, números e preço de tabela", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=6meses");
  const b = bloco(page);
  await expect(b.locator("h2")).toHaveText("Cada centavo tem dono");
  await expect(b).toContainText("O token gasto na factory vai direto para SUPERVISORES e WORKERS especialistas.");
  // dentro das factories: supervisores 9,00 + workers 3,00 = 12,00 de 12,50 (juízes 0,30 e agentes 0,20): 12,00 ÷ 12,50 = 96%
  await expect(b).toContainText("De cada dólar gasto dentro das factories, 96 centavos vão para eles.");
  // T-20261222-centavo-cliques (ajuste de CP-1): o primeiro nível é dentro e fora; as linhas de papel aparecem depois de um clique em cada lado.
  // dentro: 9,00 + 3,00 + 0,30 + 0,20 = 12,50; fora: 5,00 + 0,10 = 5,10; 12,50 + 5,10 = 17,60
  await b.locator('[data-fatia][data-chave="dentro"]').click();
  const dentro = await b.locator('[data-papel][data-nivel="dentro"]').evaluateAll((els) => els.map((e) => e.textContent ?? ""));
  expect(dentro).toHaveLength(4);
  expect(dentro.reduce((s, t) => s + centavosDe(t), 0)).toBe(1250);
  await expect(b.locator('[data-papel="supervisor"]')).toContainText("US$ 9,00");
  await expect(b.locator('[data-papel="worker"]')).toContainText("US$ 3,00");
  await expect(b.locator('[data-papel="juiz"]')).toContainText("US$ 0,30");
  await expect(b.locator('[data-papel="agente"]')).toContainText("US$ 0,20");
  await b.locator('[data-fatia][data-chave="fora"]').click();
  const fora = await b.locator('[data-papel][data-nivel="fora"]').evaluateAll((els) => els.map((e) => e.textContent ?? ""));
  expect(fora).toHaveLength(2);
  expect(fora.reduce((s, t) => s + centavosDe(t), 0)).toBe(510);
  expect(centavosDe((await b.locator("[data-total]").innerText()))).toBe(1760);
  await expect(b.locator('[data-papel="bot"]')).toContainText("US$ 5,00");
  await expect(b.locator('[data-papel="avulso"]')).toContainText("US$ 0,10");
  // 176 chamadas (30+40+15+5+20+3+2+50+10+1), 1 sem preço (linha 4)
  await expect(b).toContainText("176 chamadas ao modelo, 1 sem preço");
  // especialidade: (9,00 + 2,50) ÷ 12,00 = 95,8%
  await expect(b).toContainText("95,8% do que eles gastaram tinha especialidade declarada");
  // chegada ainda não medida (chegada null)
  await expect(b).toContainText("ainda medindo");
  await expect(b).toContainText("Preço de tabela da API");
});

test("CP-2 (B-5): 'Hoje' muda todos os números: total 1,10, frase de cem por cento e 11 chamadas", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=6meses");
  await periodo(page, "Hoje").click();
  const b = bloco(page);
  // 24/12: worker da padaria 1,00 (10 chamadas) e agente de fora 0,10 (1 chamada); 1,00 ÷ 1,00 = 100 e nada mais dentro
  await expect(b.locator("[data-total]")).toContainText("US$ 1,10");
  await expect(b).toContainText("Cada centavo gasto dentro das factories foi para eles.");
  await expect(b).toContainText("11 chamadas ao modelo, nenhuma sem preço");
  await expect(b).toContainText("100%");
});

test("CP-3 (B-5): factory Horta, seis meses: total 2,50, frase 'dentro dela', sem linha de bots e a frase de que bot não é de factory", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app, "/tokenomics?periodo=6meses");
  await escolheNoTopo(page, "horta");
  const b = bloco(page);
  // horta: supervisor 2,00 + juiz 0,30 + agente 0,20 = 2,50; 2,00 ÷ 2,50 = 80
  await expect(b.locator("[data-total]")).toContainText("US$ 2,50");
  await expect(b).toContainText("De cada dólar gasto dentro dela, 80 centavos vão para eles.");
  await expect(b).toContainText("As conversas com os bots não são de nenhuma factory.");
  await expect(b.locator('[data-papel="bot"]')).toHaveCount(0);
});

test("CP-4 (B-5): Horta e 'Hoje' sem gasto no recorte: a frase diz isso, sem US$ 0,00", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app, "/tokenomics?periodo=6meses");
  await escolheNoTopo(page, "horta");
  await periodo(page, "Hoje").click();
  const b = bloco(page);
  await expect(b).toContainText("Nenhum gasto dentro dela neste período.");
  await expect(b).not.toContainText("US$ 0,00");
});

test("CP-5 (B-1, B-6, B-7): espanhol e inglês: o título, o preço de tabela e nenhum texto em português dentro do bloco", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=6meses", { idioma: "es" });
  await expect(bloco(page).locator("h2")).toHaveText("Cada centavo tiene dueño");
  await expect(bloco(page)).not.toContainText("Cada centavo tem dono");
  await abre(page, app, "/tokenomics?periodo=6meses", { idioma: "en" });
  await expect(bloco(page).locator("h2")).toHaveText("Every cent has an owner");
  await expect(bloco(page)).toContainText("API list price");
  await expect(bloco(page)).not.toContainText("Cada centavo tem dono");
});

test("CP-6 (B-7): 390, 984 e 1272 px, claro e escuro: sem rolar para o lado, e o título em uma linha", async ({ page, start }) => {
  const app = await start();
  for (const largura of [390, 984, 1272]) {
    for (const tema of ["claro", "escuro"] as const) {
      await abre(page, app, "/tokenomics?periodo=6meses", { largura, tema });
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(sobra, `${largura} px ${tema}`).toBeLessThanOrEqual(0);
      // uma linha: 30 px em 390 (24 px de letra), 34 px em 1272 (28 px de letra); 34 px é o teto dos dois
      const altura = await bloco(page).locator("h2").evaluate((e) => e.getBoundingClientRect().height);
      expect(altura, `${largura} px ${tema}`).toBeLessThanOrEqual(34);
    }
  }
});
