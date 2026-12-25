// Barra da sprint (tarefa 302, pedido do dono de 25/12): o nome da factory com o prefixo "Factory" em linha própria, o marcador ◌ em Planejada,
// e a página sem rolar a 1272 × 649 com um nome longo. Dados inventados ("Loja Aurora"). Cada caso usa uma pasta temporária nova.
// Pasta de destino: tests/e2e/sprints-barra.spec.ts (arquivo novo; não altera tests/e2e/sprints.spec.ts).
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "./app";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const FABRICA = "loja-aurora";
/** Nome inventado, com o mesmo porte do real (cerca de 30 caracteres); com o prefixo "Factory " passa de 40. */
const NOME_LONGO = "Loja Aurora Observatório Central";
/** 22/12/2026 15:00 em São Paulo: Sprint 26, de 14/12 a 25/12, ainda não iniciada (estado Planejada). */
const AGORA = "2026-12-22T15:00:00-03:00";

/** Pasta nova do registro, com a factory inventada e o nome longo. Nada vai para a pasta real da Factory. */
function registro(): string {
  const dir = mkdtempSync(join(tmpdir(), "barra-e2e-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: FABRICA, sigla: "LAU" }) + "\n");
  return dir;
}
const ambiente = (dir: string) => ({ OBS_AGILE: dir, FABRICA_DESEMPENHO_DIR: dir, OBS_NOW: AGORA });

/** A rota só nomeia factory com história; a inventada não tem tarefa, então a resposta real ganha o nome dela. */
async function nomear(page: import("@playwright/test").Page): Promise<void> {
  await page.route(/\/api\/agile(\?|$)/, async (rota) => {
    const resposta = await rota.fetch();
    const corpo = await resposta.json();
    corpo.factories = [...corpo.factories.filter((f: { id: string }) => f.id !== FABRICA), { id: FABRICA, nome: NOME_LONGO, sigla: "LAU" }];
    await rota.fulfill({ response: resposta, json: corpo });
  });
}

/** Quantas linhas visuais têm os filhos diretos. A barra centra na vertical: conta pelo centro (botão de 32 px e texto de 18 px têm tops diferentes). */
async function linhasDaBarra(barra: import("@playwright/test").Locator): Promise<number> {
  const meios = (await barra.locator(":scope > *").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => r.top + r.height / 2))).sort((a, b) => a - b);
  return meios.reduce((n, y, i) => (i === 0 || y - meios[i - 1]! > 12 ? n + 1 : n), 0);
}

// BR-1 (B-1, B-2): a 1272 × 649, com o nome longo, a página não rola, o nome ocupa a linha inteira e a barra tem no máximo três linhas.
test("BR-1 B-1 B-2 a 1272 × 649, com nome longo, a página cabe sem rolar e o nome tem linha própria", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  await nomear(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url(`/agile?factory=${FABRICA}`));
  const barra = page.getByTestId("sprint-barra");
  const nome = barra.getByTestId("sprint-factory");
  // se o nome não aparecer, a fonte do nome (ver Dúvidas no body.md) não é a que o teste supõe: falha aqui, não no resto
  await expect(nome).toHaveText(`Factory ${NOME_LONGO}`);
  // a página: o rodapé fica dentro da janela (esqueleto da carga é mais alto que a página pronta: espera assentar)
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight), { timeout: 15_000 }).toBeLessThanOrEqual(649);
  // o nome em linha própria: o título desce abaixo do nome inteiro
  const caixaNome = (await nome.boundingBox())!;
  const caixaTitulo = (await barra.locator(".sprint-titulo").boundingBox())!;
  expect(caixaTitulo.y, "o título fica na mesma linha do nome").toBeGreaterThanOrEqual(caixaNome.y + caixaNome.height - 1);
  // o resto da barra em até duas linhas, além da do nome
  expect(await linhasDaBarra(barra), "a barra quebra em mais de três linhas").toBeLessThanOrEqual(3);
  expect(await barra.evaluate((e) => e.scrollWidth - e.clientWidth), "a barra corta").toBeLessThanOrEqual(0);
});

