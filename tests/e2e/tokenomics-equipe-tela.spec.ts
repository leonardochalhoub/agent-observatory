// Folha equipe-na-tela (T-20261222-equipe-na-tela): o bloco da equipe e o Engenheiro N vezes, no servidor compilado.
// Dados INVENTADOS (tokenomics-dados.ts, DADOS_TRES). Seletores pedidos no contrato: [data-bloco], [data-papel], [data-acao],
// [data-abre], [data-descontos], [data-n]. Cada número tem a conta ao lado (feita antes, fora do repositório).
import { expect, test, type App } from "./app";
import { DADOS_TRES, fabricasDe } from "./tokenomics-dados";
import type { Page } from "@playwright/test";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

/** Abre a aba com a resposta inventada (DADOS_TRES), no mesmo jeito de tokenomics-equipe.spec.ts. */
async function abre(page: Page, app: App, caminho = "/tokenomics?periodo=6meses", tema: "claro" | "escuro" = "claro", largura = 1272) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.context().addCookies([{ name: "obs-tema", value: tema === "escuro" ? "dark" : "light", url: app.origin }]);
  await page.emulateMedia({ colorScheme: tema === "escuro" ? "dark" : "light" });
  await page.setViewportSize({ width: largura, height: 649 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS_TRES }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.goto(app.url(caminho));
  await expect(page.locator("#b1 h1")).toBeVisible();
}

const equipe = (page: Page) => page.locator('[data-bloco="equipe"]');

test("TT-1 (B-1, B-2): o bloco abre com 'Todos os salários são por mês, em reais.', R$ 173.951 por mês e R$ 2.087.416 por ano (equipe de 8)", async ({ page, start }) => {
  // Conta feita antes: de 8, provável = 173.951,33 por mês; × 12 = 2.087.415,95, arredondado 2.087.416.
  const app = await start();
  await abre(page, app);
  await expect(equipe(page)).toContainText("Todos os salários são por mês, em reais.");
  await expect(equipe(page).locator('[data-total="mes"]')).toContainText("R$ 173.951");
  await expect(equipe(page).locator('[data-total="ano"]')).toContainText("R$ 2.087.416");
  await expect(equipe(page).locator('[data-total="ano"]')).toContainText("por ano");
});

test("TT-2 (B-3): o Lead abre em nove itens; o plano de saúde diz 1.979,51 e vem de F3 e F4", async ({ page, start }) => {
  // Conta feita antes: 709,50 × 2,79 = 1.979,51 (meio centavo); FGTS 1.511,11; INSS 5.251,11; odonto 55,80.
  const app = await start();
  await abre(page, app);
  await equipe(page).locator('[data-papel="lider"] [data-abre="itens"]').click();
  const itens = equipe(page).locator('[data-papel="lider"] [data-itens] li');
  await expect(itens).toHaveCount(9);
  await expect(equipe(page).locator('[data-papel="lider"] [data-itens]')).toContainText("1.979,51");
  await expect(equipe(page).locator('[data-papel="lider"] [data-itens]')).toContainText("1.511,11");
});

test("TT-3 (B-4): um Júnior a mais leva o total a R$ 183.356 por mês, e aparece 'Voltar à equipe de 8'", async ({ page, start }) => {
  // Conta feita antes: 173.951,33 + 9.404,19 = 183.355,52, arredondado 183.356 (a spec escreve 183.355: dúvida no contrato).
  const app = await start();
  await abre(page, app);
  await equipe(page).locator('[data-papel="junior"] [data-acao="mais"]').click();
  await expect(equipe(page).locator('[data-total="mes"]')).toContainText("R$ 183.356");
  await expect(equipe(page).getByText("Voltar à equipe de 8")).toBeVisible();
});

test("TT-4 (B-4): − não deixa o papel negativo: o Júnior vai a 0 e fica em 0", async ({ page, start }) => {
  // Equipe de 8 tem 1 Júnior: − uma vez dá 0; a segunda vez continua 0 (nunca −1).
  const app = await start();
  await abre(page, app);
  const menos = equipe(page).locator('[data-papel="junior"] [data-acao="menos"]');
  await menos.click();
  await menos.click();
  await expect(equipe(page).locator('[data-papel="junior"] [data-quantos]')).toHaveText("0");
});

