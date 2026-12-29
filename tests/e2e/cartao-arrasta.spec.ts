// F61 cartao-arrasta (folha B): arrastar o cartão, o botão de posição, "Ordem sua", a faixa de falha e a tela que cabe (R-20).
// Cena inventada (dashboard-cena.ts). A rota de ordem é simulada aqui: o teste não depende da folha que guarda no servidor.
// Números desta folha: 4 px e 5 px = limite do arrasto (R-1, A-1); 19 px = uma linha do título (anexo H, 22); 44 px = alvo do toque
// (resposta 1, item 4); 1272 × 649 e 984 × 662 = janelas do dono (R-20, A-10); 390 px = celular (A-4).
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Browser, Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { AGORA, cena, colunas, COM_ERRO, quadroFalso, TITULO_LONGO, type Colunas } from "./dashboard-cena";

type Pedido = { topo?: number[]; automatica?: number[] };
const TITULO_503 = "Comparar dois períodos no mesmo gráfico"; // cena: cartão 503, terceiro de Planejada
const COLUNAS = ["planejada", "andamento", "esperando", "concluida"] as const;

const coluna = (page: Page, id: string) => page.locator(`section[data-testid="coluna-${id}"]`);
const um = (page: Page, n: number) => page.locator(`[data-testid="quadro-cartao"][data-numero="${n}"]`);
const item = (page: Page, n: number) => page.locator(`[data-testid="quadro-item"][data-item="${n}"]`);
const ordemDaColuna = (page: Page, id: string) =>
  coluna(page, id).getByTestId("quadro-item").evaluateAll((es) => es.map((e) => Number((e as HTMLElement).dataset.item)));
