import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { AGORA, avisosFalsos, cartao, cena, colunas, quadroFalso } from "./dashboard-cena";

type IdColuna = "planejada" | "andamento";
type Pedido = { topo?: number[]; automatica?: number[]; coluna?: IdColuna };

const coluna = (page: Page, id: IdColuna) => page.locator(`section[data-testid="coluna-${id}"]`);
const numeros = (alvo: Locator) => alvo.getByTestId("quadro-item").evaluateAll((itens) => itens.map((item) => Number((item as HTMLElement).dataset.item)));

/** A fixture supplies only cards; the real harness supplies the order state written by the real POST route. */
async function quadroComOrdemReal(page: Page, quadro: () => ReturnType<typeof quadroFalso>, projetaLista = false) {
  await page.route("**/api/quadro?*", async (route) => {
    const payload = quadro();
    let ordem: { lista?: number[]; autoria?: unknown } = { lista: [] };
    let autoria: unknown;
    try {
      const respostaReal = await route.fetch();
      const corpoReal = await respostaReal.json() as { ordem: { lista?: number[]; autoria?: unknown }; autoria?: unknown };
      ordem = corpoReal.ordem;
      autoria = corpoReal.autoria;
    } catch {
      // The real harness is torn down when an assertion fails; finish an already-started refresh cleanly.
    }
    if (projetaLista && ordem.lista) {
      for (const c of payload.colunas) {
        const ids = new Set(c.cartoes.map((item) => item.numero));
        const guardados = ordem.lista.filter((id) => ids.has(id));
        c.cartoes = [...guardados.map((id) => c.cartoes.find((item) => item.numero === id)!), ...c.cartoes.filter((item) => !guardados.includes(item.numero))];
      }
    }
    await route.fulfill({ json: { ...payload, ordem, autoria } });
  });
}

async function gravaPedidosReais(page: Page, pedidos: Pedido[]) {
  await page.route("**/api/quadro/ordem", async (route) => {
    pedidos.push(route.request().postDataJSON() as Pedido);
    await route.continue();
  });
}

async function preparaTela(page: Page, appUrl: string) {
  await page.setViewportSize({ width: 1272, height: 1600 });
  await page.clock.setFixedTime(new Date(AGORA));
  await page.goto(appUrl);
}

async function moveToTop(page: Page, moving: Locator, first: Locator) {
  const a = (await moving.boundingBox())!;
  const b = (await first.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2, b.y + 4, { steps: 8 });
  await page.mouse.up();
}

test("T375-A-1: duas colunas guardam ordens independentes e preservam autoria, Desfazer e ícone inerte (R-7)", async ({ page, start }) => {
  const app = await start();
  const pedidos: Pedido[] = [];
  const cards = colunas({
    planejada: [cartao(501, "Primeira planejada", "criado", "Planejada", 1), cartao(502, "Segunda planejada", "criado", "Planejada", 2)],
    andamento: [cartao(511, "Primeiro andamento", "andamento", "Em andamento", 1), cartao(512, "Segundo andamento", "andamento", "Em andamento", 2)],
    esperando: [], erro: [], concluida: [],
  });
  await cena(page, { quadro: () => quadroFalso("semana", cards) });
  await quadroComOrdemReal(page, () => quadroFalso("semana", cards), true);
  await gravaPedidosReais(page, pedidos);
  await preparaTela(page, app.url("/"));

  const card = (n: number) => page.locator(`[data-testid="quadro-cartao"][data-numero="${n}"]`);
  await expect(card(501)).toBeVisible();
  await expect(card(502)).toBeVisible();
  await expect(card(511)).toBeVisible();
  await expect(card(512)).toBeVisible();
  await moveToTop(page, card(502), card(501));
  await expect.poll(() => pedidos.length).toBe(1);
  expect(pedidos[0]).toEqual({ topo: [502], coluna: "planejada" });
  await moveToTop(page, card(512), card(511));
  await expect.poll(() => pedidos.length).toBe(2);
  expect(pedidos[1]).toEqual({ topo: [512], coluna: "andamento" });

  await page.reload();
  await expect.poll(() => numeros(coluna(page, "planejada"))).toEqual([502, 501]);
  await expect.poll(() => numeros(coluna(page, "andamento"))).toEqual([512, 511]);

  const seloPlanejada = coluna(page, "planejada").getByTestId("coluna-ordem");
  const seloAndamento = coluna(page, "andamento").getByTestId("coluna-ordem");
  await expect(seloPlanejada.getByRole("button")).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");
  await expect(seloAndamento.getByRole("button")).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");

  const anteriores = pedidos.length;
  await seloPlanejada.getByRole("button").click();
  const cartaoBots = coluna(page, "planejada").locator(".quadro-selo-volta");
  await expect(cartaoBots).toBeVisible();
  await expect(cartaoBots).toContainText("Ordem dos bots");
  const robot = seloPlanejada.getByRole("img", { name: "Ordem dos bots" });
  await expect(robot).toHaveAccessibleName(/Ordem dos bots/);
  expect(pedidos[anteriores]).toEqual({ automatica: [502], coluna: "planejada" });
  await expect(seloAndamento.getByRole("button")).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");

  const quantosPedidos = pedidos.length;
  await robot.click();
  expect(pedidos).toHaveLength(quantosPedidos);
  await cartaoBots.getByRole("button", { name: "Desfazer", exact: true }).click();
  await expect(seloPlanejada.getByRole("button")).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");
  expect(pedidos.at(-1)).toEqual({ topo: [502], coluna: "planejada" });
  await expect(seloAndamento.getByRole("button")).toHaveAccessibleName("Ordem sua. Voltar à ordem automática");
});