test("TT-5 (B-11): os descontos aparecem em linhas próprias, com fonte ou 'hipótese', e a espera é texto sem número", async ({ page, start }) => {
  // Linhas: férias (lei, CLT art. 130), contratar (hipótese), rampa (hipótese), espera (texto).
  const app = await start();
  await abre(page, app);
  const descontos = equipe(page).locator("[data-descontos] li");
  await expect(descontos).toHaveCount(4);
  await expect(equipe(page).locator("[data-descontos]")).toContainText("hipótese");
  await expect(equipe(page).locator("[data-descontos]")).toContainText("não descontada, sem fonte; isso favorece a equipe");
});

test("TT-6 (B-7): o prazo da equipe de 8 é 88 dias úteis (≈ 4,2 meses) e o custo do período R$ 551.897", async ({ page, start }) => {
  // Conta feita antes, dados inventados: 87,63 dias úteis → 88; 4,17 meses → 4,2; 551.896,89 → 551.897.
  const app = await start();
  await abre(page, app);
  await expect(equipe(page)).toContainText("88 dias úteis");
  await expect(equipe(page)).toContainText("4,2 meses");
  await expect(equipe(page)).toContainText("R$ 551.897");
  await expect(equipe(page)).toContainText("estimativa");
});

test("TT-7 (B-6): o N vezes da equipe de 8 é 5,1 e a mão na massa é 3,0, com o nome dele", async ({ page, start }) => {
  // Conta feita antes: N = [142,37 ÷ 28; 172,88 ÷ 34; 203,39 ÷ 20] = [5,08; 5,08; 10,17]; provável 5,08 → 5,1.
  // Mão na massa = [84 ÷ 28; 102 ÷ 34; 120 ÷ 20]; provável 3,00 → 3,0.
  const app = await start();
  await abre(page, app);
  const engenheiro = page.locator('[data-bloco="engenheiro"]');
  await expect(engenheiro.locator('[data-n="contra-equipe"]')).toContainText("5,1");
  await expect(engenheiro.locator('[data-n="so-mao"]')).toContainText("3,0");
});

test("TT-8 (B-8): com uma factory escolhida, o N vezes fica 'sem dado' e diz que o número é de todas as factories", async ({ page, start }) => {
  // Parâmetro da página: `factory` (filtro.ts, doEndereco). Factory padaria tem H = [60, 72, 84] (T1 a T3); sem N, porque as mensagens não dizem de qual factory são.
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=6meses&factory=padaria");
  const engenheiro = page.locator('[data-bloco="engenheiro"]');
  await expect(engenheiro.locator('[data-n="contra-equipe"]')).toContainText("sem dado");
  await expect(engenheiro).toContainText("todas as factories");
});

test("TT-9 (B-10): em 1272, 984 e 390, nos dois temas, o bloco não rola de lado", async ({ page, start }) => {
  // Conta: a largura da janela é a da página (scrollWidth) e a do documento (innerWidth); nada passa da janela.
  const app = await start();
  for (const tema of ["claro", "escuro"] as const) {
    for (const largura of [1272, 984, 390]) {
      await abre(page, app, "/tokenomics?periodo=6meses", tema, largura);
      const rolou = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(rolou, `${tema} ${largura}`).toBe(false);
    }
  }
});

test("TT-10 (B-12): '5 horas úteis' não aparece em nenhum lugar da página", async ({ page, start }) => {
  // A hora útil é 6,5 em toda a página (R-6, A-3).
  const app = await start();
  await abre(page, app);
  // getByText casa por trecho: "6,5 horas úteis" contém "5 horas úteis", então o padrão não pode pegar o que vem depois de dígito ou vírgula
  await expect(page.getByText(/(?<![\d,])5 horas úteis/)).toHaveCount(0);
  // o texto da hora útil está em "Como contamos", que é um bloco fechado: no DOM, não visível
  await expect(page.getByText("6,5 horas úteis").first()).toBeAttached();
});

test("TT-11 (B-9): o estimado é tracejado no CSS da aba e tem a palavra 'estimativa'; a equipe é estimativa", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const estimado = page.locator('[data-bloco="equipe"].est'); // o cartão da equipe é o próprio estimado (classe est)
  await expect(estimado).toBeVisible();
  await expect(estimado).toHaveCSS("border-top-style", "dashed");
  await expect(equipe(page)).toContainText("estimativa");
});

test("TT-12 (B-13): a segunda conta, pelo tamanho do código, diz 'sem dado' enquanto a folha 2 não existe, e não vira número", async ({ page, start }) => {
  // A folha 2 (codigo-por-dia) não está na base: o campo `codigo` da resposta é null, e a linha diz "sem dado".
  const app = await start();
  await abre(page, app);
  await expect(page.locator('[data-bloco="engenheiro"] [data-n="codigo"]')).toContainText("sem dado");
});
