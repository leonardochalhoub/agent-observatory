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
  const robot = seloPlanejada.getByRole("button");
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
  await expect(coluna(page, "andamento").getByTestId("coluna-ordem").getByRole("button")).toHaveAccessibleName("Ordem dos bots");
});
