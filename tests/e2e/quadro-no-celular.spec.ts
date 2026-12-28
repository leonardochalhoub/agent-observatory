// Folha quadro-no-celular (SPEC_232, R-13 e R-14; prova A-7), no Dashboard. Contrato: cvg/tasks/T-20261222-quadro-no-celular.md.
// A 390 px: as cinco opções com a cor e o sinal da situação (QC-1); as cinco colunas numa faixa que passa com o dedo (QC-2);
// tocar leva à coluna e passar troca a opção (QC-3); "Com erro" vazia com borda de 1 px (QC-5); os nomes dos atalhos em 12/16, sem corte (QC-6).
// O quadro da Agile (QC-7 e QC-8) está em agile-quadro.spec.ts. Dados: a cena inventada de dashboard-cena.ts.
import type { Browser, Page } from "@playwright/test";
import { expect, test } from "./app";
import { cena, colunas, quadroFalso } from "./dashboard-cena";

const ORDEM = ["planejada", "andamento", "esperando", "erro", "concluida"] as const;
const faixa = (page: Page) => page.locator('[data-testid="quadro"] .quadro-grade');
const coluna = (page: Page, id: string) => page.locator(`section[data-testid="coluna-${id}"]`);
const opcao = (page: Page, id: string) => page.getByTestId(`aba-${id}`);
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

/** A cor que um valor CSS vira no navegador (rgb), para comparar a cor de um sinal com a de um token. */
const rgb = (page: Page, valor: string) =>
  page.evaluate((v) => {
    const p = document.createElement("span");
    p.style.color = v;
    document.body.append(p);
    const c = getComputedStyle(p).color;
    p.remove();
    return c;
  }, valor);

/** Uma página com a cena inventada, no tamanho, no tema e no idioma pedidos, com o quadro na tela. */
async function abre(browser: Browser, url: string, largura: number, altura: number, tema: "dark" | "light", idioma: "pt" | "es" | "en" = "pt") {
  const contexto = await browser.newContext({ viewport: { width: largura, height: altura }, colorScheme: tema });
  await contexto.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: new URL("/", url).href }]);
  const page = await contexto.newPage();
  await cena(page);
  await page.goto(url);
  await expect(page.locator('[data-testid="quadro-cartao"]:visible').first()).toBeVisible();
  return page;
}

test("QC-1 (B-1, R-13): a 390 px, cada opção do quadro tem a cor da coluna e um sinal próprio da situação, nos dois temas", async ({ browser, start }) => {
  const app = await start();
  for (const tema of ["dark", "light"] as const) {
    const page = await abre(browser, app.url("/"), 390, 844, tema);
    const cores: string[] = [];
    const sinais: string[] = [];
    for (const id of ORDEM) {
      const cor = await opcao(page, id).evaluate((e) => getComputedStyle(e).getPropertyValue("--cor").trim());
      const deColuna = await coluna(page, id).evaluate((e) => getComputedStyle(e).getPropertyValue("--cor").trim());
      expect(cor, `${tema}: ${id} sem cor`).not.toBe("");
      expect(cor, `${tema}: ${id} tem a cor da coluna`).toBe(deColuna);
      await expect(opcao(page, id).locator("svg"), `${tema}: ${id} tem um sinal`).toHaveCount(1);
      const sinal = await opcao(page, id).locator("svg").evaluate((s) => getComputedStyle(s).color);
      expect(sinal, `${tema}: o sinal de ${id} tem a cor da situação`).toBe(await rgb(page, cor));
      cores.push(cor);
      sinais.push(await opcao(page, id).locator("svg").innerHTML());
    }
    expect(new Set(cores).size, `${tema}: cinco cores diferentes`).toBe(5);
    expect(new Set(sinais).size, `${tema}: cinco sinais diferentes (a forma também diz a situação)`).toBe(5);
  }
});

test("QC-2 (B-2, R-14): a 390 px, as cinco colunas ficam numa faixa que passa com o dedo, uma por tela, sem a vizinha aparecer e sem a página rolar de lado", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app.url("/"), 390, 844, "dark");
  const faixaDeColunas = faixa(page);
  expect(await faixaDeColunas.evaluate((e) => getComputedStyle(e).scrollSnapType), "a faixa encaixa cada coluna").toBe("x mandatory");
  expect(await faixaDeColunas.evaluate((e) => e.scrollWidth > e.clientWidth), "a faixa é mais larga que a tela").toBe(true);
  const caixa = async (id: string) => (await coluna(page, id).boundingBox())!;
  const escolhida = await caixa("esperando");
  // 390 - 2 × 16 de recuo = 358
  expect(Math.round(escolhida.width), "a coluna toma a tela").toBe(358);
  expect((await caixa("erro")).x, "a seguinte fica fora da tela").toBeGreaterThanOrEqual(390);
  const anterior = await caixa("andamento");
  expect(anterior.x + anterior.width, "a anterior fica fora da tela").toBeLessThanOrEqual(0);
  expect(await semRolagem(page), "a página não rola de lado").toBe(true);
});

