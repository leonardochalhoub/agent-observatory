// F61 tira-do-quadro (folha C): botão de tirar, confirmação no cartão, tag Revisão, pé da coluna, lista e página, e a tela que cabe (R-20).
// Quadro com rotas simuladas (dashboard-cena.ts), e lista e página no servidor de verdade (a rota de Revisão é da folha A).
// Ação roda a 1248 × 1600: a coluna fechada esconde cartão a 649 de altura, e o teste precisa do cartão à vista.
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { abreTelaEm } from "./idioma-tela";
import { AGORA, cena, colunas, COM_ERRO, quadroFalso, TITULO_LONGO } from "./dashboard-cena";

const TITULO_503 = "Comparar dois períodos no mesmo gráfico"; // cena: cartão 503, terceiro de Planejada
const ALTURA_DA_ACAO = 1600;
const COLUNAS = ["planejada", "andamento", "esperando", "concluida"] as const;

const coluna = (page: Page, id: string) => page.locator(`section[data-testid="coluna-${id}"]`);
const um = (page: Page, n: number) => page.locator(`[data-testid="quadro-cartao"][data-numero="${n}"]`);
const item = (page: Page, n: number) => page.locator(`[data-testid="quadro-item"][data-item="${n}"]`);

/** Espera a contagem parar de mudar antes de medir: duas leituras iguais seguidas. */
async function assenta(l: Locator) {
  let ultimo = -1;
  await expect
    .poll(async () => {
      const n = await l.count();
      const igual = n === ultimo;
      ultimo = n;
      return igual;
    }, { intervals: [150] })
    .toBe(true);
}

/**
 * Quadro simulado: o que sai do quadro some das colunas e vira `revisao` da coluna dele, como a rota da A faz.
 * Cada POST de revisão fica anotado e muda o estado; `falha` responde 500 na tentativa que ela disser.
 */
async function prepara(page: Page, opcoes: { falha?: (n: number) => boolean; erro?: boolean } = {}) {
  const tirados = new Set<number>();
  const pedidos: { tarefa: number; posta: boolean }[] = [];
  await cena(page, {
    quadro: (p) => {
      const q = quadroFalso(p, colunas(opcoes.erro ? { erro: COM_ERRO } : {}));
      const colunasDoQuadro = q.colunas.map((c) => {
        const fora = c.cartoes.filter((t) => tirados.has(t.numero));
        const dentro = c.cartoes.filter((t) => !tirados.has(t.numero));
        return { ...c, cartoes: dentro, total: dentro.length, revisao: fora.length };
      });
      return { ...q, colunas: colunasDoQuadro };
    },
  });
  await page.route("**/api/quadro/revisao", async (route) => {
    const corpo = route.request().postDataJSON() as { tarefa: number; posta: boolean };
    pedidos.push(corpo);
    if (opcoes.falha?.(pedidos.length)) return route.fulfill({ status: 500, json: { error: "falha de propósito" } });
    if (corpo.posta) tirados.add(corpo.tarefa);
    else tirados.delete(corpo.tarefa);
    return route.fulfill({ json: { versao: pedidos.length + 1 } });
  });
  return pedidos;
}

async function abre(page: Page, url: string, largura = 1248, altura = ALTURA_DA_ACAO) {
  await page.setViewportSize({ width: largura, height: altura });
  await page.clock.setFixedTime(new Date(AGORA));
  await page.goto(url);
  if (largura < 900) await page.getByTestId("aba-planejada").click();
  await expect(um(page, 501)).toBeVisible();
}

/** O botão de tirar do cartão 503 (aberto e confirmado no próprio cartão). */
const tirar = (page: Page, n = 503) => item(page, n).getByTestId("cartao-tirar");