const centro = async (l: Locator) => {
  const b = (await l.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

/** Aperta o cartão e anda até um ponto (ou um deslocamento) sem soltar. Com 4 px é clique; com 5 px, arrasto. */
async function arrasta(page: Page, de: Locator, para: { dx?: number; dy?: number } | { x: number; y: number }) {
  const c = await centro(de);
  const alvo = "x" in para ? para : { x: c.x + (para.dx ?? 0), y: c.y + (para.dy ?? 0) };
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(alvo.x, alvo.y, { steps: 10 });
}

// 1600 de altura: a coluna fechada mostra todos os cartões da cena; o layout nas janelas do dono é medido só no CA-8
async function abre(page: Page, url: string, largura = 1272, altura = 1600) {
  await page.setViewportSize({ width: largura, height: altura });
  await page.clock.setFixedTime(new Date(AGORA));
  await page.goto(url);
  if (largura < 900) await page.getByTestId("aba-planejada").click();
  await expect(um(page, 501)).toBeVisible();
}

/** Rotas da cena. A ordem guardada muda a lista de Planejada no GET seguinte, como o servidor faria; cada POST fica anotado. */
async function prepara(page: Page, opcoes: { falha?: (n: number) => boolean; ordemInicial?: number[]; colunas?: Colunas } = {}) {
  const estado = { versao: 1, lista: [...(opcoes.ordemInicial ?? [])] };
  const pedidos: Pedido[] = [];
  const ordenaPelo = <T extends { numero: number }>(cs: T[]) => {
    const pos = (t: T, i: number) => (estado.lista.includes(t.numero) ? estado.lista.indexOf(t.numero) : estado.lista.length + i);
    return cs.map((t, i) => ({ t, p: pos(t, i) })).sort((a, b) => a.p - b.p).map((x) => x.t);
  };
  await cena(page, {
    quadro: (p) => {
      const q = quadroFalso(p, opcoes.colunas ?? colunas());
      for (const c of q.colunas) if (c.id === "planejada") c.cartoes = ordenaPelo(c.cartoes);
      return { ...q, ordem: { versao: estado.versao, lista: [...estado.lista] } };
    },
  });
  await page.route("**/api/quadro/ordem", async (route) => {
    const corpo = route.request().postDataJSON() as Pedido;
    pedidos.push(corpo);
    if (opcoes.falha?.(pedidos.length)) return route.fulfill({ status: 500, json: { error: "falha de propósito" } });
    if (corpo.topo) estado.lista = [...corpo.topo, ...estado.lista.filter((n) => !corpo.topo!.includes(n))];
    if (corpo.automatica) estado.lista = estado.lista.filter((n) => !corpo.automatica!.includes(n));
    estado.versao += 1;
    return route.fulfill({ json: { versao: estado.versao } });
  });
  return pedidos;
}

/** Leva o cartão ao topo de Planejada: solta a 4 px do alto do primeiro cartão (501). */
async function levaAoTopo(page: Page, n: number) {
  const primeiro = (await item(page, 501).boundingBox())!;
  const c = await centro(um(page, n));
  await arrasta(page, um(page, n), { x: c.x, y: primeiro.y + 4 });
  await page.mouse.up();
}

test("CA-1: 4 px abre a tarefa; 5 px pega o cartão, soltar no mesmo lugar não abre nem envia, e levar o terceiro ao topo envia o trecho certo (R-1, R-2, A-1)", async ({ page, start }) => {
  const app = await start();
  const pedidos = await prepara(page);
  await abre(page, app.url("/"));
  // 4 px < 5 px: ainda é clique, então a tarefa abre
  await arrasta(page, um(page, 503), { dy: 4 });
  await page.mouse.up();
  await expect(page).toHaveURL(/\/tarefas\/503$/);

  await abre(page, app.url("/"));
  // 5 px = o limite: o cartão está na mão; soltar onde pegou não abre nem envia nada
  await arrasta(page, um(page, 503), { dy: 5 });
  await expect(item(page, 503)).toHaveAttribute("data-arrastando", "");
  await page.mouse.up();
  await expect(item(page, 503)).not.toHaveAttribute("data-arrastando", "");
  await expect(page).toHaveURL(app.url("/"));
  expect(pedidos, "soltar no mesmo lugar não envia nada").toEqual([]);

  // o terceiro (503) vai para o topo: solta 4 px abaixo do alto do primeiro (501)
  await levaAoTopo(page, 503);
  await expect.poll(() => pedidos.length).toBe(1);
  expect(pedidos[0], "trecho: do topo até o 503").toEqual({ topo: [503], coluna: "planejada" });
  await expect(coluna(page, "planejada").getByTestId("quadro-item").first()).toHaveAttribute("data-item", "503");
});

test("CA-2: com o cartão na mão, Esc e a janela que perde o foco o devolvem ao lugar, e nada é enviado (R-9)", async ({ page, start }) => {
  const app = await start();
  const pedidos = await prepara(page);
  await abre(page, app.url("/"));
  const ordem = await ordemDaColuna(page, "planejada");
  // 200 px para cima passa de 501 e 502: se soltasse ali, a ordem mudaria
  await arrasta(page, um(page, 503), { dy: -200 });
  await page.keyboard.press("Escape");
  await expect(item(page, 503)).not.toHaveAttribute("data-arrastando", "");
  await page.mouse.up();
  expect(await ordemDaColuna(page, "planejada")).toEqual(ordem);

  await arrasta(page, um(page, 504), { dy: -200 });
  await expect(item(page, 504)).toHaveAttribute("data-arrastando", "");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.mouse.up();
  expect(await ordemDaColuna(page, "planejada")).toEqual(ordem);
  expect(pedidos, "Esc e blur não enviam nada").toEqual([]);
});

test("CA-3: o cartão não passa de coluna; em Esperando anda só dentro de \"Esperam você\" (R-3, D1)", async ({ page, start }) => {
  const app = await start();
  const pedidos = await prepara(page);
  // 1600 px de altura só para caber a coluna Esperando (17 cartões) sem sair da janela; o teste não mede layout
  await abre(page, app.url("/"), 1248, 1600);
  // 504 é levado para a coluna Concluída, mas na mesma altura: nada muda de lugar nem de coluna
  await arrasta(page, um(page, 504), { x: (await centro(coluna(page, "concluida"))).x, y: (await centro(um(page, 504))).y });
  await page.mouse.up();
  expect(await ordemDaColuna(page, "planejada")).toEqual([501, 502, 503, 504]);
  await expect(coluna(page, "concluida").locator('[data-item="504"]')).toHaveCount(0);

  // 521 ("Esperam você") é levado para dentro de 541 ("Esperam outra coisa"), que fica logo abaixo do grupo dele:
  // o vão tem de parar no fim de "Esperam você". Cena: 521–531 são de "Esperam você"; 541–546 de "outra coisa".
  await item(page, 541).scrollIntoViewIfNeeded();
  const destino = (await item(page, 541).boundingBox())!;
  await arrasta(page, um(page, 521), { x: (await centro(um(page, 521))).x, y: destino.y + destino.height - 4 });
  await page.mouse.up();
  await expect.poll(() => pedidos.length).toBe(1);
  const trecho = pedidos[0]!.topo!;
  expect(trecho, "o trecho fica dentro de Esperam você").toContain(521);
  expect(trecho.every((n) => n >= 521 && n <= 531), "nenhum cartão de outra coisa entra no trecho").toBe(true);
});

test("CA-4: o selo da pessoa abre o cartão de retorno; Desfazer restaura ordem e autoria (R-6)", async ({ page, start }) => {
  const app = await start();
  const pedidos = await prepara(page);
  await abre(page, app.url("/"));
  await levaAoTopo(page, 503);
  const selo = coluna(page, "planejada").getByTestId("coluna-ordem");
  await expect(selo.getByRole("button")).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");

  await selo.getByRole("button").click();
  const retorno = coluna(page, "planejada").locator(".quadro-selo-volta");
  await expect(retorno).toBeVisible();
  expect(pedidos.at(-1), "a lista inteira sai na coluna Planejada").toEqual({ automatica: [503], coluna: "planejada" });
  await expect(selo.getByRole("img", { name: "Ordem dos bots" })).toBeVisible();
  await expect.poll(() => ordemDaColuna(page, "planejada")).toEqual([501, 502, 503, 504]);

  await retorno.getByRole("button", { name: "Desfazer", exact: true }).click();
  expect(pedidos.at(-1), "Desfazer manda de volta a lista de antes na coluna Planejada").toEqual({ topo: [503], coluna: "planejada" });
  await expect(selo.getByRole("button")).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");
});

test("CA-9: o cartão de retorno fica legível e dentro da tela em todas as colunas e larguras", async ({ page, start }) => {
  const app = await start();
  await prepara(page, { ordemInicial: [501, 511, 521, 551, 561], colunas: colunas({ erro: COM_ERRO }) });
  const ids = ["planejada", "andamento", "esperando", "erro", "concluida"];

  for (const [largura, altura] of [[390, 844], [1272, 649]] as const) {
    await abre(page, app.url("/"), largura, altura);
    for (const id of ids) {
      if (largura < 900) await page.getByTestId(`aba-${id}`).click();
      const col = coluna(page, id);
      const selo = col.getByTestId("coluna-ordem");
      const pessoa = selo.getByRole("button");
      await expect(pessoa, `${largura}: ícone da pessoa na coluna ${id}`).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");
      await pessoa.click();
      const cartao = col.locator(".quadro-selo-volta");
      await expect(cartao, `${largura}: cartão da ordem dos bots na coluna ${id}`).toBeVisible();
      await expect(cartao, `${largura}: identificação da ordem dos bots na coluna ${id}`).toContainText("Ordem dos bots");
      const robo = selo.getByRole("img", { name: "Ordem dos bots" });
      await expect(robo, `${largura}: robô no selo da coluna ${id}`).toHaveAccessibleName(/Ordem dos bots/);
      const desfazer = cartao.getByRole("button", { name: "Desfazer", exact: true });
      await expect(desfazer, `${largura}: Desfazer dentro do cartão na coluna ${id}`).toBeVisible();
      const caixa = await cartao.evaluate((e) => {
        const r = e.getBoundingClientRect();
        const s = getComputedStyle(e);
        return { x: r.x, y: r.y, direita: r.right, largura: r.width, altura: r.height, branco: s.whiteSpace, quebra: s.overflowWrap };
      });
      expect(caixa.x, `${largura}: o cartão começa dentro da tela na coluna ${id}`).toBeGreaterThanOrEqual(0);
      expect(caixa.direita, `${largura}: o cartão termina dentro da tela na coluna ${id}`).toBeLessThanOrEqual(largura);
      expect(caixa.largura, `${largura}: o cartão tem espaço para uma linha na coluna ${id}`).toBeGreaterThan(largura <= 640 ? 43 : 150);
      if (largura < 900) {
        const alvo = await desfazer.boundingBox();
        expect(alvo, `${largura}: Desfazer tem caixa de toque visível na coluna ${id}`).not.toBeNull();
        expect(alvo!.width, `${largura}: Desfazer tem 44 px de largura na coluna ${id}`).toBeGreaterThanOrEqual(44);
        expect(alvo!.height, `${largura}: Desfazer tem 44 px de altura na coluna ${id}`).toBeGreaterThanOrEqual(44);
        expect(alvo!.x, `${largura}: Desfazer fica dentro do aviso na coluna ${id}`).toBeGreaterThanOrEqual(caixa.x);
        expect(alvo!.y, `${largura}: Desfazer fica dentro do aviso na coluna ${id}`).toBeGreaterThanOrEqual(caixa.y);
        expect(alvo!.x + alvo!.width, `${largura}: Desfazer termina dentro do aviso na coluna ${id}`).toBeLessThanOrEqual(caixa.direita);
        expect(alvo!.y + alvo!.height, `${largura}: Desfazer termina dentro do aviso na coluna ${id}`).toBeLessThanOrEqual(caixa.y + caixa.altura);
      } else {
        expect(caixa.altura, `${largura}: o cartão cabe em uma linha na coluna ${id}`).toBeLessThanOrEqual(32);
      }
      expect(caixa.branco, `${largura}: o texto do cartão não quebra na coluna ${id}`).toBe("nowrap");
      expect(caixa.quebra, `${largura}: o texto não quebra entre letras na coluna ${id}`).toBe("normal");
      await robo.click();
      await expect(cartao, `${largura}: clique no robô é inerte na coluna ${id}`).toBeVisible();
      await expect(desfazer, `${largura}: clique no robô mantém Desfazer na coluna ${id}`).toBeVisible();
      const titulo = await col.locator("h3").boundingBox();
      const total = await col.getByTestId("coluna-total").boundingBox();
      expect(titulo, `${largura}: título da coluna ${id}`).not.toBeNull();
      expect(total, `${largura}: total da coluna ${id}`).not.toBeNull();
      expect(titulo!.height, `${largura}: título da coluna ${id} fica em uma linha`).toBeLessThanOrEqual(30);
      expect(total!.width, `${largura}: total da coluna ${id} continua visível`).toBeGreaterThan(0);
      if (largura < 900) {
        expect(Math.abs(titulo!.y - total!.y), `${largura}: título e total da coluna ${id} continuam juntos`).toBeLessThanOrEqual(5);
        expect(titulo!.x + titulo!.width, `${largura}: título da coluna ${id} não encosta no total`).toBeLessThan(total!.x);
      }
      await page.screenshot({ path: `/tmp/painel-v1-quadro-automatico-${largura}-${id}.png` });
      await desfazer.click();
      await expect(col.getByTestId("coluna-ordem").getByRole("button")).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");
    }
  }
});

test("CA-5: se a ordem não foi guardada, o cartão volta, a faixa diz o que aconteceu, e \"Tentar de novo\" guarda; antes disso nada parece guardado (R-8, D3)", async ({ page, start }) => {
  const app = await start();
  const pedidos = await prepara(page, { falha: (n) => n === 1 });
  await abre(page, app.url("/"));
  await levaAoTopo(page, 503);
  await expect.poll(() => ordemDaColuna(page, "planejada")).toEqual([501, 502, 503, 504]);
  const selo = coluna(page, "planejada").getByTestId("coluna-ordem");
  await expect(selo.getByRole("img", { name: "Ordem dos bots" }), "a falha mostra o robô sem autoria da pessoa").toBeVisible();

  const falha = page.getByTestId("quadro-falha");
  await expect(falha).toHaveAttribute("role", "alert");
  await expect(falha).toContainText(`Não consegui guardar a ordem de “${TITULO_503}”.`);
  await expect(falha).toContainText(TITULO_503);
  await falha.getByRole("button", { name: "Tentar de novo", exact: true }).click();
  expect(pedidos.at(-1), "tentar de novo manda o mesmo trecho").toEqual({ topo: [503], coluna: "planejada" });
  await expect(falha).toHaveCount(0);
  await expect(coluna(page, "planejada").getByTestId("coluna-ordem").getByRole("button")).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");
});

test.describe("toque", () => {
test.use({ hasTouch: true });
test("CA-6: a 390 px, pelo toque, o botão de posição tem alvo de 44 px e \"Para o topo\" leva o cartão ao topo (R-11, A-4)", async ({ page, start }) => {
  const app = await start();
  const pedidos = await prepara(page);
  await abre(page, app.url("/"), 390, 844);
  const botao = item(page, 503).getByTestId("cartao-posicao");
  const caixa = (await botao.boundingBox())!;
  // 44 px: alvo do toque (resposta 1, item 4). Com a folga do botão, o alvo tem de ser de 44 por 44
  expect(caixa.width, "largura do alvo").toBeGreaterThanOrEqual(44);
  expect(caixa.height, "altura do alvo").toBeGreaterThanOrEqual(44);
  await botao.tap();
  await page.getByRole("menuitem", { name: "Para o topo", exact: true }).tap();
  await expect.poll(() => pedidos.length).toBe(1);
  expect(pedidos[0]).toEqual({ topo: [503], coluna: "planejada" });
  await expect(page.getByTestId("quadro-fala")).toHaveText(`“${TITULO_503}”: posição 1 de 4 em Planejada.`);
});

});

test("CA-7: pelo teclado, o botão de posição abre o menu, \"Subir uma posição\" aplica, o foco segue o cartão e a leitura diz a posição nova (R-11, A-4)", async ({ page, start }) => {
  const app = await start();
  const pedidos = await prepara(page);
  await abre(page, app.url("/"));
  // 502 tem título de 130 letras: a posição move mesmo assim, e o título inteiro continua no cartão
  await expect(um(page, 502).getByTestId("quadro-titulo")).toHaveText(TITULO_LONGO);
  await item(page, 502).getByTestId("cartao-posicao").focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Subir uma posição", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => pedidos.length).toBe(1);
  // 502 sobe por cima de 501: a lista fica 502, 501, 503, 504; trecho até 502
  expect(pedidos[0]).toEqual({ topo: [502], coluna: "planejada" });
  await expect(page.getByTestId("quadro-fala")).toHaveText(`“${TITULO_LONGO}”: posição 1 de 4 em Planejada.`);
  await expect(item(page, 502).getByTestId("cartao-posicao"), "o foco segue o cartão").toBeFocused();
});

// Cada tamanho é uma janela; o ESCONDE_OS_CONTROLES põe display:none nos controles de cartão (cartao-controle),
// e assim a tela "antes" é a mesma cena, com o mesmo build, sem os controles novos.
const ESCONDE_OS_CONTROLES = `new MutationObserver((_, o) => {
  if (!document.head) return;
  o.disconnect();
  const s = document.createElement("style");
  s.textContent = '[data-testid="cartao-controle"] { display: none !important; }';
  document.head.append(s);
}).observe(document, { childList: true, subtree: true });`;

async function medeTela(browser: Browser, url: string, largura: number, altura: number, comControles: boolean) {
  const contexto = await browser.newContext({ viewport: { width: largura, height: altura } });
  const page = await contexto.newPage();
  await page.clock.setFixedTime(new Date(AGORA));
  await cena(page);
  if (!comControles) await page.addInitScript(ESCONDE_OS_CONTROLES);
  await page.goto(url);
  await expect(um(page, 501)).toBeVisible();
  // a coluna fechada mede a janela depois do primeiro desenho: lê só quando a contagem assentar
  await page.waitForTimeout(500);
  const medida = await page.evaluate((ids) => ({
    // a página não rola: quanto a altura do documento passa da janela (zero ou menos = não rola)
    passa: document.documentElement.scrollHeight - innerHeight,
    selos: Object.fromEntries(ids.map((id) => [id, document.querySelectorAll(`section[data-testid="coluna-${id}"] [data-testid="coluna-ordem"]`).length])),
    colunas: Object.fromEntries(ids.map((id) => {
      const itens = [...document.querySelectorAll<HTMLElement>(`section[data-testid="coluna-${id}"] [data-testid="quadro-item"]`)];
      return [id, { quantos: itens.length, alturas: itens.map((e) => e.getBoundingClientRect().height) }];
    })),
  }), COLUNAS);
  await contexto.close();
  return medida;
}

for (const [largura, altura] of [[1272, 649], [984, 662]] as const)
  test(`CA-8: a ${largura} × ${altura}, com a mesma cena, a página não rola, cada coluna fechada mostra os mesmos cartões com e sem os botões, e nenhum cartão cresce mais de 19 px (R-20, A-10)`, async ({ browser, start }) => {
    const app = await start();
    const antes = await medeTela(browser, app.url("/"), largura, altura, false);
    const depois = await medeTela(browser, app.url("/"), largura, altura, true);
    // Cada coluna mostra o selo dos bots em repouso; ele não pode alterar as medidas antigas.
    // a 984 a base já rola (quadro abaixo do resumo); os botões podem somar no máximo uma linha de cartão (19 px, como abaixo)
    expect(depois.passa, "os botões não fazem a página rolar").toBeLessThanOrEqual(antes.passa > 0 ? antes.passa + 19 : 0);
    for (const id of COLUNAS) {
      expect(depois.selos[id], `${id}: selo dos bots em repouso`).toBe(1);
      expect(depois.colunas[id].quantos, `${id}: cartões à vista, com e sem os botões`).toBe(antes.colunas[id].quantos);
      (depois.colunas[id].alturas as number[]).forEach((h, i) =>
        // 19 px = uma linha do título (anexo H, 22): um botão a mais não pode pôr o cartão a mais de uma linha
        expect(h - antes.colunas[id].alturas[i], `${id}, cartão ${i + 1}: cresce`).toBeLessThanOrEqual(19));
    }
  });

// A pasta de verdade do registro da Factory não muda com a bateria desta folha. As telas aqui simulam a ordem
// e o servidor de cada rodada grava na pasta temporária (OBS_AGILE em app.ts); só o hash da pasta é lido, nenhum conteúdo.
const PASTA_REAL = join(homedir(), ".local", "share", "factory", "agile");
const retrato = () =>
  existsSync(PASTA_REAL)
    ? readdirSync(PASTA_REAL).sort().map((nome) => `${nome} ${createHash("sha256").update(readFileSync(join(PASTA_REAL, nome))).digest("hex")}`).join("\n")
    : "sem pasta";
let antesDaBateria = "";
test.beforeAll(() => {
  antesDaBateria = retrato();
});
test("CA-9: depois de toda a bateria desta folha, a pasta de verdade do painel está igual ao começo", () => {
  expect(retrato(), "a pasta real não mudou").toBe(antesDaBateria);
});