test("QC-10 (B-3 a B-5): a 390 px, cabeçalho em linhas, cartão na largura toda e o Vigia sem cobrir nada", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app.url("/"), 390, 844, "light");
  const col = coluna(page, "esperando");
  const nome = (await col.locator("h3").boundingBox())!;
  const total = (await col.locator(".quadro-total").boundingBox())!;
  const filtro = (await col.locator(".quadro-filtro").boundingBox())!;
  expect(Math.abs(nome.y - total.y), "nome e número na mesma linha").toBeLessThanOrEqual(4);
  expect(filtro.height, "o filtro tem alvo de 44").toBeGreaterThanOrEqual(44);
  expect(filtro.y, "o filtro fica abaixo do nome").toBeGreaterThan(nome.y + nome.height);
  const item = (await col.getByTestId("quadro-item").first().boundingBox())!;
  const cartao = (await col.getByTestId("quadro-cartao").first().boundingBox())!;
  expect(cartao.width, "o cartão toma o item inteiro").toBeGreaterThanOrEqual(item.width - 1);
  const vigia = page.locator('[data-testid="quadro"] .vigia');
  if (await vigia.count()) {
    const v = (await vigia.boundingBox())!;
    const dentro = await vigia.locator("*").evaluateAll((es) => es.filter((e) => e.getClientRects().length && !e.closest(".vigia-flutua")).map((e) => e.getBoundingClientRect()).map((r) => [r.top, r.bottom]));
    for (const [t, f] of dentro) {
      expect(t, "nada do Vigia sobe além da sua linha").toBeGreaterThanOrEqual(v.y - 1);
      expect(f, "nada do Vigia desce além da sua linha").toBeLessThanOrEqual(v.y + v.height + 1);
    }
    const abas = (await page.locator('[data-testid="quadro"] .quadro-abas').boundingBox())!;
    expect(v.y + v.height, "o Vigia termina antes das opções").toBeLessThanOrEqual(abas.y);
  }
});

