// Cabeçalho compacto do quadro (spec 443): sem linha vazia, altura = 56 px + a linha do resumo (CC-1), e o aviso da ordem
// dos bots que aparece por inteiro, sem mudar a altura do cabeçalho, sem empurrar nem cobrir cartão, com Desfazer
// funcionando nos três idiomas (CC-2). Cena inventada (dashboard-cena.ts); a ordem guardada é simulada aqui.
import type { Locator, Page } from "@playwright/test";
import { expect, inspect, test } from "./app";
import { AGORA, cena, colunas, quadroFalso } from "./dashboard-cena";

type Pedido = { topo?: number[]; automatica?: number[]; coluna?: string };
/** as colunas com cartões da cena (a de erro vem vazia) */
const ID_COLUNAS = ["planejada", "andamento", "esperando", "concluida"] as const;
const coluna = (page: Page, id: string) => page.locator(`section[data-testid="coluna-${id}"]`);
const cartaoNo = (page: Page, n: number) => page.locator(`[data-testid="quadro-cartao"][data-numero="${n}"]`);
const numeros = (page: Page, id: string) =>
  coluna(page, id).getByTestId("quadro-item").evaluateAll((es) => es.map((e) => Number((e as HTMLElement).dataset.item)));
/** Altura do conteúdo do cabeçalho: sem a borda e sem o respiro de 8 px (padding-top) que a coluna aberta põe no alto. */
const alturaCabeca = (page: Page, id: string) =>
  coluna(page, id).locator(".quadro-coluna-cab").evaluate((e) => {
    const s = getComputedStyle(e);
    const fora = [s.paddingTop, s.paddingBottom, s.borderTopWidth, s.borderBottomWidth].reduce((soma, v) => soma + parseFloat(v), 0);
    return Math.round((e.getBoundingClientRect().height - fora) * 10) / 10;
  });
/** Altura da linha 3 do cabeçalho, onde ficam o resumo e o filtro: vale a maior das duas. */
const linhaTres = (page: Page, id: string) =>
  coluna(page, id).evaluate((sec) => {
    const altura = (seletor: string) => sec.querySelector<HTMLElement>(seletor)?.getBoundingClientRect().height ?? 0;
    return Math.round(Math.max(altura(".quadro-resumo"), altura(".quadro-filtro")) * 10) / 10;
  });
/** Distância do fim do cabeçalho ao primeiro cartão da coluna. */
const abaixoDoCabeca = (page: Page, id: string) =>
  coluna(page, id).evaluate((sec) => {
    const cabeca = sec.querySelector<HTMLElement>(".quadro-coluna-cab")!.getBoundingClientRect();
    const primeiro = sec.querySelector<HTMLElement>('[data-testid="quadro-cartao"]')!.getBoundingClientRect();
    return Math.round((primeiro.top - cabeca.bottom) * 10) / 10;
  });
/** Onde está cada cartão de todas as colunas, na janela: se o aviso empurrou algum, a lista muda. */
const posicoes = (page: Page) =>
  page.locator('[data-testid="quadro-cartao"]').evaluateAll((es) =>
    es.map((e) => {
      const r = e.getBoundingClientRect();
      return [(e as HTMLElement).dataset.numero, Math.round(r.left), Math.round(r.top)];
    }));
const rotuloPessoa = {
  pt: "Ordem sua. Voltar à ordem automática",
  es: "Orden manual. Volver al orden automático",
  en: "Your order. Back to automatic order",
} as const;
const rotuloRobo = { pt: "Ordem dos bots", es: "Orden de los bots", en: "Bots' order" } as const;
const rotuloDesfazer = { pt: "Desfazer", es: "Deshacer", en: "Undo" } as const;

/** A ordem guardada muda a lista de Planejada no GET seguinte, como o servidor faria; cada POST fica anotado. */
async function prepara(page: Page, lista: number[] = []) {
  const estado = { versao: 1, lista };
  const pedidos: Pedido[] = [];
  const ordenaPelo = <T extends { numero: number }>(cs: T[]) => {
    const pos = (t: T, i: number) => (estado.lista.includes(t.numero) ? estado.lista.indexOf(t.numero) : estado.lista.length + i);
    return cs.map((t, i) => ({ t, p: pos(t, i) })).sort((a, b) => a.p - b.p).map((x) => x.t);
  };
  await cena(page, {
    quadro: (p) => {
      const q = quadroFalso(p, colunas());
      for (const c of q.colunas) if (c.id === "planejada") c.cartoes = ordenaPelo(c.cartoes);
      return { ...q, ordem: { versao: estado.versao, lista: [...estado.lista] } };
    },
  });
  await page.route("**/api/quadro/ordem", async (route) => {
    const corpo = route.request().postDataJSON() as Pedido;
    pedidos.push(corpo);
    if (corpo.topo) estado.lista = [...corpo.topo, ...estado.lista.filter((n) => !corpo.topo!.includes(n))];
    if (corpo.automatica) estado.lista = estado.lista.filter((n) => !corpo.automatica!.includes(n));
    estado.versao += 1;
    return route.fulfill({ json: { versao: estado.versao } });
  });
  return pedidos;
}

