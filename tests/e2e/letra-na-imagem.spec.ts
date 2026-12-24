// F37 folha letra-na-imagem: a imagem baixada usa a letra da tela. Com a letra reserva do navegador o texto quebra em outro lugar,
// as caixas crescem e cobrem as pontas das setas.
import { test } from "./app";
import { abreFolha, abreTarefa, arvore, baixa, caixas, cores, espia, ESTADOS, expect, grupo, longe, tamanho } from "./imagem";

test.describe.configure({ mode: "parallel" });

/** Nomes em que outra letra muda a quebra de linha, e com ela a altura da caixa. */
const NOMES = ["Conferência da fatura do mercado", "Leitura de compra parcelada na fatura", "Fatura: mover lançamento para Pendentes", "Compra cobrada depois nasce na fatura", "Limpeza de 90 dias da pendente retirada"];
const FONTE = /\.woff2?(\?|$)/;

test("LI-1: a imagem leva a letra da tela, e cada caixa sai do tamanho que tem na tela", async ({ page, start }, info) => {
  await espia(page);
  await arvore(page, 5, { chefe: ESTADOS[0]!, muda: (t) => t.nodes.forEach((n: any, i: number) => { n.name = NOMES[i % NOMES.length]; }) });
  const app = await start();
  await abreTarefa(page, app, [grupo(1, app.runId("tree-main"))]);
  await expect(page.locator(".graph .react-flow__node")).toHaveCount(6);
  const familia = await page.evaluate(async () => { await document.fonts.ready; return getComputedStyle(document.body).fontFamily.split(",")[0]!.replace(/["']/g, "").trim(); });
  const naTela = await caixas(page.locator(".graph").first());
  const pedidos: string[] = [];
  page.on("response", (r) => { if (FONTE.test(new URL(r.url()).pathname)) pedidos.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  const imagem = await baixa(page, page.getByTestId("baixar-imagem"));
  expect(pedidos.filter((p) => !p.startsWith("200 ")), "a letra é buscada no endereço em que está").toEqual([]);

  const folha = await abreFolha(page, imagem, info);
  const dentro = await folha.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/["']/g, "")); });
  expect(dentro, "a letra da tela vai dentro da imagem").toContain(familia);
  expect(imagem.svg.match(/@font-face\s*{[^}]*url\((?!["']?data:)/g), "nenhuma letra aponta para fora da imagem").toBeNull();
  expect((await caixas(folha.locator("svg").first())).map((c) => [c.id, ...c.medida]), "caixas do tamanho que têm na tela").toEqual(naTela.map((c) => [c.id, ...c.medida]));

  // o arquivo, e não só a folha: a tinta do título acaba onde ele acaba com a letra da tela
  const t = await folha.locator(".foto-titulo .foto-nome").evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); const c = r.getBoundingClientRect(); return { fim: c.right, y: c.top, h: c.height }; });
  const e = imagem.png.readUInt32BE(16) / tamanho(imagem.svg)[0];
  const linhas = [0.35, 0.45, 0.5, 0.55, 0.65].map((f) => (t.y + t.h * f) * e);
  const pontos = (de: number, ate: number) => linhas.flatMap((y) => Array.from({ length: Math.round((ate - de) * 2) }, (_, i) => [(t.fim + de + i / 2) * e, y] as [number, number]));
  const [fundo] = await cores(folha, imagem.png, [[4, 4]]);
  const tinta = async (de: number, ate: number) => (await cores(folha, imagem.png, pontos(de, ate))).filter((c) => longe(c, fundo!) > 60).length;
  expect(await tinta(-14, 0), "a última letra do título está no arquivo").toBeGreaterThan(0);
  expect(await tinta(2, 30), "nada do título passa do fim dele").toBe(0);
});

test("LI-2: se o arquivo da letra não vier, a imagem ainda baixa e o console diz por quê", async ({ page, start }) => {
  await espia(page);
  await arvore(page, 5);
  const app = await start();
  await abreTarefa(page, app, [grupo(1, app.runId("tree-main"))]);
  await expect(page.locator(".graph .react-flow__node")).toHaveCount(6);
  await page.evaluate(() => document.fonts.ready);
  const ditos: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") ditos.push(m.text()); });
  await page.route(FONTE, (r) => r.fulfill({ status: 503 }));
  await baixa(page, page.getByTestId("baixar-imagem"));
  expect(ditos.filter((d) => d.includes("a letra da página não entrou na imagem")), "o motivo no console").not.toHaveLength(0);
});
