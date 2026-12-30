// Espaço entre os links "Chamou" da seção "Relações do passo" na página do trace. Cena sintética: nomes inventados.
import { expect, test } from "./app";
import { cena, ENTREGOU, ferramenta, RECEBEU, TRACE_ID } from "./trace-na-ordem-cena";

const url = (app: { url: (p: string) => string }) => app.url(`/traces/${TRACE_ID}`);

/** Um passo (m1) que chamou os passos dados, cada um com um nome curto e inventado. */
function passoQueChamou(nomes: string[]) {
  const filhos = nomes.map((nome, j) => ferramenta(`f1-${j + 1}`, 2_000 + j * 100, { tipo: "texto", texto: nome }));
  const passos = [{
    id: "m1", kind: "modelo", inicioMs: 1_000, duracaoMs: 3_000, erro: false, frase: { tipo: "texto", texto: "Vou montar a vitrine" },
    tokens: 120, nanoUsd: 1_000_000, filhos, resumo: "Vou montar a vitrine", tem: { entrada: true, saida: true },
  }];
  return { recebeu: RECEBEU, entregou: ENTREGOU, contexto: [], passos, total: 1 + filhos.length, ferramentas: filhos.length, erros: 0 };
}

test("CH-1 (B-1): dois links Chamou ficam na mesma linha, com vão de 8 a 24 px entre eles (1272 × 649)", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await cena(page, { passos: passoQueChamou(["Ana", "Bia"]) });
  await page.goto(url(app) + "?span=m1");
  const links = page.getByRole("region", { name: "Relações do passo" }).getByTestId("span-filho");
  await expect(links).toHaveCount(2);
  const caixas = await links.evaluateAll((els) => els.map((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top };
  }));
  const [primeiro, segundo] = caixas;
  expect(Math.abs(primeiro!.top - segundo!.top), "os dois links na mesma linha").toBeLessThan(1);
  const vao = segundo!.left - primeiro!.right;
  expect(vao, "vão entre o fim do primeiro link e o início do segundo: mínimo").toBeGreaterThanOrEqual(8);
  expect(vao, "vão entre o fim do primeiro link e o início do segundo: máximo").toBeLessThanOrEqual(24);
});

test("CH-2 (B-2): um só link Chamou começa onde começa a coluna, sem recuo; no celular tem 44 px de altura", async ({ page, start }) => {
  const app = await start();
  await cena(page, { passos: passoQueChamou(["Ana"]) });
  for (const [largura, altura] of [[1272, 649], [390, 844]] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto(url(app) + "?span=m1");
    const relacoes = page.getByRole("region", { name: "Relações do passo" });
    const link = relacoes.getByTestId("span-filho");
    await expect(link).toHaveCount(1);
    // na lista de relações, a primeira dd é "Chamado por" e a segunda é "Chamou"
    const coluna = relacoes.locator("dd").nth(1);
    const [c, l] = await Promise.all([coluna.boundingBox(), link.boundingBox()]);
    expect(c, `${largura} px: coluna Chamou na tela`).not.toBeNull();
    expect(l, `${largura} px: link na tela`).not.toBeNull();
    expect(Math.abs(l!.x - c!.x), `${largura} px: o primeiro link começa onde começa a coluna`).toBeLessThan(1);
    if (largura < 900) expect(l!.height, `${largura} px: o link tem pelo menos 44 px de altura`).toBeGreaterThanOrEqual(44);
  }
});

test("CH-3 (B-3): o texto de cada link continua 'Chamou: nome', com letra de 13 px (1272 × 649)", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await cena(page, { passos: passoQueChamou(["Ana", "Bia"]) });
  await page.goto(url(app) + "?span=m1");
  const links = page.getByRole("region", { name: "Relações do passo" }).getByTestId("span-filho");
  await expect(links).toHaveText(["Chamou: Ana", "Chamou: Bia"]);
  const tamanhos = await links.evaluateAll((els) => els.map((el) => getComputedStyle(el).fontSize));
  expect(tamanhos).toEqual(["13px", "13px"]);
});
