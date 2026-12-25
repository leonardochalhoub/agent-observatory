// Tarefa 291, folha desempenho-na-factory: a aba Desempenho segue a factory da faixa (só os casos dela).
// Servidor de prova com OBS_FACTORIES (como abas-no-servidor): Padaria declara o repositório f-tree das fixtures.
// Factories, números e frases: só nomes inventados. Cada número tem a conta ao lado.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { FACTORIES } from "./agile-epicos-cena";
import { RESPOSTA } from "./desempenho-tela-cena";

// 1440 × 900: a faixa tem de estar à vista (como na folha abas-no-servidor)
test.use({ viewport: { width: 1440, height: 900 } });

/** 1 s: janela de colisão. */
/** 40 px: a altura da faixa. Um título nela tem `y` menor que isso. */
const FAIXA_PX = 40;
/** 65 letras: até 64 o id é válido. */
const LETRAS_DEMAIS = 65;

const DECLARADAS = FACTORIES.filter((f) => f.id !== "sem-factory").map((f) => ({ ...f, repo: f.id === "padaria" ? "f-tree" : `repo-${f.id}` }));
const nomeDe = (id: string) => FACTORIES.find((f) => f.id === id)!.nome;
/** Sem o prefixo "Factory ", como a frase pede. */
const semPrefixo = (nome: string) => nome.replace(/^Factory /, "");

/** factories.yaml com as seis factories inventadas, por OBS_FACTORIES (o padrão de comFactories da folha 1). */
function fabricas(): string {
  const dir = mkdtempSync(join(tmpdir(), "obs-desempenho-"));
  const arquivo = join(dir, "factories.yaml");
  writeFileSync(arquivo, DECLARADAS.map((f) => `- id: ${f.id}\n  nome: ${f.nome}\n  resumo: Inventada.\n  repos: [${f.repo}]\n`).join(""));
  return arquivo;
}

const seta = (page: Page) => page.getByTestId("faixa-seta");
const opcao = (page: Page, id: string) => page.locator(`[data-testid="faixa-lista"] [role="option"][data-id="${id}"]`);
const linhas = (page: Page) => page.locator("tr[data-tarefa]");

/** As fixtures não têm tarefa medida: a rota devolve tarefas inventadas, com uma quantidade por factory. */
const POR_FACTORY: Record<string, number> = { padaria: 3, horta: 2, "sem-factory": 1 };
async function comTarefas(page: Page) {
  await page.route("**/api/desempenho?*", (rota) => {
    const id = new URL(rota.request().url()).searchParams.get("factory");
    const tarefas = id ? RESPOSTA.tarefas.slice(0, POR_FACTORY[id] ?? 0) : RESPOSTA.tarefas;
    return rota.fulfill({ json: { ...RESPOSTA, tarefas, porFactory: POR_FACTORY } });
  });
}

/** Clica onde o alvo está, mesmo com a lista aberta cobrindo a página (o fundo intercepta o clique do elemento). */
async function clicaNoPonto(page: Page, alvo: Locator) {
  const c = (await alvo.boundingBox())!;
  await page.mouse.click(c.x + c.width / 2, c.y + c.height / 2);
}

