// Folha link-de-arquivo: "Baixar imagem" (tarefa) e "Baixar apresentação" (Tokenomics) com factory e período escolhidos.
// O clique completa os links comuns com factory e período; um link de arquivo (download ou blob:) tem de sair inteiro.
// Dados INVENTADOS: "Factory Horta do Bairro", "Horta Vizinha", "Padaria Aurora" (tokenomics-dados.ts), tarefa 77 "Canteiro novo".
import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { cena, quadroFalso } from "./dashboard-cena";
import { abreTarefa, ESTADOS, arvore, espia, grupo } from "./imagem";
import { DADOS } from "./tokenomics-dados";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });

/** Aperta o botão e espera o arquivo: o download tem de chegar inteiro (failure nulo), não só aparecer. */
async function baixaInteiro(page: Page, botao: Locator) {
  const chega = page.waitForEvent("download", { timeout: 60_000 });
  await botao.click();
  const arquivo = await chega;
  expect(await arquivo.failure(), "o download chega inteiro").toBeNull();
  return { nome: arquivo.suggestedFilename(), bytes: readFileSync((await arquivo.path())!) };
}

test("LA-1 (B-1): com uma factory escolhida, Baixar imagem da tarefa entrega um PNG inteiro", async ({ page, start }) => {
  await espia(page);
  await arvore(page, 5);
  const app = await start();
  await abreTarefa(page, app, [grupo(1, app.runId("tree-main"), { titulo: "Canteiro novo", estado: "working", estadoAgente: ESTADOS[7] })]);
  await page.goto(app.url("/tarefas/77?factory=horta"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Canteiro novo");
  const botao = page.getByTestId("baixar-imagem");
  await expect(botao).toHaveCount(1);
  const imagem = await baixaInteiro(page, botao);
  expect(imagem.bytes.subarray(0, 8).toString("hex"), "assinatura PNG").toBe("89504e470d0a1a0a");
  expect(imagem.nome).toMatch(/\.png$/);
});

const fabrica = (id: string, nome: string) => ({ id, nome, resumo: "", repos: [], estado: "trabalhando", agentesAgora: 1, ultimaAtividade: "2026-12-24T14:55:00Z", execucoes: 5, concluidas: 1, tarefas: [], partes: [], listas: { execucoes: 0, traces: 0 } });
const fabricas = (periodo: string) => ({
  periodo: { chave: periodo, rotulo: periodo },
  avisos: [],
  factories: [fabrica("padaria", "Padaria Aurora"), fabrica("horta", "Horta Vizinha")],
  sem: { ...fabrica("sem-factory", "Sem factory"), estado: "parada", agentesAgora: 0, ultimaAtividade: null, execucoes: 0, concluidas: 0 },
});

test("LA-2 (B-1): com factory e período escolhidos, Baixar apresentação da Tokenomics entrega o HTML", async ({ page, start }) => {
  const app = await start();
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.setViewportSize({ width: 1272, height: 649 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricas(new URL(r.request().url()).searchParams.get("periodo") ?? "intervalo") }));
  await cena(page, { quadro: (p) => quadroFalso(p) });
  await page.goto(app.url("/tokenomics?factory=padaria&periodo=intervalo&de=2026-12-21&ate=2026-12-23"));
  const botao = page.getByTestId("baixar-apresentacao");
  await expect(botao).toBeVisible();
  await botao.click();
  await page.locator("dialog[open]").getByText(/16:9/).click();
  const chega = page.waitForEvent("download", { timeout: 60_000 });
  await page.getByTestId("baixar-ir").click();
  const arquivo = await chega;
  expect(await arquivo.failure(), "o download chega inteiro").toBeNull();
  expect(arquivo.suggestedFilename()).toMatch(/^tokenomics-.*\.html$/);
  expect(readFileSync((await arquivo.path())!, "utf8"), "o arquivo é uma página HTML").toMatch(/^\s*<!doctype html/i);
});
