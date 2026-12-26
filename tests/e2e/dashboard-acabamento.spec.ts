// F63 dashboard-acabamento: barra do topo sem rolagem, aviso sempre com 52 px e cabeçalho grudado com respiro. Dados inventados.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { AGORA, cena, colunas, dashboardFalso, prontas, quadroFalso } from "./dashboard-cena";

const LEITURA = { em: AGORA, orcaForaDesde: AGORA, arquivosComErro: 12, arquivos: ["aa11bb22cc33"] };
const custo = (semPreco: number, modelosSemPreco: string[]) => ({ semPreco, modelosSemPreco });

test("DA-1: a barra do topo não rola de cima a baixo, e os três pontos têm 44 px de alvo", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/"));
  for (const width of [1920, 1440, 1272, 1248, 1100, 984, 768]) {
    await page.setViewportSize({ width, height: 700 });
    expect(await page.locator("header.top").evaluate((e) => e.scrollHeight - e.clientHeight), `${width} px`).toBe(0);
    const alvo = await page.locator("header.top button.mais").evaluate((b) => {
      const d = getComputedStyle(b, "::after");
      return Math.min(parseFloat(d.width), parseFloat(d.height));
    });
    expect(alvo, `${width} px: área de clique`).toBeGreaterThanOrEqual(44);
  }
});

const caso = async (page: Page, muda: Record<string, unknown>) => {
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await cena(page, { dashboard: (p) => dashboardFalso(p, muda) });
  await page.reload();
  await expect(page.getByTestId("aviso-canto")).toBeVisible();
};

test("DA-2: cada aviso, sozinho e os três juntos, tem 52 px e nada cortado, a 1272 e a 984, nos três idiomas", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/"));
  const semNada = { leitura: { em: AGORA, orcaForaDesde: null, arquivosComErro: 0, arquivos: [] }, custo: custo(0, []) };
  const casos = {
    orca: { ...semNada, leitura: { ...semNada.leitura, orcaForaDesde: AGORA } },
    arquivos: { ...semNada, leitura: { ...LEITURA, orcaForaDesde: null } },
    preco: { ...semNada, custo: custo(1234, ["claude-sonnet-5-6"]) },
    precos: { ...semNada, custo: custo(1234, ["claude-sonnet-5-6", "claude-haiku-5-5"]) },
    tres: { leitura: LEITURA, custo: custo(1234, ["claude-sonnet-5-6"]) },
  };
  for (const idioma of ["pt", "es", "en"]) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    for (const [width, height] of [[1272, 649], [984, 662]] as const) {
      await page.setViewportSize({ width, height });
      for (const [nome, muda] of Object.entries(casos)) {
        await caso(page, muda);
        const m = await page.getByTestId("aviso-canto").evaluate((e) => ({
          alto: Math.round(e.getBoundingClientRect().height),
          fora: [...e.querySelectorAll("p, a, button")].filter((x) => x.scrollWidth > x.clientWidth + 1 && x.clientWidth > 0).length,
        }));
        expect(m, `${idioma} ${width} ${nome}`).toEqual({ alto: 52, fora: 0 });
        if (nome !== "tres") await expect(page.getByTestId("aviso-canto").getByRole("link"), `${idioma} ${nome}`).toHaveCount(1);
      }
    }
  }
});

test("DA-3: a coluna aberta, rolada, tem o cabeçalho com 8 px em cima e fundo da largura dos cartões", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.clock.setFixedTime(new Date(AGORA));
  await cena(page, { quadro: (p) => quadroFalso(p, colunas({ planejada: prontas(25) })) });
  await page.goto(app.url("/"));
  const coluna = page.locator('section[data-testid="coluna-planejada"]');
  await coluna.getByTestId("coluna-mais").click();
  await page.evaluate(() => window.scrollTo(0, 900));
  const m = await coluna.evaluate((s) => {
    const cab = s.querySelector(".quadro-coluna-cab")!.getBoundingClientRect();
    const cartao = s.querySelector('[data-testid="quadro-cartao"]')!.getBoundingClientRect();
    const titulo = s.querySelector("h3")!.getBoundingClientRect();
    return { topo: cab.top, respiro: titulo.top, esq: cartao.left - cab.left, dir: cab.right - cartao.right };
  });
  expect(m.topo, "o fundo vai até a borda da janela").toBeLessThanOrEqual(0.5);
  expect(m.respiro, "respiro acima do nome").toBeGreaterThanOrEqual(8);
  expect(m.esq, "cobre a esquerda dos cartões").toBeGreaterThanOrEqual(0);
  expect(m.dir, "cobre 1 px além da direita dos cartões").toBeGreaterThanOrEqual(1);
});

test("DA-4: o campo do filtro em uso fica na linha do resumo, e o cabeçalho não muda de altura antes, durante e depois", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await cena(page);
  await page.goto(app.url("/"));
  const coluna = page.locator('section[data-testid="coluna-concluida"]');
  const cab = coluna.locator(".quadro-coluna-cab");
  const campo = coluna.getByTestId("coluna-filtro");
  const altura = async () => Math.round((await cab.boundingBox())!.height);
  const antes = await altura();
  await campo.fill("a");
  expect(await altura(), "durante").toBe(antes);
  const [r, c] = [(await coluna.getByTestId("coluna-resumo").boundingBox())!, (await campo.boundingBox())!];
  expect(Math.abs(c.y + c.height / 2 - (r.y + r.height / 2)), "na linha do resumo").toBeLessThanOrEqual(4);
  await campo.fill("");
  await campo.blur();
  expect(await altura(), "depois").toBe(antes);
});