/** Leva o cartão ao topo da coluna: solta 4 px abaixo do alto do primeiro cartão, como uma pessoa faria. */
async function moveToTop(page: Page, moving: Locator, first: Locator) {
  const a = (await moving.boundingBox())!;
  const b = (await first.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2, b.y + 4, { steps: 8 });
  await page.mouse.up();
}

// Com menos altura, a coluna fechada mostra só os primeiros cartões: as medidas de cartão são feitas em 1600 px,
// onde a cena inteira está na tela (o cabeçalho não depende da altura da janela).
for (const [largura, altura] of [[1272, 649], [1760, 900]] as const) {
  test(`CC-1 ${largura} × ${altura}: o cabeçalho das colunas com cartões tem 56 px mais a linha do resumo (80 com resumo de uma linha) e o primeiro cartão começa 8 px abaixo dele (R-1, R-2, A-1)`, async ({ page, start }) => {
    const app = await start();
    await prepara(page);
    await page.setViewportSize({ width: largura, height: altura });
    await page.clock.setFixedTime(new Date(AGORA));
    await page.goto(app.url("/"));
    await expect(cartaoNo(page, 501)).toBeVisible();
    const medidas: Record<string, { altura: number; linha3: number; abaixo: number }> = {};
    for (const id of ID_COLUNAS)
      medidas[id] = { altura: await alturaCabeca(page, id), linha3: await linhaTres(page, id), abaixo: await abaixoDoCabeca(page, id) };
    // sem linha vazia: linha 1 (28) + vão (2) + linha 2 (24) + vão (2) + linha 3 (o resumo), e o primeiro cartão 8 px abaixo
    expect(
      Object.fromEntries(ID_COLUNAS.map((id) => [id, { altura: medidas[id]!.altura, abaixo: medidas[id]!.abaixo }])),
      `${largura} × ${altura}: cabeçalho = 56 px + linha 3, e cartão 8 px abaixo`,
    ).toEqual(Object.fromEntries(ID_COLUNAS.map((id) => [id, { altura: 56 + medidas[id]!.linha3, abaixo: 8 }])));
    // com o resumo em uma linha (Planejada e Concluída, hoje): 80 px
    expect(medidas.planejada!.altura, `${largura} × ${altura}: Planejada com resumo de uma linha`).toBe(80);
    expect(medidas.concluida!.altura, `${largura} × ${altura}: Concluída com resumo de uma linha`).toBe(80);
  });
}