test("T375-A-1: mudança de estado automática conserva a ordem natural da coluna de destino intocada (R-8)", async ({ page, start }) => {
  const app = await start();
  const pedidos: Pedido[] = [];
  let movido = false;
  const naturalPlanejada = [501, 502];
  const naturalAndamento = [511, 512];
  const cards = () => colunas({
    planejada: naturalPlanejada.filter((n) => !movido || n !== 502).map((n, i) => cartao(n, `Planejada ${n}`, "criado", "Planejada", i + 1)),
    andamento: [
      ...naturalAndamento.map((n, i) => cartao(n, `Em andamento ${n}`, "andamento", "Em andamento", i + 1)),
      ...(movido ? [cartao(502, "Segunda planejada", "andamento", "Em andamento", 3)] : []),
    ],
    esperando: [], erro: [], concluida: [],
  });
  await cena(page, { quadro: () => quadroFalso("semana", cards()) });
  await quadroComOrdemReal(page, () => quadroFalso("semana", cards()));
  await gravaPedidosReais(page, pedidos);
  const avisos = await avisosFalsos(page);
  await preparaTela(page, app.url("/"));
  await avisos.pronto();

  const card = (n: number) => page.locator(`[data-testid="quadro-cartao"][data-numero="${n}"]`);
  await expect(card(501)).toBeVisible();
  await expect(card(502)).toBeVisible();
  await moveToTop(page, card(502), card(501));
  await expect.poll(() => pedidos.length).toBe(1);
  expect(pedidos[0]).toEqual({ topo: [502], coluna: "planejada" });
  await expect.poll(() => numeros(coluna(page, "planejada"))).toEqual([502, 501]);
  const naturalAntes = await numeros(coluna(page, "andamento"));
  expect(naturalAntes).toEqual(naturalAndamento);

  movido = true;
  await avisos.manda();
  await expect.poll(() => numeros(coluna(page, "andamento"))).toEqual([511, 512, 502]);
  await expect.poll(() => numeros(coluna(page, "planejada"))).toEqual([501]);
  expect(await numeros(coluna(page, "andamento"))).toEqual([...naturalAntes, 502]);
  await expect(coluna(page, "andamento").getByTestId("coluna-ordem").getByRole("img", { name: "Ordem dos bots" })).toBeVisible();
});

const cenariosOA1 = (["pt", "es", "en"] as const).flatMap((idioma) =>
  (["light", "dark"] as const).map((tema) => ({ idioma, tema })),
);

