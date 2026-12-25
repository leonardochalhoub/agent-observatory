// Tarefa 243, folha factories-numeros-dashboard-finops: a lista da faixa no Dashboard e no FinOps mostra o número de cada factory, lido do servidor.
// Servidor de prova com OBS_FACTORIES (como comFactories na folha 1): Padaria declara o repositório f-tree das fixtures.
// Factories e números: só nomes inventados. Cada número tem a conta ao lado.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { FACTORIES } from "./agile-epicos-cena";

// 1440 × 900: a 1280 o botão de idioma some da barra, e a faixa tem de estar à vista
test.use({ viewport: { width: 1440, height: 900 } });

const DECLARADAS = FACTORIES.filter((f) => f.id !== "sem-factory").map((f) => ({ ...f, repo: f.id === "padaria" ? "f-tree" : `repo-${f.id}` }));

/** factories.yaml com as seis factories inventadas, por OBS_FACTORIES (o padrão de comFactories da folha 1). */
function fabricas(): string {
  const dir = mkdtempSync(join(tmpdir(), "obs-servidor-"));
  const arquivo = join(dir, "factories.yaml");
  writeFileSync(arquivo, DECLARADAS.map((f) => `- id: ${f.id}\n  nome: ${f.nome}\n  resumo: Inventada.\n  repos: [${f.repo}]\n`).join(""));
  return arquivo;
}

const seta = (page: Page) => page.getByTestId("faixa-seta");
const opcao = (page: Page, id: string) => page.locator(`[data-testid="faixa-lista"] [role="option"][data-id="${id}"]`);

/** Clica onde o alvo está, mesmo com a lista aberta cobrindo a página (o fundo intercepta o clique do elemento). */
async function clicaNoPonto(page: Page, alvo: Locator) {
  const c = (await alvo.boundingBox())!;
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
}

/** O número escrito na linha (faixa-numero), com a lista aberta; fecha com Esc. */
async function numeroDe(page: Page, id: string): Promise<number> {
  await seta(page).click();
  const numero = opcao(page, id).getByTestId("faixa-numero");
  await expect(numero).toHaveText(/\d/); // a conta chega depois da lista
  const texto = await numero.innerText();
  await page.keyboard.press("Escape");
  return Number(texto.replace(/\D/g, ""));
}

// AS-13 (B-7, R-10, A-4): no Dashboard, a linha de cada factory é o `execucoes.total` do porFactory do servidor; Todas é o total; a soma passa do total só quando uma execução conta em duas.
test("AS-13 (B-7, R-10, A-4): no Dashboard, o número de cada linha é o do porFactory do servidor, e Todas é o total", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  // conta: o período é o padrão da página (sem `periodo=` na URL), o mesmo que o servidor devolve sem parâmetro
  const painel = await app.json("/api/dashboard");
  await page.goto(app.url("/"));
  await expect(page.getByTestId("faixa-seta")).toBeVisible();
  expect(await numeroDe(page, "todas")).toBe(painel.execucoes.total);
  expect(await numeroDe(page, "padaria")).toBe(painel.porFactory.padaria.execucoes.total);
  let soma = 0;
  for (const f of DECLARADAS) soma += await numeroDe(page, f.id);
  soma += await numeroDe(page, "sem-factory");
  expect(soma).toBeGreaterThanOrEqual(painel.execucoes.total);
});

// AS-14 (B-9, A-4): em FinOps, a linha de cada factory é o custo dela em dólar, e a soma fecha no total em nanodólares.
test("AS-14 (B-9, A-4): em FinOps, cada linha da factory diz o custo dela em dólar, e a soma fecha no total", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  const conta = await app.json("/api/finops?period=mes");
  const padaria = conta.byFactory.find((x: any) => x.key === "padaria");
  // a linha de cada factory traz o custo no bloco `metric` (nanodólares): dólar = nanoUsd / 1e9
  // conta: `usd` da Padaria em byFactory (porCusto, lib/barras.ts), com duas casas, como a tela escreve
  const esperado = `≈ US$ ${((padaria?.metric.nanoUsd ?? 0) / 1e9).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  await page.goto(app.url("/finops?period=mes"));
  await seta(page).click();
  expect(await opcao(page, "padaria").getByTestId("faixa-numero").innerText()).toBe(esperado);
  await page.keyboard.press("Escape");
  const soma = conta.byFactory.reduce((s: number, x: any) => s + (x.metric.nanoUsd ?? 0), 0);
  expect(soma).toBe(conta.total.nanoUsd);
});

// AS-15 (legado): resposta do Dashboard sem porFactory deixa a linha sem número e a lista aberta.
test("AS-15 (legado): no Dashboard, resposta sem porFactory deixa a linha sem número e a lista aberta", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  // a resposta do servidor de prova é lida antes da página abrir: o pedido da tela não depende do servidor no meio do teste
  const corpo = await app.json("/api/dashboard?periodo=semana");
  delete corpo.porFactory;
  await page.route(/\/api\/dashboard(\?|$)/, (rota) => rota.fulfill({ json: corpo }));
  await page.goto(app.url("/"));
  await expect(page.getByTestId("faixa-seta")).toBeVisible();
  await seta(page).click();
  await expect(opcao(page, "padaria")).toBeVisible();
  await expect(opcao(page, "padaria").getByTestId("faixa-numero")).toHaveText(""); // sem porFactory: sem número, nunca zero
  await page.keyboard.press("Escape");
});