test("QC-11 (tarefa 339): a 390 px, o botão de posição tem a sua coluna, a data fica à esquerda, o cartão tem recuo com o ícone em coluna fixa e só quem espera você é creme no claro", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app.url("/"), 390, 844, "light");
  const col = coluna(page, "esperando");
  await col.getByTestId("coluna-mais").click();
  await expect(col.getByTestId("quadro-cartao")).toHaveCount(17); // 11 esperam você + 6 esperam outra coisa
  const medidas = await col.getByTestId("quadro-item").evaluateAll((itens) =>
    itens.slice(0, 3).concat(itens.slice(-1)).map((li) => {
      const cartao = li.querySelector<HTMLElement>(".quadro-cartao")!;
      const r = (e: Element) => e.getBoundingClientRect();
      const c = r(cartao), s = getComputedStyle(cartao);
      const botao = r(li.querySelector('[data-testid="cartao-posicao"]')!);
      const meta = cartao.querySelector<HTMLElement>(".quadro-meta")!;
      const icone = r(cartao.querySelector(".quadro-icone")!);
      const titulo = r(cartao.querySelector(".quadro-titulo")!);
      return {
        espera: cartao.hasAttribute("data-espera"),
        direita: c.right - parseFloat(s.borderRightWidth) - botao.right,
        baixo: c.bottom - parseFloat(s.borderBottomWidth) - botao.bottom,
        folga: botao.left - (r(meta).right - parseFloat(getComputedStyle(meta).paddingRight)),
        acima: botao.top - r(meta).top,
        data: r(meta.querySelector(".quadro-desde")!).left - r(meta).left,
        recuo: icone.left - c.left - parseFloat(s.borderLeftWidth),
        coluna: icone.left - c.left,
        aposIcone: titulo.left - icone.right,
        texto: [".quadro-motivo", ".quadro-meta"].map((q) => r(cartao.querySelector(q)!).left - titulo.left),
        fundo: s.backgroundColor,
      };
    }),
  );
  expect(medidas.map((m) => m.espera), "três que esperam você e um que espera outra coisa").toEqual([true, true, true, false]);
  for (const m of medidas) {
    // coluna do botão: 8 px da borda (right e bottom 9 = 1 de borda + 8); o pé tem 48 de recuo: 1 + 12 + 48 = 61, menos 9 + 44 do botão = 8
    expect(m.direita, "botão a 8 px da borda direita").toBeCloseTo(8, 0);
    expect(m.baixo, "botão a 8 px da borda de baixo").toBeCloseTo(8, 0);
    expect(m.folga, "o texto do pé para 8 px antes do botão").toBeCloseTo(8, 0);
    // pé: botão sobe 9 + 44 = 53 e o pé começa a 1 + 10 + 42 = 53: o botão não entra no texto de cima
    expect(m.acima, "o botão cabe na altura do pé").toBeGreaterThanOrEqual(-0.5);
    expect(m.data, "data alinhada à esquerda").toBeCloseTo(0, 0);
    // recuo: 12 px da borda; 10 px em quem tem a borda de 4 (assim o ícone cai quase no mesmo lugar: 13 e 14 px)
    expect(m.recuo).toBeGreaterThanOrEqual(10);
    expect(m.recuo).toBeLessThanOrEqual(12);
    expect(Math.abs(m.coluna - medidas[0]!.coluna), "ícone em coluna fixa").toBeLessThanOrEqual(1);
    // 30 - 12 - 12 = 6 (e 28 - 10 - 12 = 6)
    expect(m.aposIcone, "título a 6 px do ícone").toBeCloseTo(6, 0);
    for (const x of m.texto) expect(x, "motivo e pé na mesma coluna do título").toBeCloseTo(0, 0);
    // claro: creme #fff4e6 em quem espera você; branco (--color-subtle) no resto
    expect(m.fundo).toBe(m.espera ? "rgb(255, 244, 230)" : "rgb(255, 255, 255)");
  }
});

test("QC-3 (B-3, R-14): a 390 px, tocar numa opção leva a faixa até a coluna, e passar a faixa troca a opção marcada", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app.url("/"), 390, 844, "light");
  // a coluna está alinhada quando a sua borda esquerda cai onde a faixa começa a mostrar (o recuo de 16 px da faixa)
  const alinhada = (id: string) =>
    page.evaluate((nome) => {
      const g = document.querySelector<HTMLElement>('[data-testid="quadro"] .quadro-grade')!;
      const c = document.querySelector<HTMLElement>(`section[data-testid="coluna-${nome}"]`)!;
      return Math.abs(c.getBoundingClientRect().left - (g.getBoundingClientRect().left + parseFloat(getComputedStyle(g).paddingLeft))) <= 2;
    }, id);
  await expect.poll(() => alinhada("esperando"), "ao abrir, a faixa está em quem espera você").toBe(true);
  await opcao(page, "concluida").click();
  await expect.poll(() => alinhada("concluida"), "tocar leva à coluna").toBe(true);
  await expect(opcao(page, "concluida")).toHaveAttribute("aria-pressed", "true");
  expect(await semRolagem(page), "a página não rola de lado").toBe(true);
  // passar com o dedo: a faixa volta à primeira coluna e a opção marcada passa a ser ela
  await faixa(page).evaluate((e) => e.scrollTo({ left: 0 }));
  await expect(opcao(page, "planejada")).toHaveAttribute("aria-pressed", "true");
  await expect(opcao(page, "concluida")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator('[data-testid^="aba-"][aria-pressed="true"]'), "uma opção marcada por vez").toHaveCount(1);
});

test("QC-5 (B-4, R-13): \"Com erro\" vazia tem borda de 1 px, como as outras colunas, nos dois temas e nas duas larguras", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, altura] of [[390, 844], [1248, 790]] as const) {
    for (const tema of ["dark", "light"] as const) {
      const page = await abre(browser, app.url("/"), largura, altura, tema);
      await expect(coluna(page, "erro")).toHaveAttribute("data-vazia", "");
      const borda = (id: string) => coluna(page, id).evaluate((e) => { const s = getComputedStyle(e); return [s.borderTopWidth, s.borderTopStyle, s.borderTopColor]; });
      const erro = await borda("erro");
      expect(erro.slice(0, 2), `${largura} ${tema}: borda de 1 px sólida`).toEqual(["1px", "solid"]);
      expect(erro[2], `${largura} ${tema}: a cor da borda é a das outras`).toBe((await borda("planejada"))[2]);
    }
  }
});