test.afterEach(async ({ page }) => {
  // limpeza num só lugar: as rotas simuladas desta folha
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("TQ-1: todo cartão tem um botão transparente de tirar, sempre à vista, no canto superior direito, com o nome da tarefa (R-13)", async ({ page, start }) => {
  const app = await start();
  await prepara(page);
  await abre(page, app.url("/"));
  await page.mouse.move(0, 0);
  const botao = tirar(page);
  await expect(botao, "à vista sem o mouse no cartão").toBeVisible();
  await expect(botao).toHaveAccessibleName(`Tirar “${TITULO_503}” do quadro`);
  // 28 px: botão de 28 × 28 (resposta 4, item 1); 8 px da borda direita e de cima do cartão (right 8, top 8)
  const caixa = (await botao.boundingBox())!;
  const cartao = (await item(page, 503).boundingBox())!;
  expect(caixa.width, "largura").toBe(28);
  expect(caixa.height, "altura").toBe(28);
  expect(cartao.x + cartao.width - (caixa.x + caixa.width), "folga da direita").toBeGreaterThanOrEqual(7);
  expect(cartao.x + cartao.width - (caixa.x + caixa.width), "folga da direita").toBeLessThanOrEqual(9);
  expect(caixa.y - cartao.y, "folga de cima").toBeGreaterThanOrEqual(7);
  expect(caixa.y - cartao.y, "folga de cima").toBeLessThanOrEqual(9);
});

test("TQ-2: o clique pede confirmação no próprio cartão; Cancelar e Esc fecham sem gravar nada; o cartão não é link enquanto confirma (R-14, A-6)", async ({ page, start }) => {
  const app = await start();
  const pedidos = await prepara(page);
  await abre(page, app.url("/"));
  await tirar(page).click();
  const faixa = item(page, 503).getByTestId("cartao-confirma");
  await expect(faixa).toContainText("Tirar do quadro?");
  await expect(faixa).toContainText("Ganha a tag Revisão e continua em Tarefas.");
  await expect(faixa.getByRole("button", { name: "Cancelar", exact: true })).toBeFocused();
  // enquanto confirma, o cartão não é link: não há <a href> dentro do item
  await expect(item(page, 503).locator("a[href]")).toHaveCount(0);

  await faixa.getByRole("button", { name: "Cancelar", exact: true }).click();
  await expect(faixa).toHaveCount(0);
  await expect(um(page, 503)).toBeVisible();

  await tirar(page).click();
  await page.keyboard.press("Escape");
  await expect(faixa).toHaveCount(0);
  expect(pedidos, "Cancelar e Esc não gravam").toEqual([]);
});

test("TQ-3: Tirar grava uma vez (clique duplo), some do quadro, o pé da coluna diz 1 em Revisão e o foco vai para o cartão de baixo (R-15, R-17, A-6)", async ({ page, start }) => {
  const app = await start();
  const pedidos = await prepara(page);
  await abre(page, app.url("/"));
  await tirar(page).click();
  // clique duplo em "Tirar": o segundo clique não grava de novo
  await item(page, 503).getByRole("button", { name: "Tirar", exact: true }).dblclick();
  await expect.poll(() => pedidos.length).toBe(1);
  expect(pedidos[0], "um pedido só").toEqual({ tarefa: 503, posta: true });
  await expect(um(page, 503), "sumiu do quadro").toHaveCount(0);
  await assenta(coluna(page, "planejada").getByTestId("quadro-item"));
  await expect(coluna(page, "planejada").getByTestId("coluna-revisao")).toContainText("Revisão · 1 em Revisão");
  await expect(um(page, 504)).toBeFocused();
});

test("TQ-4: tirar o único cartão de Com erro deixa \"Revisão · 1 em Revisão\" à vista, sem o texto de coluna vazia (R-17, A-7)", async ({ page, start }) => {
  const app = await start();
  await prepara(page, { erro: true });
  await abre(page, app.url("/"));
  // 551 é o único cartão de Com erro (cena)
  await tirar(page, 551).click();
  await item(page, 551).getByRole("button", { name: "Tirar", exact: true }).click();
  await expect(um(page, 551)).toHaveCount(0);
  await expect(coluna(page, "erro").getByTestId("coluna-revisao")).toContainText("Revisão · 1 em Revisão");
  // texto de coluna vazia de Com erro (VAZIA.erro em Quadro.tsx): não pode aparecer quando há uma em Revisão (R-17)
  await expect(coluna(page, "erro").getByText("Nenhum erro agora.", { exact: true }), "sem o texto de vazia").toHaveCount(0);
});

test("TQ-5: tirar com um erro de servidor devolve o cartão e avisa, sem parecer que saiu (R-14, falha)", async ({ page, start }) => {
  const app = await start();
  const pedidos = await prepara(page, { falha: (n) => n === 1 });
  await abre(page, app.url("/"));
  await tirar(page).click();
  await item(page, 503).getByRole("button", { name: "Tirar", exact: true }).click();
  await expect.poll(() => pedidos.length).toBe(1);
  await expect(um(page, 503), "continua no quadro").toBeVisible();
  await expect(page.getByTestId("quadro-falha")).toContainText(`Não consegui tirar “${TITULO_503}” do quadro.`);
});

test("TQ-6: a 1272 × 649 e a 984 × 662, com a mesma cena, a página não rola e cada coluna fechada mostra os mesmos cartões com e sem o botão; nenhum cartão cresce mais de 19 px (R-20, A-10)", async ({ browser, start }) => {
  const app = await start();
  // 19 px: uma linha do título (anexo H, 22). O botão só pode tirar uma linha; sem ele, o título ocupa a largura toda.
  const medida = async (largura: number, altura: number, comBotao: boolean) => {
    const contexto = await browser.newContext({ viewport: { width: largura, height: altura } });
    const page = await contexto.newPage();
    await page.clock.setFixedTime(new Date(AGORA));
    await cena(page);
    if (!comBotao)
      await page.addInitScript(`new MutationObserver((_, o) => { if (!document.head) return; o.disconnect(); const s = document.createElement("style"); s.textContent = '[data-testid="cartao-controle"] { display: none !important; }'; document.head.append(s); }).observe(document, { childList: true, subtree: true });`);
    await page.goto(app.url("/"));
    await expect(um(page, 501)).toBeVisible();
    // a coluna fechada mede a janela depois do primeiro desenho
    await page.waitForTimeout(500);
    const r = await page.evaluate((ids) => ({
      passa: document.documentElement.scrollHeight - innerHeight,
      colunas: Object.fromEntries(ids.map((id) => {
        const itens = [...document.querySelectorAll<HTMLElement>(`section[data-testid="coluna-${id}"] [data-testid="quadro-item"]`)];
        return [id, { quantos: itens.length, alturas: itens.map((e) => e.getBoundingClientRect().height) }];
      })),
    }), COLUNAS);
    await contexto.close();
    return r;
  };
  for (const [largura, altura] of [[1272, 649], [984, 662]] as const) {
    const antes = await medida(largura, altura, false);
    const depois = await medida(largura, altura, true);
    // a 984 a faixa "Tempo dos agentes" tem três linhas e a página pode rolar (312)
    if (largura === 1272) expect(depois.passa, `${largura} × ${altura}: a página não rola`).toBeLessThanOrEqual(0);
    for (const id of COLUNAS) {
      expect(depois.colunas[id].quantos, `${largura}: ${id}, cartões à vista`).toBe(antes.colunas[id].quantos);
      (depois.colunas[id].alturas as number[]).forEach((h, i) =>
        expect(h - antes.colunas[id].alturas[i], `${largura}: ${id}, cartão ${i + 1}`).toBeLessThanOrEqual(19));
    }
  }
});

test("TQ-7: a tag Revisão aparece na lista de Tarefas (filtrada por ?tag=revisao) e na página da tarefa, com a hora em que saiu e Voltar para o quadro; Voltar devolve ao quadro (R-16, R-18, A-7)", async ({ page, start }) => {
  // lista e página com as rotas simuladas (o app de teste não tem tarefas do Orca); o campo `revisao` do servidor é provado na unidade da folha A
  const app = await start();
  const titulo = "Tarefa inventada da Loja Aurora";
  const metrica = { tokens: 1000, custo: 1, tempoMs: 60_000 };
  let fora: string | null = new Date(AGORA).toISOString();
  const tarefa = () => ({ marcos: { pedida: null, comecou: null, esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: null, cancelada: null }, numero: 77, titulo, resumo: "Resumo inventado", estado: "done", bot: "bot-a", criadaEm: new Date(AGORA).toISOString(), atualizadaEm: new Date(AGORA).toISOString(), despachos: [], execucoes: [], total: metrica, revisao: fora });
  await page.route("**/api/tarefas", (r) => r.fulfill({ json: { tarefas: [tarefa()] } }));
  await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: { tarefa: tarefa(), despachos: [] } }));
  const pedidos: unknown[] = [];
  await page.route("**/api/quadro/revisao", (r) => {
    const corpo = r.request().postDataJSON() as { tarefa: number; posta: boolean };
    pedidos.push(corpo);
    if (!corpo.posta) fora = null;
    return r.fulfill({ json: { versao: 2 } });
  });
  const n = 77;

  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/tarefas?tag=revisao"));
  await expect(page.getByTestId("tag-revisao").first(), "a tag na lista").toHaveText("Revisão");
  await expect(page.getByText(titulo, { exact: true })).toBeVisible();

  await page.goto(app.url(`/tarefas/${n}`));
  await expect(page.getByTestId("tag-revisao"), "a tag na página").toHaveText("Revisão");
  await expect(page.getByTestId("pagina-revisao")).toContainText("Fora do quadro desde");
  // A-10: a página de uma tarefa em Revisão cabe inteira a 1272 × 649
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), "a página cabe").toBeLessThanOrEqual(0);

  await page.getByRole("button", { name: "Voltar para o quadro", exact: true }).click();
  await expect(page.getByTestId("tag-revisao")).toHaveCount(0);
  expect(pedidos, "volta ao quadro").toEqual([{ tarefa: n, posta: false }]);
});

