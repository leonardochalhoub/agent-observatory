// Tarefa 291, folha execucoes-e-traces: Execuções e Traces seguem a factory da faixa.
// Recorte dos casos AS-n de abas-no-servidor (só as duas abas desta folha). Servidor de prova com OBS_FACTORIES gerado no teste.
// Factories, números e frases: só nomes inventados. Cada número tem a conta ao lado.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { FACTORIES } from "./agile-epicos-cena";

// 1440 × 900: a 1280 o botão de idioma some da barra, e a faixa tem de estar à vista
test.use({ viewport: { width: 1440, height: 900 } });

/** 200 ms: a troca na tela (o dado antigo já está na tela). */
/** 1 s: janela de colisão (B-7 e AS-4). */
const COLISAO_MS = 1_000;
/** 40 px: o título fica até 40 px abaixo do topo da faixa (a faixa começa a 48 px da página, medido em Execuções e Traces). */
const FAIXA_PX = 40;
/** 65 letras: id acima de 64 caracteres (`^[\w-]{1,64}$`), inválido; a página ignora e a lista segue inteira (AS-1). */
const LETRAS_DEMAIS = 65;

const DECLARADAS = FACTORIES.filter((f) => f.id !== "sem-factory").map((f) => ({ ...f, repo: f.id === "padaria" ? "f-tree" : `repo-${f.id}` }));

/** factories.yaml com as seis factories inventadas, por OBS_FACTORIES (o mesmo de comFactories da folha 1). */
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

/** Abre a lista e escolhe a factory (id) pelo que a pessoa vê. */
async function escolhe(page: Page, id: string) {
  await seta(page).click();
  await expect(opcao(page, id)).toBeVisible();
  await clicaNoPonto(page, opcao(page, id));
}

/** O número escrito na linha (faixa-numero), com a lista aberta; fecha com Esc. */
async function numeroDe(page: Page, id: string): Promise<number> {
  await seta(page).click();
  const texto = await opcao(page, id).getByTestId("faixa-numero").innerText();
  await page.keyboard.press("Escape");
  return Number(texto.replace(/\D/g, ""));
}

/** A factory declarada sem execução nem trace no período: o servidor de prova a devolve com zero (porFactory). */
async function semNada(app: any): Promise<{ id: string; nome: string } | undefined> {
  const runs = await app.json("/api/runs?limit=1");
  const traces = await app.json("/api/traces");
  return DECLARADAS.find((f) => runs.porFactory?.[f.id] === 0 && (traces.porFactory?.[f.id] ?? 0) === 0);
}

// AS-1 (entrada, G): factory malformada é ignorada; desconhecida diz o id e oferece Todas as factories.
test("AS-1 (G entrada): em Execuções, factory de 65 letras é ignorada, e uma desconhecida diz o id", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await page.goto(app.url(`/execucoes?factory=${"a".repeat(LETRAS_DEMAIS)}`));
  await expect(page.getByTestId("run-count")).toBeVisible(); // a lista inteira, como sem factory
  await expect(page.getByText(/^A factory «/)).toHaveCount(0);
  await page.goto(app.url("/execucoes?factory=nada-aqui"));
  await expect(page.getByText("A factory «nada-aqui» ainda não tem execuções.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Todas as factories" })).toBeVisible();
});