test("QC-6 (B-5, R-14): a 390 e a 360 px, os cinco nomes dos atalhos têm 12 px sobre 16, com 4 px de vão, e nenhum corta, nos três idiomas", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, idioma] of [[390, "pt"], [390, "es"], [390, "en"], [360, "pt"]] as const) {
    const page = await abre(browser, app.url("/"), largura, 844, "dark", idioma);
    const atalhos = page.locator('[data-testid="quadro"] .quadro-abas');
    await expect(atalhos.locator("button"), `${largura} ${idioma}: cinco atalhos`).toHaveCount(5);
    expect(await atalhos.evaluate((e) => getComputedStyle(e).columnGap), `${largura} ${idioma}: vão de 4 px`).toBe("4px");
    const medidas = await atalhos.locator("button").evaluateAll((es) =>
      es.map((e) => {
        const s = getComputedStyle(e);
        return { fonte: s.fontSize, linha: s.lineHeight, cabe: e.scrollWidth <= e.clientWidth + 1 && e.scrollHeight <= e.clientHeight + 1, nome: e.textContent };
      }),
    );
    for (const m of medidas) {
      expect(m.fonte, `${largura} ${idioma} ${m.nome}: fonte`).toBe("12px");
      expect(m.linha, `${largura} ${idioma} ${m.nome}: entrelinha`).toBe("16px");
      expect(m.cabe, `${largura} ${idioma} ${m.nome}: sem corte`).toBe(true);
    }
  }
});

test("QC-9 (B-3, R-14): a 390 px, sem ninguém esperando, a faixa abre alinhada na coluna marcada, também quando os dados chegam depois", async ({ browser, start }) => {
  const app = await start();
  for (const atrasado of [false, true]) {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "light" })).newPage();
    await cena(page, { quadro: (p) => quadroFalso(p, colunas({ esperando: [] })) });
    let solta = () => {};
    if (atrasado) {
      const espera = new Promise<void>((ok) => (solta = ok));
      // registrada depois da cena, responde primeiro: segura o quadro e passa adiante
      await page.route("**/api/quadro?*", async (rota) => {
        await espera;
        await rota.fallback();
      });
    }
    await page.goto(app.url("/"));
    if (atrasado) {
      await expect(faixa(page)).toBeVisible(); // o esqueleto, ainda sem dado
      await expect(opcao(page, "andamento")).toHaveCount(0);
      solta();
    }
    await expect(opcao(page, "andamento")).toHaveAttribute("aria-pressed", "true");
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const g = document.querySelector<HTMLElement>('[data-testid="quadro"] .quadro-grade')!;
            const x = (id: string) => document.querySelector(`section[data-testid="coluna-${id}"]`)!.getBoundingClientRect().left;
            const borda = g.getBoundingClientRect().left + parseFloat(getComputedStyle(g).paddingLeft);
            return Math.abs(x("andamento") - borda) <= 2 && x("planejada") < 0;
          }),
        `dados ${atrasado ? "depois" : "na hora"}: a faixa está em Em andamento, com Planejada à esquerda`,
      )
      .toBe(true);
    expect(await semRolagem(page), "a página não rola de lado").toBe(true);
  }
});

test("QC-12 (tarefa 339): a 390 px, no cabeçalho da coluna o resumo fica abaixo do nome e o filtro abaixo do resumo, sem um cobrir o outro", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app.url("/"), 390, 844, "light");
  for (const id of ["andamento", "esperando"]) {
    await opcao(page, id).click();
    const cab = coluna(page, id).locator(".quadro-coluna-cab");
    const caixa = async (q: string) => (await cab.locator(q).boundingBox())!;
    const [nome, total, resumo, filtro] = [await caixa("h3"), await caixa(".quadro-total"), await caixa(".quadro-resumo"), await caixa(".quadro-filtro")];
    expect(resumo.y, `${id}: resumo abaixo do nome`).toBeGreaterThanOrEqual(nome.y + nome.height - 0.5);
    expect(filtro.y, `${id}: filtro abaixo do resumo`).toBeGreaterThanOrEqual(resumo.y + resumo.height - 0.5);
    // nome e número lado a lado: o vão da grade é de 8 px
    expect(total.x - (nome.x + nome.width), `${id}: número junto do nome`).toBeCloseTo(8, 0);
  }
});
