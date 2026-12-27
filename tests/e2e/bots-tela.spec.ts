// T345 bots-tela (eval_2): a página /bots no navegador, com a resposta de /api/bots inventada (Balcão Aurora, Estoque Sol, Vitrine Parada).
// Contas à mão:
//   Balcão: entrada 1.500.000; saída 250.000; cache 4.000.000 + 100.000 + 0 = 4.100.000; custo 12.340.000.000 nano = US$ 12,34
//   Estoque: entrada 2.000; saída 500; cache 1.000 (só a leitura tem dado); sem preço: custo sem dado
//   total: entrada 1.500.000 + 2.000 = 1.502.000; saída 250.000 + 500 = 250.500; cache lido 4.001.000; escrito 100.000
//   tokens do resumo: 1.502.000 + 250.500 + 4.001.000 + 100.000 = 5.853.500
//   bots em uso: Balcão e Estoque = 2 (Vitrine não tem sessão nem chamada); sessões 12 + 3 = 15
//   ferramentas do Balcão: 4; aparecem 3 nomes e "e mais 1"
//   última vez (São Paulo, UTC-3): 17:30Z = 14:30 de 20/12; 12:00Z = 09:00 de 19/12
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { abrirEm } from "./idiomas";

test.use({ viewport: { width: 1248, height: 790 } });
test.describe.configure({ timeout: 60_000 });
expect.configure({ timeout: 15_000 });

const FERRAMENTA = "mcp__loja_aurora_estoque__consultar_prateleiras";
const tk = (input: number | null, output: number | null, cacheRead: number | null, cacheWriteShort: number | null, cacheWriteLong: number | null) => ({ input, output, cacheRead, cacheWriteShort, cacheWriteLong });
const gasto = (sessoes: number, chamadasModelo: number, tokens: ReturnType<typeof tk> | null, nanoUsd: number | null, semPreco: number) => ({ sessoes, chamadasModelo, tokens, nanoUsd, semPreco });
const chamou = { ...gasto(0, 0, null, null, 0), inferidas: 0 };
const modelo = (nome: string | null) => ({ modelo: nome, chamadas: 1, tokens: tk(1, 1, 0, 0, 0), nanoUsd: null, semPreco: 0 });
const LINHAS = [
  {
    nome: "Balcão Aurora",
    proprio: gasto(12, 340, tk(1_500_000, 250_000, 4_000_000, 100_000, 0), 12_340_000_000, 0),
    chamou,
    modelos: [modelo("claude-opus-5-6"), modelo("claude-haiku-5-5")],
    ultimaVez: "2026-12-20T17:30:00.000Z",
    onde: [{ projeto: "Loja Aurora", agentes: 3, provados: 2, inferidos: 1 }, { projeto: "Padaria Sol", agentes: 1, provados: 1, inferidos: 0 }],
    ferramentas: [{ nome: FERRAMENTA, chamadas: 40 }, { nome: "Read", chamadas: 12 }, { nome: "Edit", chamadas: 5 }, { nome: "Write", chamadas: 2 }],
    tarefas: [{ numero: 12, titulo: "Loja Aurora: tarefa 12", estado: null, despachos: 1 }, { numero: 11, titulo: "Loja Aurora: tarefa 11", estado: null, despachos: 0 }],
  },
  { nome: "Estoque Sol", proprio: gasto(3, 10, tk(2_000, 500, 1_000, null, null), null, 10), chamou, modelos: [modelo(null)], ultimaVez: "2026-12-19T12:00:00.000Z", onde: [], ferramentas: [], tarefas: [] },
  { nome: "Vitrine Parada", proprio: gasto(0, 0, null, null, 0), chamou, modelos: [], ultimaVez: null, onde: [], ferramentas: [], tarefas: [] },
];
const RESPOSTA = { linhas: LINHAS, total: { proprio: gasto(15, 350, tk(1_502_000, 250_500, 4_001_000, 100_000, 0), 12_340_000_000, 10), chamou }, orcaLido: true };