/** Abre a lista e escolhe a factory (id) pelo que a pessoa vê. */
async function escolhe(page: Page, id: string) {
  // a lista pode ser remontada enquanto a página termina de carregar: tenta de novo até o clique valer
  await expect(async () => {
    if (!(await opcao(page, id).isVisible())) await seta(page).click();
    const c = await opcao(page, id).boundingBox({ timeout: 1_000 });
    await page.mouse.click(c!.x + c!.width / 2, c!.y + c!.height / 2);
  }).toPass({ timeout: 20_000 });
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

/** A factory declarada sem tarefa medida no período (mês): o servidor de prova a devolve com zero (porFactory). */
async function semTarefa(app: any): Promise<{ id: string; nome: string } | undefined> {
  const pedido = await app.json("/api/desempenho?periodo=mes");
  return DECLARADAS.find((f) => pedido.porFactory?.[f.id] === 0);
}

// DN-1 (B-1, D5): a factory escolhida muda a tela na hora; o dado antigo fica marcado até o novo chegar.
test("DN-1 (B-1, D5): em Desempenho, a factory escolhida manda factory= e o dado antigo fica marcado até o novo chegar", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await comTarefas(page);
  await page.goto(app.url("/desempenho?visao=tarefas"));
  await expect(linhas(page).first()).toBeVisible();
  const antes = await linhas(page).count();
  expect(antes).toBeGreaterThan(0);
  // o pedido da Padaria fica seguro até o teste soltar: a tela mostra o dado antigo
  let solta!: () => void;
  const segura = new Promise<void>((r) => (solta = r));
  const pedidos: string[] = [];
  await page.route(/\/api\/desempenho\?.*factory=padaria/, async (rota) => {
    pedidos.push(rota.request().url());
    await segura;
    await rota.fallback();
  });
  await escolhe(page, "padaria");
  await expect(page.locator('[aria-busy="true"]').first()).toBeVisible({ timeout: 5_000 });
  // conta: opacidade .55 no conteúdo marcado como antigo
  expect(await page.locator('[aria-busy="true"]').first().evaluate((e) => getComputedStyle(e).opacity)).toBe("0.55");
  await expect(linhas(page)).toHaveCount(antes);
  solta();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 5_000 });
  expect(pedidos.some((u) => new URL(u).searchParams.get("factory") === "padaria")).toBe(true);
});

// DN-2 (B-2, R-16): o pedido novo com factory que falha; o dado antigo sai e entra o erro.
test("DN-2 (B-2, R-16): quando o pedido com factory falha, em Desempenho o dado antigo sai e entra o erro com Tentar de novo", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await comTarefas(page);
  await page.goto(app.url("/desempenho?visao=tarefas"));
  await expect(linhas(page).first()).toBeVisible();
  await page.route(/\/api\/desempenho\?.*factory=padaria/, (rota) => rota.fulfill({ status: 500, body: "{}" }));
  await escolhe(page, "padaria");
  await expect(linhas(page)).toHaveCount(0, { timeout: 5_000 });
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
});

// DN-3 (B-3, E): factory sem tarefa medida no período diz a frase com o nome e oferece Todas as factories.
test("DN-3 (B-3, E): em Desempenho, factory sem tarefa medida diz a frase com o nome, e oferece Todas as factories", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  const vazia = await semTarefa(app);
  expect(vazia, "uma factory declarada sem tarefa medida no mês (servidor de prova)").toBeDefined();
  await page.goto(app.url("/desempenho?visao=tarefas"));
  await escolhe(page, vazia!.id);
  // o período entra pelo rótulo do botão de período escolhido (mês)
  await expect(page.getByText(new RegExp(`^A factory «${semPrefixo(vazia!.nome)}» não tem tarefas medidas em [^.]+\\.$`))).toBeVisible();
  await expect(page.getByRole("button", { name: "Todas as factories" })).toBeVisible();
});

// DN-4 (B-4, R-3, D1): o nome da aba é o único h1 da página e está dentro da faixa, no alto.
test("DN-4 (B-4, R-3, D1): em Desempenho, o nome da aba é o único h1 e está dentro da faixa, no alto", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await page.goto(app.url("/desempenho"));
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveCount(1);
  await expect(h1).toHaveText("Desempenho");
  await expect(page.getByTestId("faixa").getByRole("heading", { level: 1 })).toHaveText("Desempenho");
  const faixa = (await page.getByTestId("faixa").boundingBox())!;
  expect((await h1.boundingBox())!.y - faixa.y, "o título fica no alto da faixa").toBeLessThan(FAIXA_PX);
});

