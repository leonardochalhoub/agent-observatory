// Folha B, A-6 e R-14 a R-17: avisos agrupados por motivo, do mais grave ao menos (src/server/fontes.ts: nao-abriu, consumo, incoerente, quebrada, novo); o arquivo e a linha só depois de "Ver arquivo e linha", com até dez; os três blocos nascem fechados.
import { expect, test } from "./app";
import { abreEm, ha } from "./fontes-leitura";

const exemplos = (n: number, base: string) => Array.from({ length: n }, (_, i) => ({ arquivo: `${base}-${i + 1}.jsonl`, linha: i + 1 }));
// inventados: 3 linhas pela metade (quebrada, efeito sem-dado) e 10 mil linhas com tipo desconhecido (novo, efeito nao-mexe)
const AVISOS = [
  { id: "novo:tipo-x", tipo: "novo" as const, nome: "tipo-x", linhas: 10000, desde: ha(3 * 3600), efeito: "nao-mexe" as const, exemplos: exemplos(10, "fx/loja-aurora/sessoes/2026/12/24/sessao-muito-longa") },
  { id: "quebrada", tipo: "quebrada" as const, nome: null, linhas: 3, desde: ha(600), efeito: "sem-dado" as const, exemplos: exemplos(3, "fx/loja-aurora/sessao-cortada") },
];

test("A-6: com 10 mil linhas não entendidas e 3 pela metade, o bloco abre com duas linhas, na ordem da gravidade, cada uma com o efeito nos números", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt", { avisos: AVISOS });
  await page.getByTestId("fontes-avisos").locator("summary").click();
  const linhas = page.getByTestId("fontes-aviso");
  await expect(linhas).toHaveCount(2);
  // a ordem do servidor: quebrada (sem-dado) vem antes de novo (nao-mexe)
  await expect(linhas.nth(0)).toHaveAttribute("data-tipo", "quebrada");
  await expect(linhas.nth(0)).toHaveAttribute("data-linhas", "3");
  await expect(linhas.nth(1)).toHaveAttribute("data-tipo", "novo");
  await expect(linhas.nth(1)).toHaveAttribute("data-linhas", "10000");
  await expect(linhas.nth(1)).toContainText("10.000"); // int() em pt-BR
  // efeito: a frase de cada efeito está em CONTRATO (corpo B, B-8)
  await expect(linhas.nth(0)).toContainText("o efeito não se sabe");
  await expect(linhas.nth(1)).toContainText("Não entra nos números");
  await expect(page.getByText("nada se perdeu")).toHaveCount(0); // R-15: a página não confere isso
  await page.context().close();
});

test("A-6: 'Ver arquivo e linha' mostra até dez, com o caminho inteiro em letra de código (AC-1)", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt", { avisos: AVISOS });
  await page.getByTestId("fontes-avisos").locator("summary").click();
  const novo = page.getByTestId("fontes-aviso").nth(1);
  // R-16: antes do clique, nenhum arquivo nem linha aparece
  await expect(novo.getByTestId("fontes-exemplo")).toHaveCount(0);
  await expect(novo).not.toContainText("sessao-muito-longa-1.jsonl");
  await novo.getByRole("button", { name: "Ver arquivo e linha" }).click();
  // 10 exemplos = EXEMPLOS de src/server/fontes.ts; o primeiro é o arquivo -1 na linha 1
  await expect(novo.getByTestId("fontes-exemplo")).toHaveCount(10);
  await expect(novo.getByTestId("fontes-exemplo").first().locator("code")).toHaveText("fx/loja-aurora/sessoes/2026/12/24/sessao-muito-longa-1.jsonl:1");
  await expect(novo).not.toContainText("…"); // o caminho não é mais cortado
  await page.context().close();
});

test("A-6 e R-17: os três blocos nascem fechados e abrem com Enter e com Espaço", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt", { avisos: AVISOS });
  const blocos = ["fontes-avisos", "fontes-como", "fontes-confianca"];
  for (const id of blocos) await expect(page.getByTestId(id), id).not.toHaveAttribute("open", "");
  await expect(page.getByTestId("fontes-como").locator("summary")).toHaveText("Como o painel lê");
  await expect(page.getByTestId("fontes-confianca").locator("summary")).toHaveText("Quanto dá para confiar nos números");
  for (const [id, tecla] of [["fontes-como", "Enter"], ["fontes-confianca", " "]] as const) {
    await page.getByTestId(id).locator("summary").focus();
    await page.keyboard.press(tecla);
    await expect(page.getByTestId(id), `${id} com ${tecla}`).toHaveAttribute("open", "");
  }
  await page.context().close();
});