/** Serve a resposta e guarda os pedidos. */
async function mocka(page: Page, resposta: unknown = RESPOSTA) {
  const pedidos: URLSearchParams[] = [];
  await page.route("**/api/bots?*", (r) => {
    pedidos.push(new URL(r.request().url()).searchParams);
    return r.fulfill({ json: resposta });
  });
  return pedidos;
}
const linhas = (page: Page) => page.locator(".bots-lista tbody tr[data-bot]");
const bot = (page: Page, nome: string) => page.locator(`.bots-lista tbody tr[data-bot="${nome}"]`);
const celula = (page: Page, nome: string, col: string) => bot(page, nome).locator(`td[data-col="${col}"]`);
const numero = (page: Page, nome: string) => page.locator(`.bots-resumo [data-numero="${nome}"]`);
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test("BTL-1: o menu abre a aba, com os 4 números, a tabela na ordem da rota e a falta escrita", async ({ page, start }) => {
  const app = await start();
  const pedidos = await mocka(page);
  await page.goto(app.url("/desempenho"));
  await page.locator("header.top nav .mais").click();
  await page.locator('#mais-paginas a[href^="/bots"]').click();
  await expect(page).toHaveURL(/\/bots$/);
  await expect(page).toHaveTitle("Bots · Agent Observatory");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bots");
  await expect.poll(() => pedidos.map((p) => p.get("period"))).toContain("semana");
  await expect(numero(page, "bots")).toContainText("2");
  await expect(numero(page, "sessoes")).toContainText("15");
  await expect(numero(page, "tokens")).toContainText("5.853.500");
  await expect(numero(page, "custo")).toContainText("≈ US$ 12,34");
  await expect(numero(page, "custo")).toContainText("10 sem dado");
  await expect.poll(() => linhas(page).evaluateAll((es) => es.map((e) => e.getAttribute("data-bot")))).toEqual(["Balcão Aurora", "Estoque Sol", "Vitrine Parada"]);

  await expect(celula(page, "Balcão Aurora", "onde")).toHaveText("Loja Aurora (1 deduzido), Padaria Sol");
  await expect(celula(page, "Balcão Aurora", "como")).toHaveText("Loja aurora estoque: consultar prateleiras, Leitura, Edição e mais 1");
  const nomes = celula(page, "Balcão Aurora", "modelos").locator("b");
  await expect(nomes).toHaveText(["Opus 5.6", "Haiku 5.5"]);
  expect(Number(await nomes.first().evaluate((e) => getComputedStyle(e).fontWeight))).toBeGreaterThanOrEqual(600);
  for (const texto of ["1.500.000", "250.000", "4.100.000"]) await expect(celula(page, "Balcão Aurora", "tokens")).toContainText(texto);
  await expect(celula(page, "Balcão Aurora", "custo")).toHaveText("≈ US$ 12,34");
  await expect(celula(page, "Balcão Aurora", "sessoes")).toHaveText("12");
  await expect(celula(page, "Balcão Aurora", "ultima")).toHaveText("20/12 14:30");

  for (const col of ["onde", "como", "modelos", "custo"]) await expect(celula(page, "Estoque Sol", col)).toHaveText("sem dado");
  await expect(celula(page, "Estoque Sol", "tokens")).toContainText("1.000");
  for (const col of ["onde", "como", "modelos", "tokens", "custo", "sessoes", "ultima"]) await expect(celula(page, "Vitrine Parada", col)).toHaveText("sem dado");
});