const rotuloRobo = { pt: "Ordem dos bots", es: "Orden de los bots", en: "Bots' order" } as const;
const rotuloRoboCurto = { pt: "Dos bots", es: "De los bots", en: "Bots' order" } as const;
const rotuloDesfazer = { pt: "Desfazer", es: "Deshacer", en: "Undo" } as const;
const rotuloPessoa = {
  pt: "Ordem sua. Voltar à ordem automática",
  es: "Orden manual. Volver al orden automático",
  en: "Your order. Back to automatic order",
} as const;
const rotuloPessoaCurto = { pt: "Sua ordem", es: "Tu orden", en: "Your order" } as const;

const titulosPorIdioma = {
  pt: ["Planejada", "Em andamento", "Esperando", "Com erro", "Concluída"],
  es: ["Planificada", "En curso", "En espera", "Con error", "Completada"],
  en: ["Planned", "In progress", "Waiting", "Failed", "Done"],
} as const;

const cenariosR2 = ([390, 1272] as const).flatMap((largura) =>
  (["pt", "es", "en"] as const).map((idioma) => ({ largura, idioma })),
);

for (const { largura, idioma } of cenariosR2) {
  test(`OA-LUGAR R2 ${idioma}: título e contagem das cinco colunas a ${largura} px`, async ({ page, start }) => {
    const app = await start({ env: { OBS_VAGAS: "8" } });
    const quadro = quadroFalso();
    const lista = quadro.colunas.map((c, i) => {
      const codigo = ["criado", "andamento", "esperando", "falhou", "concluido"][i];
      c.cartoes = Array.from({ length: 12 }, (_, j) => cartao(700 + i * 20 + j, `Loja Aurora ${j + 1}`, codigo, c.nome, j + 1));
      c.total = c.cartoes.length;
      return c.cartoes[0].numero;
    });
    const acoes = Object.fromEntries(quadro.colunas.map((c) => [c.id, "topo"]));
    await cena(page, { quadro: () => ({ ...quadro, ordem: { lista, versao: 0 }, autoria: { acoes, antigos: [] } }) });
    let versao = 0;
    await page.route("**/api/quadro/ordem", (route) => route.fulfill({ json: { versao: ++versao } }));
    await avisosFalsos(page);
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
    await page.setViewportSize({ width: largura, height: largura === 390 ? 844 : 649 });
    await page.clock.setFixedTime(new Date(AGORA));
    await page.goto(app.url("/"));
    await page.evaluate(() => document.fonts.ready);

    for (const [i, { id }] of quadro.colunas.entries()) {
      if (largura === 390) await page.getByTestId(`aba-${id}`).click();
      const secao = page.getByTestId(`coluna-${id}`);
      const cabeca = secao.locator(".quadro-coluna-cab");
      const titulo = cabeca.getByRole("heading", { name: titulosPorIdioma[idioma][i], exact: true });
      const expansor = cabeca.getByTestId("coluna-mais");
      const selo = cabeca.getByTestId("coluna-ordem");
      const aviso = cabeca.locator(".quadro-selo-volta");
      const pessoa = selo.getByRole("button", { name: rotuloPessoa[idioma], exact: true });
      const mede = async (estado: string) => {
        await expect(titulo).toBeInViewport();
        const medida = await titulo.evaluate((el) => {
          const cabeca = el.parentElement!;
          const total = cabeca.querySelector(".quadro-total")!.getBoundingClientRect();
          const caixa = el.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(el);
          const linhas = [...range.getClientRects()].filter((r) => r.width && r.height);
          return {
            linhas: new Set(linhas.map((r) => Math.round(r.top))).size,
            largura: caixa.width,
            larguraTexto: range.getBoundingClientRect().width,
            esquerda: caixa.left - cabeca.getBoundingClientRect().left,
            totalAoLado: caixa.right <= total.left && caixa.top < total.bottom && total.top < caixa.bottom,
          };
        });
        const caso = `${largura}/${idioma}/${id}/${estado}`;
        expect.soft(medida.linhas, `${caso}: título em uma linha`).toBe(1);
        expect.soft(medida.largura, `${caso}: título na largura do texto`).toBeCloseTo(medida.larguraTexto, 0);
        expect.soft(medida.totalAoLado, `${caso}: contagem ao lado do título`).toBe(true);
        return { esquerda: medida.esquerda, largura: medida.largura };
      };

      await expect(pessoa).toBeVisible();
      for (const aberta of [false, true]) {
        if (aberta) await expansor.click();
        await expect(expansor).toHaveAttribute("aria-expanded", String(aberta));
        await expect(aviso).toHaveCount(0);
        await titulo.scrollIntoViewIfNeeded();
        const estado = aberta ? "expandida" : "recolhida";
        const antes = await mede(`${estado}/sem aviso`);
        const alturaSemAviso = (await cabeca.boundingBox())!.height;
        await pessoa.click();
        await expect(aviso).toBeVisible();
        const depois = await mede(`${estado}/com aviso`);
        expect.soft(depois, `${largura}/${idioma}/${id}: aviso preserva a coluna do título`).toEqual(antes);
        const caixaAviso = (await aviso.boundingBox())!;
        const filtro = (await cabeca.getByTestId("coluna-filtro").boundingBox())!;
        const caixaColuna = (await secao.boundingBox())!;
        // o aviso não entra na altura do cabeçalho, fica dentro da coluna e não cobre o Filtrar (em nenhuma largura)
        expect.soft((await cabeca.boundingBox())!.height, `${largura}/${idioma}/${id}: altura do cabeçalho igual com e sem aviso`).toBe(alturaSemAviso);
        expect.soft(caixaAviso.x >= caixaColuna.x - 0.5 && caixaAviso.x + caixaAviso.width <= caixaColuna.x + caixaColuna.width + 0.5, `${largura}/${idioma}/${id}: aviso dentro da coluna`).toBe(true);
        const cruzaFiltro = !(caixaAviso.x + caixaAviso.width <= filtro.x || filtro.x + filtro.width <= caixaAviso.x || caixaAviso.y + caixaAviso.height <= filtro.y || filtro.y + filtro.height <= caixaAviso.y);
        expect.soft(cruzaFiltro, `${largura}/${idioma}/${id}: aviso não cobre o Filtrar`).toBe(false);
        if (largura === 390) {
          const toque = (await aviso.getByRole("button", { name: rotuloDesfazer[idioma], exact: true }).boundingBox())!;
          expect.soft(toque.height, `${largura}/${idioma}/${id}: Desfazer com 44 px de alvo`).toBeGreaterThanOrEqual(44);
        }
        await aviso.getByRole("button", { name: rotuloDesfazer[idioma], exact: true }).click();
        await expect(pessoa).toBeVisible();
      }
    }
  });
}

