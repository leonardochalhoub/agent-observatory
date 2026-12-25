// Folha config-neutra, parte da tela (tarefa 278): sem o Orca instalado, a linha dele na aba Ingestão diz que ele é opcional,
// em marca neutra, sem hora e sem alerta no alto (A-4). O Orca que já foi lido e parou continua com a frase de parada.
// Dados inventados (fontes-leitura.ts). Contagem: TELA-1..4 (4 testes); eval por prefixo: -g "TELA-". Folha config-neutra-orca.
import type { Fonte, Leitura } from "../../src/lib/fontes";
import { expect, test } from "./app";
import { abreEm, ha, leitura } from "./fontes-leitura";

const FRASE = "O Orca não foi encontrado. Ele é opcional: sem ele, Tarefas e Quadro ficam vazios.";
const FRASE_ES = "No se encontró Orca. Es opcional: sin él, Tareas y Tablero quedan vacíos.";
const FRASE_EN = "Orca was not found. It is optional: without it, Tasks and Board stay empty.";

/** Leitura sem Orca: a fonte fica com zero tarefas e sem partes. `orcaAusente` é o campo novo da folha config-neutra (ainda fora do tipo Leitura). */
function semOrca(): Partial<Leitura> {
  const fontes = leitura().fontes.map((f: Fonte) => (f.id === "orca" ? { ...f, quantos: 0, partes: [], ultima: null } : f));
  const patch = { fontes, orcaAusente: true };
  return patch;
}

test("TELA-1 (A-4): sem Orca, a linha dele diz que é opcional, em marca neutra, sem hora e sem alerta no alto", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt", semOrca());
  const linha = page.getByTestId("fonte-orca");
  await expect(linha.locator("summary")).toContainText(FRASE);
  await expect(linha).toHaveAttribute("data-marca", "nota");
  await expect(linha.locator("summary")).not.toContainText(/\d{2}:\d{2}/);
  await expect(linha.locator("summary")).not.toContainText("Não responde");
  const situacao = page.getByTestId("fontes-situacao");
  await expect(situacao).toContainText("Tudo em dia");
  await expect(situacao).not.toContainText("⚠");
  await page.context().close();
});

test("TELA-2 (guarda): Orca que já foi lido e parou continua com a frase de parada, em marca de espera", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt", { situacao: { tipo: "orca", desde: ha(150) } });
  await expect(page.getByTestId("fontes-situacao")).toContainText(/O Orca não responde desde \d{2}:\d{2}\./);
  await expect(page.getByTestId("fonte-orca")).toHaveAttribute("data-marca", "espera");
  await expect(page.getByTestId("fonte-orca").locator("summary")).not.toContainText(FRASE);
  await page.context().close();
});

test("TELA-3 (B-13 e B-14): a frase sem Orca sai em espanhol e em inglês, sem rolagem para o lado a 390 px", async ({ browser, start }) => {
  const app = await start();
  const es = await abreEm(browser, app.url("/ingestao"), "es", semOrca());
  await expect(es.getByTestId("fonte-orca").locator("summary")).toContainText(FRASE_ES);
  await es.context().close();
  const en = await abreEm(browser, app.url("/ingestao"), "en", semOrca());
  await expect(en.getByTestId("fonte-orca").locator("summary")).toContainText(FRASE_EN);
  await en.context().close();
  const celular = await abreEm(browser, app.url("/ingestao"), "pt", semOrca(), { largura: 390, altura: 844 });
  await expect(celular.getByTestId("fonte-orca").locator("summary")).toContainText(FRASE);
  const cabe = await celular.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
  expect(cabe).toBe(true);
  await celular.context().close();
});

test("TELA-4 (guarda): o Orca com tarefas, sem marca de ausência, não mostra a frase nova", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt");
  await expect(page.getByTestId("fonte-orca").locator("summary")).not.toContainText(FRASE);
  await expect(page.getByTestId("fontes-situacao")).toContainText("Tudo em dia");
  await page.context().close();
});