test("BTL-2: factory e período vêm da faixa, como nas outras abas, e a pílula ao vivo está na página", async ({ page, start }) => {
  const app = await start();
  const pedidos = await mocka(page);
  await page.goto(app.url("/bots?factory=horta&periodo=mes"));
  await expect.poll(() => pedidos.map(String)).toContain("period=mes&factory=horta");
  await expect(page.getByTestId("faixa").locator(".ao-pilula")).toBeVisible();
  await page.getByTestId("faixa").getByRole("button", { name: "Semana", exact: true }).click();
  await expect.poll(() => pedidos.map(String)).toContain("period=semana&factory=horta");
});

test("BTL-3: tabela em 1248 e 984; abaixo de 900 vira cartões; nunca rola de lado nem corta nome", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, altura, cor, forma] of [[1248, 790, "dark", "table-row"], [984, 662, "light", "table-row"], [899, 700, "dark", "cartao"], [390, 800, "light", "cartao"], [390, 600, "light", "cartao"]] as const) {
    const contexto = await browser.newContext({ viewport: { width: largura, height: altura }, colorScheme: cor });
    const page = await contexto.newPage();
    await mocka(page);
    await page.goto(app.url("/bots"));
    await expect(linhas(page)).toHaveCount(3);
    const display = await linhas(page).first().evaluate((e) => getComputedStyle(e).display);
    if (forma === "table-row") expect(display, `${largura}`).toBe("table-row");
    else expect(display, `${largura}`).not.toBe("table-row");
    expect(await semRolagem(page), `${largura}: a página não rola de lado`).toBeLessThanOrEqual(0);
    const cortados = await page.locator("main.bots").evaluate((raiz) =>
      [raiz, ...raiz.querySelectorAll("*")].filter((e) => !e.closest(".sr-only, thead") && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== "visible")).map((e) => e.className),
    );
    expect(cortados, `${largura}: nada escondido de lado`).toEqual([]);
    // o menu com oito páginas cabe na janela
    await page.locator("header.top nav .mais").click();
    await expect(page.locator("#mais-paginas")).toBeVisible();
    const cartao = (await page.locator("#mais-paginas").boundingBox())!;
    expect(cartao.y, `${largura}: topo do menu na janela`).toBeGreaterThanOrEqual(0);
    expect(cartao.y + cartao.height, `${largura}: o cartão do menu cabe`).toBeLessThanOrEqual(altura);
    const ultimo = page.locator("#mais-paginas > a").last();
    await ultimo.focus();
    await expect(ultimo).toBeFocused();
    await expect(ultimo).toBeInViewport({ ratio: 1 });
    expect((await ultimo.boundingBox())!.height).toBeGreaterThanOrEqual(64);
    await contexto.close();
  }
});

test("BTL-4: em inglês e espanhol os rótulos e os números saem no idioma", async ({ browser, start }) => {
  const app = await start();
  for (const [idioma, onde, semDado, tokens] of [["en", "Where", "no data", "5,853,500"], ["es", "Dónde", "sin datos", "5.853.500"]] as const) {
    const page = await abrirEm(browser, app.url("/ingestao"), idioma);
    await mocka(page);
    await page.goto(app.url("/bots"));
    await expect(page.locator('.bots-lista thead th[data-col="onde"]')).toHaveText(onde);
    await expect(numero(page, "tokens")).toContainText(tokens);
    await expect(celula(page, "Vitrine Parada", "custo")).toHaveText(semDado);
    await page.context().close();
  }
});

test("BTL-5: sem cadastro avisa; sem bot no período diz que não há, sem zero de custo", async ({ page, start }) => {
  const app = await start();
  await mocka(page, { linhas: [], total: { proprio: gasto(0, 0, null, null, 0), chamou }, orcaLido: false });
  await page.goto(app.url("/bots"));
  await expect(page.locator(".bots-aviso")).toBeVisible();
  await expect(page.locator('main.bots [data-testid="estado"][data-tipo="vazio"]')).toBeVisible();
  for (const n of ["sessoes", "tokens", "custo"]) await expect(numero(page, n)).toContainText("sem dado");
  await expect(numero(page, "custo")).not.toContainText("US$ 0");
});