// a 390 px o aviso de mudança de ordem não cobre Ver todas nem o primeiro cartão. Dados inventados (Loja Aurora).
for (const idioma of ["pt", "es", "en"] as const) {
  test(`OA-AVISO-390 ${idioma}: o aviso não cobre Ver todas nem o primeiro cartão, em cada coluna`, async ({ page, start }) => {
    const app = await start({ env: { OBS_VAGAS: "8" } });
    const quadro = quadroFalso();
    const lista = quadro.colunas.map((c, i) => {
      const codigo = ["criado", "andamento", "esperando", "falhou", "concluido"][i];
      c.cartoes = Array.from({ length: 12 }, (_, j) => cartao(700 + i * 20 + j, `Loja Aurora ${j + 1}`, codigo, c.nome, j + 1));
      c.total = c.cartoes.length;
      return c.cartoes[0].numero;
    });
    const acoes = Object.fromEntries(quadro.colunas.map((c) => [c.id, "topo"]));
    await cena(page, { quadro: () => ({ ...quadro, ordem: { lista, versao: 0 }, autoria: { acoes, antigos: [] } }) });
    let versao = 0;
    await page.route("**/api/quadro/ordem", (route) => route.fulfill({ json: { versao: ++versao } }));
    await avisosFalsos(page);
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.setFixedTime(new Date(AGORA));
    await page.goto(app.url("/"));
    await page.evaluate(() => document.fonts.ready);
    const cruza = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
      !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);

    for (const { id } of quadro.colunas) {
      await page.getByTestId(`aba-${id}`).click();
      const secao = page.getByTestId(`coluna-${id}`);
      const cabeca = secao.locator(".quadro-coluna-cab");
      const pessoa = cabeca.getByTestId("coluna-ordem").getByRole("button", { name: rotuloPessoa[idioma], exact: true });
      const aviso = cabeca.locator(".quadro-selo-volta");
      await expect(pessoa).toBeVisible();
      await pessoa.click();
      await expect(aviso).toBeVisible();
      const caixaAviso = (await aviso.boundingBox())!;
      const verTodas = (await cabeca.getByTestId("coluna-mais").boundingBox())!;
      const primeiro = (await secao.getByTestId("quadro-item").first().boundingBox())!;
      expect.soft(cruza(caixaAviso, verTodas), `${id}/${idioma}: aviso não cobre Ver todas`).toBe(false);
      expect.soft(cruza(caixaAviso, primeiro), `${id}/${idioma}: aviso não cobre o primeiro cartão`).toBe(false);
      await aviso.getByRole("button", { name: rotuloDesfazer[idioma], exact: true }).click();
      await expect(pessoa).toBeVisible();
    }
  });
}