// AS-2 (legado, G): endereços antigos abrem como hoje; traces com factory= leva o parâmetro ao pedido.
test("AS-2 (G legado): /traces?factory=padaria abre filtrado, e /execucoes?tarefa=10 abre como antes", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await page.goto(app.url("/traces?factory=padaria"));
  await expect(page.getByTestId("traces-contador")).toBeVisible(); // primeiro carregamento antes de contar pedidos
  const pedidos: string[] = [];
  page.on("request", (r) => {
    if (/\/api\/traces/.test(r.url())) pedidos.push(r.url());
  });
  await page.reload();
  await expect(page.getByTestId("traces-contador")).toBeVisible();
  expect(pedidos.some((u) => new URL(u).searchParams.get("factory") === "padaria")).toBe(true);
  await page.goto(app.url("/execucoes?tarefa=10"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Execuções");
});

// AS-3 (falha de números, G): resposta sem porFactory deixa o número vazio, sem quebrar a lista.
test("AS-3 (G falha): em Execuções, resposta sem porFactory deixa a linha sem número e a lista aberta", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await page.route(/\/api\/runs\?(?!.*factory=).*$/, async (rota) => {
    const r = await rota.fetch();
    const corpo = await r.json();
    delete corpo.porFactory;
    return rota.fulfill({ json: corpo });
  });
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-count")).toBeVisible();
  await seta(page).click();
  await expect(opcao(page, "padaria")).toBeVisible();
  await expect(opcao(page, "padaria").getByTestId("faixa-numero")).toHaveText(""); // sem porFactory: sem número, nunca zero
  await page.keyboard.press("Escape");
});

// AS-4 (colisão, G): três trocas em menos de 1 s mostram só a última.
test("AS-4 (G colisão): três trocas seguidas em Execuções mostram só a última", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-count")).toBeVisible();
  const inicio = Date.now();
  await escolhe(page, "padaria");
  await escolhe(page, "horta");
  await escolhe(page, "sem-factory");
  expect(Date.now() - inicio, "as três trocas cabem na janela de colisão").toBeLessThan(COLISAO_MS);
  await expect(page).toHaveURL(/factory=sem-factory/, { timeout: 5_000 });
  const esperado = (await app.json("/api/runs?factory=sem-factory&periodo=semana&limit=1")).count;
  await expect(page.getByTestId("run-count")).toContainText(String(esperado), { timeout: 5_000 });
});

// AS-5 (falha, R-16, B-2): o pedido novo com factory falha; o dado antigo sai e entra o erro, em Execuções e em Traces.
test("AS-5 (R-16, B-2, G falha): quando o pedido com factory falha, o dado antigo sai e entra o erro", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-item").first()).toBeVisible();
  await page.route(/\/api\/runs\?.*factory=padaria/, (rota) => rota.fulfill({ status: 500, body: "" }));
  await escolhe(page, "padaria");
  await expect(page.getByTestId("run-item")).toHaveCount(0, { timeout: 5_000 });
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  await page.goto(app.url("/traces"));
  await expect(page.getByTestId("trace-linha").first()).toBeVisible();
  await page.route(/\/api\/traces\?.*factory=padaria/, (rota) => rota.fulfill({ status: 500, body: "" }));
  await escolhe(page, "padaria");
  await expect(page.getByTestId("trace-linha")).toHaveCount(0, { timeout: 5_000 });
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
});

// AS-6 (real, B-3): factory declarada sem execução nem trace diz o nome nas abas de Execuções e Traces.
test("AS-6 (B-3, real): factory sem execução diz o nome em Execuções e em Traces", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  const vazia = await semNada(app);
  expect(vazia, "uma factory declarada sem execução e sem trace no servidor de prova (repositório que não existe nas fixtures)").toBeDefined();
  const nome = vazia!.nome.replace(/^Factory /, "");
  await page.goto(app.url("/execucoes"));
  await escolhe(page, vazia!.id);
  await expect(page.getByText(`A factory «${nome}» ainda não tem execuções.`)).toBeVisible();
  await expect(page.getByRole("button", { name: "Todas as factories" })).toBeVisible();
  await page.goto(app.url("/traces"));
  await escolhe(page, vazia!.id);
  await expect(page.getByText(`A factory «${nome}» ainda não tem traces.`)).toBeVisible();
  await expect(page.getByRole("button", { name: "Todas as factories" })).toBeVisible();
});

