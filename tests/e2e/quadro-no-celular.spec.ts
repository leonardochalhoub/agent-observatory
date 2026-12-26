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

test("QC-2 (B-2, R-14): a 390 px, as cinco colunas ficam lado a lado numa faixa que passa com o dedo: a escolhida inteira, a ponta da seguinte à vista, sem a página rolar de lado", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app.url("/"), 390, 844, "dark");
  const faixaDeColunas = faixa(page);
  expect(await faixaDeColunas.evaluate((e) => getComputedStyle(e).scrollSnapType), "a faixa encaixa cada coluna").toBe("x mandatory");
  expect(await faixaDeColunas.evaluate((e) => e.scrollWidth > e.clientWidth), "a faixa é mais larga que a tela").toBe(true);
  const caixas = await Promise.all(ORDEM.map((id) => coluna(page, id).boundingBox()));
  // quem espera você abre escolhida: 16 + 326 + 8 de vão; a seguinte começa a 350 e mostra 40 px
  const escolhida = caixas[ORDEM.indexOf("esperando")]!;
  const seguinte = caixas[ORDEM.indexOf("erro")]!;
  expect(escolhida.x, "a escolhida começa dentro da tela").toBeGreaterThanOrEqual(0);
  expect(escolhida.x + escolhida.width, "a escolhida inteira à vista").toBeLessThanOrEqual(390);
  expect(seguinte.x, "a ponta da seguinte com pelo menos 24 px à vista").toBeLessThan(390 - 24);
  expect(seguinte.x + seguinte.width, "a seguinte passa da borda: é a ponta").toBeGreaterThan(390);
  expect(await semRolagem(page), "a página não rola de lado").toBe(true);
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