test("TQ-8: os textos novos saem em espanhol e em inglês, com a confirmação no próprio cartão (idioma)", async ({ browser, start }) => {
  const app = await start();
  const TEXTO: Record<"es" | "en", { pergunta: string; ganha: string; tirar: string }> = {
    es: { pergunta: "¿Quitar del tablero?", ganha: "Recibe la etiqueta Revisión y sigue en Tareas.", tirar: "Quitar" },
    en: { pergunta: "Take it off the board?", ganha: "It gets the Review tag and stays in Tasks.", tirar: "Take off" },
  };
  for (const i of ["es", "en"] as const) {
    const pedidos: unknown[] = [];
    const page = await abreTelaEm(
      browser,
      app.url("/"),
      i,
      {
        prepara: async (p) => {
          await p.clock.setFixedTime(new Date(AGORA));
          await cena(p);
          await p.route("**/api/quadro/revisao", (route) => {
            pedidos.push(route.request().postDataJSON());
            return route.fulfill({ json: { versao: 2 } });
          });
        },
        pronta: (p) => expect(p.locator('[data-numero="503"]')).toBeVisible(),
      },
      [1248, ALTURA_DA_ACAO],
    );
    await page.locator('[data-testid="quadro-item"][data-item="503"] [data-testid="cartao-tirar"]').click();
    const faixa = page.locator('[data-testid="quadro-item"][data-item="503"] [data-testid="cartao-confirma"]');
    await expect(faixa, i).toContainText(TEXTO[i].pergunta);
    await expect(faixa, i).toContainText(TEXTO[i].ganha);
    await expect(faixa.getByRole("button", { name: TEXTO[i].tirar, exact: true }), i).toBeVisible();
    expect(pedidos, `${i}: confirmar ainda não gravou`).toEqual([]);
    await page.context().close();
  }
});