for (const idioma of ["pt", "es", "en"] as const) {
  test(`CC-2 ${idioma}: o aviso da ordem dos bots aparece por inteiro, não muda a altura do cabeçalho nem empurra cartão, e Desfazer restaura (R-3, A-2)`, async ({ page, start }) => {
    const app = await start();
    const pedidos = await prepara(page);
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
    await page.clock.setFixedTime(new Date(AGORA));
    await page.setViewportSize({ width: 1272, height: 1600 });
    await page.goto(app.url("/"));
    await expect(cartaoNo(page, 501)).toBeVisible();
    const cartoesAntes = await posicoes(page);
    const cabecaAntes = await alturaCabeca(page, "planejada");
    await page.setViewportSize({ width: 1272, height: 649 });
    const cabecaAntes649 = await alturaCabeca(page, "planejada");
    await page.setViewportSize({ width: 1272, height: 1600 });

    // o cartão 502 (segundo de Planejada) vai para o topo: a ordem passa a ser a da pessoa
    await moveToTop(page, cartaoNo(page, 502), cartaoNo(page, 501));
    await expect.poll(() => pedidos.length).toBe(1);
    expect(pedidos[0]).toEqual({ topo: [502], coluna: "planejada" });
    await expect.poll(() => numeros(page, "planejada")).toEqual([502, 501, 503, 504]);

    // a pessoa volta à ordem dos bots: aparece o aviso com Desfazer
    const planejada = coluna(page, "planejada");
    await planejada.getByTestId("coluna-ordem").getByRole("button", { name: rotuloPessoa[idioma], exact: true }).click();
    const aviso = planejada.locator(".quadro-selo-volta");
    await expect(aviso).toBeVisible();
    await expect(aviso).toContainText(rotuloRobo[idioma]);
    expect(pedidos[1]).toEqual({ automatica: [502], coluna: "planejada" });
    await expect.poll(() => numeros(page, "planejada")).toEqual([501, 502, 503, 504]);

    // o aviso não mexe em nada: cabeçalho e cartões iguais aos de antes, e nenhum cartão coberto
    expect(await alturaCabeca(page, "planejada"), "a altura do cabeçalho não muda com o aviso").toBe(cabecaAntes);
    expect(await posicoes(page), "nenhum cartão sai do lugar com o aviso").toEqual(cartoesAntes);
    const caixaAviso = (await aviso.boundingBox())!;
    const cruza = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
      !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
    for (const cartao of await page.locator('[data-testid="quadro-cartao"]').all()) {
      const caixa = (await cartao.boundingBox())!;
      expect(cruza(caixaAviso, caixa), `o aviso não cobre o cartão ${await cartao.getAttribute("data-numero")}`).toBe(false);
    }

    // na janela de 649 px: o aviso inteiro, dentro da coluna e da tela, e o cabeçalho com a mesma altura
    await page.setViewportSize({ width: 1272, height: 649 });
    expect(await alturaCabeca(page, "planejada"), "a altura do cabeçalho não muda em 649 px").toBe(cabecaAntes649);
    expect((await inspect(aviso)).cut, "o texto do aviso aparece inteiro").toEqual([]);
    const caixaColuna = (await planejada.boundingBox())!;
    const caixaJanela = (await aviso.boundingBox())!;
    expect(caixaJanela.x, "o aviso começa dentro da coluna").toBeGreaterThanOrEqual(caixaColuna.x - 0.5);
    expect(caixaJanela.x + caixaJanela.width, "o aviso termina dentro da coluna").toBeLessThanOrEqual(caixaColuna.x + caixaColuna.width + 0.5);
    expect(caixaJanela.x + caixaJanela.width, "o aviso termina dentro da tela").toBeLessThanOrEqual(1272);

    // Desfazer manda a ordem de volta e o aviso some
    await page.setViewportSize({ width: 1272, height: 1600 });
    await aviso.getByRole("button", { name: rotuloDesfazer[idioma], exact: true }).click();
    await expect(aviso).toHaveCount(0);
    expect(pedidos.at(-1)).toEqual({ topo: [502], coluna: "planejada" });
    await expect.poll(() => numeros(page, "planejada")).toEqual([502, 501, 503, 504]);
    await expect(planejada.getByTestId("coluna-ordem").getByRole("button", { name: rotuloPessoa[idioma], exact: true })).toBeVisible();
  });
}

for (const [largura, altura] of [[390, 844], [1272, 649]] as const) {
  for (const idioma of ["pt", "es", "en"] as const) {
    test(`CC-3 ${largura} × ${altura} ${idioma}: o aviso da ordem não cobre nenhum botão nem cartão e não muda a altura do cabeçalho`, async ({ page, start }) => {
      const app = await start();
      await prepara(page, [502]);
      await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
      await page.clock.setFixedTime(new Date(AGORA));
      await page.setViewportSize({ width: largura, height: altura });
      await page.goto(app.url("/"));
      const planejada = coluna(page, "planejada");
      const voltar = planejada.getByTestId("coluna-ordem").getByRole("button", { name: rotuloPessoa[idioma], exact: true });
      await expect(voltar).toBeVisible();
      const antes = await alturaCabeca(page, "planejada");
      await voltar.click();
      const aviso = planejada.locator(".quadro-selo-volta");
      await expect(aviso).toBeVisible();
      await expect(planejada.getByTestId("coluna-mais")).toBeVisible();
      expect(await alturaCabeca(page, "planejada"), "a altura do cabeçalho não muda").toBe(antes);
      if (largura > 900) expect(antes).toBe(80);
      const cobertos = await aviso.evaluate((el) => {
        const a = el.getBoundingClientRect();
        return [...document.querySelectorAll<HTMLElement>('.quadro button, [data-testid="quadro-cartao"]')]
          .filter((o) => !el.contains(o))
          .filter((o) => {
            const b = o.getBoundingClientRect();
            return b.width > 0 && a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
          })
          .map((o) => o.getAttribute("aria-label") ?? o.textContent);
      });
      expect(cobertos).toEqual([]);
      // no celular o "Dos bots" logo abaixo já identifica o aviso: à vista fica só o Desfazer
      const aVista = largura > 640 ? aviso : aviso.getByRole("button", { name: rotuloDesfazer[idioma], exact: true });
      expect((await inspect(aVista)).cut, "o que está à vista aparece inteiro").toEqual([]);
      const caixa = (await aviso.boundingBox())!;
      expect(caixa.x).toBeGreaterThanOrEqual(0);
      expect(caixa.x + caixa.width).toBeLessThanOrEqual(largura);
    });
  }
}