// BR-2 (B-3): o estado Planejada leva o marcador ◌ e o mesmo texto de hoje, nos três idiomas; Em andamento não muda.
test("BR-2 B-3 o estado Planejada leva ◌ em português, espanhol e inglês", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  await nomear(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  const esperado: Record<string, string> = { pt: "◌ Planejada", es: "◌ Planificada", en: "◌ Planned" };
  for (const [idioma, texto] of Object.entries(esperado)) {
    // o idioma da escolha vem do cookie
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    await page.goto(app.url(`/agile?factory=${FABRICA}`));
    await expect(page.getByTestId("sprint-barra").locator(".sprint-estado"), idioma).toHaveText(texto);
  }
});

// BR-3 (B-1, B-4): a 984 × 662 e a 390 × 844, com o nome longo, nada corta nem rola para o lado, e o botão principal tem 44 px abaixo de 1200.
test("BR-3 B-1 B-4 a 984 × 662 e 390 × 844, com nome longo, nada corta, nada rola para o lado e o botão tem 44 px abaixo de 1200", async ({ page, start }) => {
  const app = await start({ env: ambiente(registro()) });
  for (const [largura, altura] of [
    [984, 662],
    [390, 844],
  ] as const) {
    const rotulo = `${largura}x${altura}`;
    await nomear(page);
  await page.setViewportSize({ width: largura, height: altura });
    await page.goto(app.url(`/agile?factory=${FABRICA}`));
    const barra = page.getByTestId("sprint-barra");
    await expect(barra.getByTestId("sprint-factory"), rotulo).toHaveText(`Factory ${NOME_LONGO}`);
    const botao = barra.getByRole("button", { name: /Iniciar a Sprint|Fechar a sprint/ });
    await expect(botao, rotulo).toBeVisible();
    const caixa = (await botao.boundingBox())!;
    expect(caixa.x, `${rotulo} botão corta à esquerda`).toBeGreaterThanOrEqual(0);
    expect(caixa.x + caixa.width, `${rotulo} botão fora da janela`).toBeLessThanOrEqual(largura);
    expect(caixa.y + caixa.height, `${rotulo} botão abaixo da janela`).toBeLessThanOrEqual(altura);
    expect(caixa.height, `${rotulo} botão com menos de 44 px`).toBeGreaterThanOrEqual(44);
    expect(await barra.evaluate((e) => e.scrollWidth - e.clientWidth), `${rotulo} barra corta`).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${rotulo} rola para o lado`).toBeLessThanOrEqual(0);
  }
});

// BR-4 (B-1): sem factory escolhida, a barra diz "Sem factory" e não ganha o prefixo.
test("BR-4 B-1 sem factory, a barra diz Sem factory, sem o prefixo", async ({ page, start }) => {
  const dir = registro();
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "factory", id: "sem-factory", sigla: "SEM" }) + "\n");
  const app = await start({ env: ambiente(dir) });
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/agile"));
  await expect(page.getByTestId("sprint-barra").getByTestId("sprint-factory")).toHaveText("Sem factory");
});

// BR-5: o nome declarado que já começa por "Factory" não ganha o prefixo de novo.
for (const nome of ["Factory Loja Aurora", "Factory"]) {
  test(`BR-5 o nome "${nome}" aparece sem repetir o prefixo`, async ({ page, start }) => {
    const app = await start({ env: ambiente(registro()) });
    await page.route(/\/api\/agile(\?|$)/, async (rota) => {
      const resposta = await rota.fetch();
      const corpo = await resposta.json();
      corpo.factories = [...corpo.factories.filter((f: { id: string }) => f.id !== FABRICA), { id: FABRICA, nome, sigla: "LAU" }];
      await rota.fulfill({ response: resposta, json: corpo });
    });
    await page.setViewportSize({ width: 1272, height: 649 });
    await page.goto(app.url(`/agile?factory=${FABRICA}`));
    await expect(page.getByTestId("sprint-barra").getByTestId("sprint-factory")).toHaveText(nome);
  });
}