test.describe("toque", () => {
  test.use({ hasTouch: true });
  test("TQ-9: a 390 px, pelo toque, o botão de tirar tem alvo de 44 px e o toque confirma e tira (R-13, A-4)", async ({ page, start }) => {
    const app = await start();
    const pedidos = await prepara(page);
    await abre(page, app.url("/"), 390, 844);
    const botao = tirar(page);
    const caixa = (await botao.boundingBox())!;
    // 44 px: alvo do toque (resposta 4, item 1: "Alvo 44 abaixo de 1200 e no toque")
    expect(caixa.width, "largura do alvo").toBeGreaterThanOrEqual(44);
    expect(caixa.height, "altura do alvo").toBeGreaterThanOrEqual(44);
    await botao.tap();
    await item(page, 503).getByRole("button", { name: "Tirar", exact: true }).tap();
    await expect.poll(() => pedidos.length).toBe(1);
    expect(pedidos[0]).toEqual({ tarefa: 503, posta: true });
  });
});

test("TQ-10: o título de 130 letras continua inteiro no cartão que está para sair do quadro (título, R-14)", async ({ page, start }) => {
  const app = await start();
  await prepara(page);
  await abre(page, app.url("/"));
  await expect(um(page, 502).getByTestId("quadro-titulo")).toHaveText(TITULO_LONGO);
  await tirar(page, 502).click();
  await expect(item(page, 502).getByTestId("cartao-confirma")).toBeVisible();
  // a confirmação ocupa a linha de metadados; o título de 130 letras não pode sumir nem ser cortado
  await expect(um(page, 502).getByTestId("quadro-titulo")).toHaveText(TITULO_LONGO);
});
