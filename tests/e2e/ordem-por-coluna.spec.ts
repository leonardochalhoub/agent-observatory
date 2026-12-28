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
      if (["absolute", "fixed"].includes(caixaDoAviso.posicao))
        problemasLayout.push(`${tela.largura}: aviso fora do fluxo (${caixaDoAviso.posicao})`);

      const acima = (a: NonNullable<typeof caixaAviso>, b: NonNullable<typeof caixaAviso>) => a.y + a.height <= b.y;
      if (tela.largura < 900) {
        const antes = (a: NonNullable<typeof caixaAviso>, b: NonNullable<typeof caixaAviso>) =>
          acima(a, b) || (!acima(b, a) && a.x + a.width <= b.x);
        if (!antes(caixaFiltro!, caixaAviso!) || !antes(caixaAviso!, caixaRobo!))
          problemasLayout.push("390: aviso fora da posição entre Filtrar e o robô");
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
        for (const [nome, caixa] of outrosNaCabeca) {
          if (caixa && !acima(caixaAviso!, caixa) && !acima(caixa, caixaAviso!))
            problemasLayout.push(`1272: aviso divide a linha com ${nome}`);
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