// DN-5 (B-7, R-7, R-10): a linha de cada factory é o porFactory do servidor sem factory=; Todas é o total.
test("DN-5 (B-7, R-7, R-10): em Desempenho, o número de cada linha é o do servidor sem factory, e Todas é o total", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  const sem = await app.json("/api/desempenho?periodo=mes");
  await page.goto(app.url("/desempenho?visao=tarefas&factory=padaria"));
  await expect(page.getByTestId("periodo-mes")).toBeVisible();
  expect(await numeroDe(page, "todas")).toBe(sem.tarefas.length);
  expect(await numeroDe(page, "padaria")).toBe(sem.porFactory.padaria);
  // conta: uma tarefa tem uma factory só, então as linhas das factories mais Sem factory fecham no total
  let soma = 0;
  for (const f of DECLARADAS) soma += await numeroDe(page, f.id);
  soma += await numeroDe(page, "sem-factory");
  expect(soma).toBe(sem.tarefas.length);
});

// DN-6 (B-7): a linha fica vazia enquanto o pedido sem factory não chega, nunca com zero.
test("DN-6 (B-7): em Desempenho, a linha da lista fica sem número enquanto o pedido sem factory não chega", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  const sem = await app.json("/api/desempenho?periodo=mes");
  await page.route(/\/api\/desempenho\?(?!.*factory=).*$/, async (rota) => {
    await new Promise((r) => setTimeout(r, 1_500));
    await rota.continue();
  });
  await page.goto(app.url("/desempenho?visao=tarefas&factory=padaria"));
  await expect(page.getByTestId("periodo-mes")).toBeVisible();
  await seta(page).click();
  await expect(opcao(page, "padaria")).toBeVisible();
  await expect(opcao(page, "padaria").getByTestId("faixa-numero")).toHaveText("");
  await page.keyboard.press("Escape");
  expect(await numeroDe(page, "padaria")).toBe(sem.porFactory.padaria);
});

// DN-7 (falha de números, B-7): resposta sem porFactory deixa a linha sem número, sem zero e sem quebrar a lista.
test("DN-7 (B-7 falha): em Desempenho, resposta sem porFactory deixa a linha sem número e a lista aberta", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await page.route(/\/api\/desempenho\?(?!.*factory=).*$/, async (rota) => {
    const r = await rota.fetch();
    const corpo = await r.json();
    delete corpo.porFactory;
    return rota.fulfill({ json: corpo });
  });
  await page.goto(app.url("/desempenho?visao=tarefas&factory=padaria"));
  await expect(page.getByTestId("periodo-mes")).toBeVisible();
  await seta(page).click();
  await expect(opcao(page, "padaria")).toBeVisible();
  await expect(opcao(page, "padaria").getByTestId("faixa-numero")).toHaveText("");
  await page.keyboard.press("Escape");
});

// DN-8 (colisão, B-1): três trocas seguidas em Desempenho mostram só a última.
test("DN-8 (colisão, B-1): três trocas seguidas em Desempenho mostram só a última", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await comTarefas(page);
  await page.goto(app.url("/desempenho?visao=tarefas"));
  await expect(linhas(page).first()).toBeVisible();
  await escolhe(page, "padaria");
  await escolhe(page, "horta");
  await escolhe(page, "sem-factory");
  await expect(page).toHaveURL(/factory=sem-factory/, { timeout: 5_000 });
  await expect(linhas(page)).toHaveCount(POR_FACTORY["sem-factory"], { timeout: 5_000 });
});

// DN-9 (entrada, B-3): factory de 64 letras é ignorada; uma desconhecida diz o id e oferece Todas as factories.
test("DN-9 (entrada, B-3): em Desempenho, factory de 64 letras é ignorada, e uma desconhecida diz o id", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await page.goto(app.url(`/desempenho?visao=tarefas&factory=${"a".repeat(LETRAS_DEMAIS)}`));
  await expect(page.getByTestId("periodo-mes")).toBeVisible();
  await expect(page.getByText(/^A factory «/)).toHaveCount(0);
  await page.goto(app.url("/desempenho?visao=tarefas&factory=nada-aqui"));
  await expect(page.getByText(/^A factory «nada-aqui» não tem tarefas medidas em /)).toBeVisible();
  await expect(page.getByRole("button", { name: "Todas as factories" })).toBeVisible();
});