// AS-7 (B-1, B-2, D5): ao trocar, o dado antigo fica na tela marcado como ocupado até o novo chegar, em Execuções e em Traces.
test("AS-7 (B-1, B-2, D5): em Execuções e em Traces, o dado antigo fica marcado como ocupado até o novo chegar", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  for (const [caminho, rota, marca] of [
    ["/execucoes", /\/api\/runs\?.*factory=padaria/, "run-item"],
    ["/traces", /\/api\/traces\?.*factory=padaria/, "trace-linha"],
  ] as const) {
    await page.goto(app.url(caminho));
    await expect(page.getByTestId(marca).first()).toBeVisible(); // primeiro carregamento antes de contar
    const antes = await page.getByTestId(marca).count();
    expect(antes).toBeGreaterThan(0);
    // o pedido da Padaria segura até a gente soltar: a tela tem de mostrar o dado antigo enquanto isso
    let solta!: () => void;
    const segura = new Promise<void>((r) => (solta = r));
    await page.route(rota, async (r) => {
      await segura;
      await r.continue();
    });
    await escolhe(page, "padaria");
    await expect(page.locator('[aria-busy="true"]').first(), caminho).toBeVisible({ timeout: 5_000 }); // o pedido está seguro: o prazo não muda o que se prova
    await expect(page.getByTestId(marca), caminho).toHaveCount(antes);
    solta(); // a promessa é solta: o pedido segue e a tela se atualiza
    await expect(page.locator('[aria-busy="true"]'), caminho).toHaveCount(0, { timeout: 5_000 });
    await page.unroute(rota);
  }
});

// AS-8 (B-4, R-3): o nome da aba é o único h1, dentro da faixa, em Execuções e em Traces.
test("AS-8 (B-4, R-3): Execuções e Traces têm um h1 só, o nome da aba, dentro da faixa", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  for (const [caminho, titulo] of [
    ["/execucoes", "Execuções"],
    ["/traces", "Traces"],
  ] as const) {
    await page.goto(app.url(caminho));
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1, caminho).toHaveCount(1);
    await expect(h1, caminho).toHaveText(titulo);
    await expect(page.getByTestId("faixa").getByRole("heading", { level: 1 }), caminho).toHaveCount(1);
    const faixa = (await page.getByTestId("faixa").boundingBox())!;
    const caixa = (await h1.boundingBox())!;
    expect(caixa.y - faixa.y, `${caminho}: o título fica no alto da faixa`).toBeLessThan(FAIXA_PX);
  }
});

// AS-10 (B-7, R-10, A-4): em Execuções e em Traces, o número de cada linha é o porFactory do servidor, e Todas é o total.
test("AS-10 (B-7, R-10, A-4): o número de cada linha é o porFactory do servidor, e Todas é o total", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  // As abas abrem no recorte Semana; o servidor de execuções, sem período, devolve a lista inteira.
  const runs = await app.json("/api/runs?periodo=semana&limit=1");
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-count")).toBeVisible();
  expect(await numeroDe(page, "todas")).toBe(runs.count); // conta: `count`, as execuções sem factory escolhida
  expect(await numeroDe(page, "padaria")).toBe(runs.porFactory.padaria);
  // conta do anexo: uma execução de duas factories conta nas duas, então a soma pode passar do total
  let soma = 0;
  for (const f of DECLARADAS) soma += await numeroDe(page, f.id);
  soma += await numeroDe(page, "sem-factory");
  expect(soma).toBeGreaterThanOrEqual(runs.count);

  const traces = await app.json("/api/traces?periodo=semana");
  await page.goto(app.url("/traces"));
  await expect(page.getByTestId("traces-contador")).toBeVisible();
  expect(await numeroDe(page, "todas")).toBe(traces.count);
  expect(await numeroDe(page, "padaria")).toBe(traces.porFactory.padaria);
});

// AS-13 (B-8, R-10, D11): em Execuções, o pé da lista diz que uma execução de mais de uma factory conta em cada uma.
test("AS-13 (B-8, R-10, D11): em Execuções, com uma factory escolhida, o pé diz que a execução conta em cada factory", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-count")).toBeVisible();
  await escolhe(page, "padaria");
  await expect(page.getByText("Uma execução que trabalhou para mais de uma factory conta em cada uma.")).toBeVisible();
});