for (const cenario of cenariosOA1) {
  test(`OA-LUGAR ${cenario.idioma}/${cenario.tema}: aviso, ordem e cabeça em desktop e mobile`, async ({ page, start }) => {
    const app = await start();
    const pedidos: Pedido[] = [];
    const cards = colunas();
    await cena(page, { quadro: () => quadroFalso("semana", cards) });
    await quadroComOrdemReal(page, () => quadroFalso("semana", cards));
    await gravaPedidosReais(page, pedidos);
    const avisos = await avisosFalsos(page);
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: cenario.idioma, url: app.origin }]);
    await page.emulateMedia({ colorScheme: cenario.tema });
    await preparaTela(page, app.url("/"));
    await page.setViewportSize({ width: 1272, height: 1600 });
    await avisos.pronto();

    const col = coluna(page, "planejada");
    const filtro = col.getByTestId("coluna-filtro");
    const cabeca = col.locator(".quadro-coluna-cab");
    const total = col.getByTestId("coluna-total");
    const primeiro = col.getByTestId("quadro-item").first();
    const problemasLayout: string[] = [];
    const verificaTextoVisivel = async (nome: string, alvo: Locator, texto: string) => {
      try {
        await expect(alvo).toContainText(texto, { timeout: 750 });
      } catch {
        problemasLayout.push(`rótulo visível ${nome}: ${texto}`);
      }
    };
    const expandeColuna = async () => {
      const mais = col.getByTestId("coluna-mais");
      if (await mais.isVisible() && (await mais.getAttribute("aria-expanded")) === "false") await mais.click();
    };
    await expandeColuna();
    await expect(page.locator('[data-testid="quadro-cartao"][data-numero="503"]')).toBeVisible();
    await expect(filtro).toBeVisible();
    await expect(primeiro.getByTestId("quadro-titulo")).toHaveText("Avisar quando um modelo não tiver preço");
    const contagemAntes = (await total.innerText()).trim();

    // A autoria nasce de uma interação real com a cena CA-8/9, não de um estado injetado.
    await moveToTop(page, page.locator('[data-testid="quadro-cartao"][data-numero="503"]'), page.locator('[data-testid="quadro-cartao"][data-numero="501"]'));
    await expect.poll(() => pedidos.length).toBe(1);
    expect(pedidos[0]).toEqual({ topo: [503], coluna: "planejada" });
    await expect.poll(() => numeros(col)).toEqual([503, 501, 502, 504]);
    await expect(primeiro.getByTestId("quadro-titulo")).toHaveText("Comparar dois períodos no mesmo gráfico");
    const selo = col.getByTestId("coluna-ordem");
    await verificaTextoVisivel("ordem da pessoa", selo, rotuloPessoaCurto[cenario.idioma]);
    const pessoa = selo.getByRole("button", { name: rotuloPessoa[cenario.idioma], exact: true });
    await expect(pessoa).toHaveAccessibleName(rotuloPessoa[cenario.idioma]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId("aba-planejada").click();
    await expandeColuna();
    await expect(pessoa).toBeVisible();
    const alvoPessoaMobile = await pessoa.boundingBox();
    await page.setViewportSize({ width: 1272, height: 649 });
    const cabecaAntes = await cabeca.boundingBox();
    await expect(pessoa).toBeVisible();
    await pessoa.click();
    await expect.poll(() => numeros(col)).toEqual([501, 502, 503, 504]);
    await expect(primeiro.getByTestId("quadro-titulo")).toHaveText("Avisar quando um modelo não tiver preço");

    const aviso = cabeca.locator(".quadro-selo-volta");
    await expect(aviso).toBeVisible();
    await expect(aviso).toContainText(rotuloRobo[cenario.idioma]);
    const botaoRobo = selo.locator(".quadro-ordem");
    await expect(botaoRobo).toHaveAttribute("aria-label", rotuloRobo[cenario.idioma]);
    await verificaTextoVisivel("ordem dos bots", selo, rotuloRoboCurto[cenario.idioma]);
    const semanticaRobo = await botaoRobo.evaluate((e) => ({
      role: e.getAttribute("role") ?? (e.tagName.toLowerCase() === "img" ? "img" : e.tagName.toLowerCase()),
      tabIndex: (e as HTMLElement).tabIndex,
      cursor: getComputedStyle(e).cursor,
    }));

    const cabecaDepois = await cabeca.boundingBox();
    expect(cabecaAntes && cabecaDepois).toBeTruthy();
    expect(Math.abs(cabecaAntes!.height - cabecaDepois!.height), "a cabeça real mantém a altura ao abrir o aviso").toBeLessThanOrEqual(1);

    for (const tela of [{ largura: 1272, altura: 649 }, { largura: 390, altura: 844 }] as const) {
      await page.setViewportSize({ width: tela.largura, height: tela.altura });
      if (tela.largura < 900) await page.getByTestId("aba-planejada").click();
      await expandeColuna();
      const tituloPrimeiro = primeiro.getByTestId("quadro-titulo");
      const desfazer = aviso.getByRole("button", { name: rotuloDesfazer[cenario.idioma], exact: true });
      await expect(aviso).toBeVisible();
      await expect(tituloPrimeiro).toHaveText("Avisar quando um modelo não tiver preço");
      await expect(total).toHaveText(contagemAntes);
      await expect(aviso).toContainText(rotuloRobo[cenario.idioma]);
      await verificaTextoVisivel("ordem dos bots", selo, rotuloRoboCurto[cenario.idioma]);
      const caixaAviso = await aviso.boundingBox();
      const caixaFiltro = await filtro.boundingBox();
      const caixaRobo = await botaoRobo.boundingBox();
      const caixaTotal = await total.boundingBox();
      const caixas = [
        ["Filtrar", caixaFiltro],
        ["primeiro título", await tituloPrimeiro.boundingBox()],
        ["contagem", caixaTotal],
        ["robô", caixaRobo],
      ] as const;
      expect(caixaAviso, "aviso tem caixa de layout").not.toBeNull();
      for (const [nome, caixa] of caixas) {
        expect(caixa, `${nome} tem caixa de layout`).not.toBeNull();
        const semSobreposicao =
          caixaAviso!.x + caixaAviso!.width <= caixa!.x || caixa!.x + caixa!.width <= caixaAviso!.x ||
          caixaAviso!.y + caixaAviso!.height <= caixa!.y || caixa!.y + caixa!.height <= caixaAviso!.y;
        if (!semSobreposicao) problemasLayout.push(`${tela.largura}: aviso e ${nome} se sobrepõem`);
      }
      for (const [nome, alvo] of [["Filtrar", filtro], ["título", tituloPrimeiro]] as const) {
        try {
          await alvo.click({ trial: true, timeout: 750 });
        } catch (e) {
          problemasLayout.push(`${tela.largura}: ${nome} não recebe clique com o aviso aberto (${String(e).split("\n")[0]})`);
        }
      }
      const caixaDoAviso = await aviso.evaluate((e) => {
        const r = e.getBoundingClientRect();
        const s = getComputedStyle(e);
        return { altura: r.height, branco: s.whiteSpace, quebra: s.overflowWrap, posicao: s.position };
      });
      expect(caixaDoAviso.branco, `${tela.largura}: texto do aviso não quebra`).toBe("nowrap");
      expect(caixaDoAviso.quebra, `${tela.largura}: texto não quebra entre letras`).toBe("normal");

      const acima = (a: NonNullable<typeof caixaAviso>, b: NonNullable<typeof caixaAviso>) => a.y + a.height <= b.y;
      if (tela.largura < 900) {
        // no celular o aviso fica acima do Filtrar e do robô: a linha do ícone, fora da conta da altura
        if (!acima(caixaAviso!, caixaFiltro!) || !acima(caixaAviso!, caixaRobo!))
          problemasLayout.push("390: aviso fora do lugar, acima do Filtrar e do robô");
        const toqueDesfazer = await desfazer.boundingBox();
        if (!toqueDesfazer) {
          problemasLayout.push("mobile: Desfazer sem caixa de toque");
        } else {
          if (toqueDesfazer.width < 44) problemasLayout.push("mobile: caixa de Desfazer abaixo de 44 px de largura");
          if (toqueDesfazer.height < 44) problemasLayout.push("mobile: caixa de Desfazer abaixo de 44 px de altura");
          if (toqueDesfazer.width * toqueDesfazer.height < 44 * 44) problemasLayout.push("mobile: área de Desfazer menor que 44 × 44 px");
        }
        if (!alvoPessoaMobile || alvoPessoaMobile.width < 44 || alvoPessoaMobile.height < 44)
          problemasLayout.push("mobile: caixa do ícone da pessoa abaixo de 44 × 44 px");
      } else {
        expect(caixaDoAviso.altura, "aviso desktop em uma linha de no máximo 32 px").toBeLessThanOrEqual(32);
        const outrosNaCabeca = [
          ["Filtrar", caixaFiltro],
          ["robô", caixaRobo],
          ["contagem", caixaTotal],
          ["título da coluna", await cabeca.getByRole("heading").boundingBox()],
          ["resumo", await cabeca.getByTestId("coluna-resumo").boundingBox()],
          ["Recolher", await cabeca.getByTestId("coluna-mais").boundingBox()],
        ] as const;
        // o aviso pode dividir a linha do ícone com o robô, mas não cobre nenhum outro elemento da cabeça
        for (const [nome, caixa] of outrosNaCabeca) {
          const a = caixaAviso!;
          const sobrepoe = !!caixa && !(a.x + a.width <= caixa.x || caixa.x + caixa.width <= a.x || a.y + a.height <= caixa.y || caixa.y + caixa.height <= a.y);
          if (sobrepoe) problemasLayout.push(`1272: aviso cobre ${nome}`);
        }
      }
      const numAntesClique = await numeros(col);
      const pedidosAntesClique = pedidos.length;
      const alvoRobo = await botaoRobo.boundingBox();
      expect(alvoRobo).not.toBeNull();
      await page.mouse.click(alvoRobo!.x + alvoRobo!.width / 2, alvoRobo!.y + alvoRobo!.height / 2);
      expect(pedidos).toHaveLength(pedidosAntesClique);
      await expect.poll(() => numeros(col)).toEqual(numAntesClique);
      await expect(primeiro.getByTestId("quadro-titulo")).toHaveText("Avisar quando um modelo não tiver preço");
    }
    await aviso.getByRole("button", { name: rotuloDesfazer[cenario.idioma], exact: true }).click();
    await expect.poll(() => pedidos.length).toBe(3);
    expect(pedidos[1]).toEqual({ automatica: [503], coluna: "planejada" });
    expect(pedidos[2]).toEqual({ topo: [503], coluna: "planejada" });
    await expect.poll(() => numeros(col)).toEqual([503, 501, 502, 504]);
    await expect(selo.getByRole("button", { name: rotuloPessoa[cenario.idioma], exact: true })).toBeVisible();
    await expect(primeiro.getByTestId("quadro-titulo")).toHaveText("Comparar dois períodos no mesmo gráfico");
    await expect(total).toHaveText(contagemAntes);
    await verificaTextoVisivel("ordem da pessoa restaurada", selo, rotuloPessoaCurto[cenario.idioma]);
    expect(problemasLayout, "duas larguras sem sobreposição e com alvos clicáveis").toEqual([]);

    expect(semanticaRobo.role, "robô com papel acessível img").toBe("img");
    expect(semanticaRobo.tabIndex, "robô fora da ordem de Tab").toBe(-1);
    expect(semanticaRobo.cursor, "robô sem cursor de ação").not.toBe("pointer");
  });
}
