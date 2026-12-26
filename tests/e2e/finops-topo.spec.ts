// F19 finops-topo: no topo, o custo e como ele foi pago; tokens, chamadas, agentes e tempo em "Mais números" e os avisos no fim, os dois recolhidos; o 0 de cada eixo à vista.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { type App, expect, expectUsd, int, test } from "./app";

const topo = (page: Page) => page.getByTestId("finops-kpis").locator(".kpi");
const mais = (page: Page) => page.getByTestId("finops-mais-numeros");
const avisos = (page: Page) => page.getByTestId("finops-avisos");
const SEM_AVISO = { undatedCalls: 0, unpricedCalls: 0, callsWithoutTokens: 0, ignoredLines: 0, costState: { over: { runs: 0, usd: 0, tokens: 0 }, behind: { runs: 0, usd: 0 }, above: { runs: 0, usd: 0 }, rows: [], rowsTotal: 0 } };

type Formas = Record<string, [dolares: number, chamadas: number, semDado?: number]>;
/** US$ 1.000,00 no período; `formas` diz quanto (US$), quantas chamadas e quantas delas sem preço vieram de cada cobrança. */
async function cena(page: Page, formas: Formas, qualidade: object = {}) {
  await page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
    const body = await (await route.fetch()).json();
    const com = (dolares: number, calls: number, missing = 0) => ({ ...body.total, nanoUsd: dolares * 1e9, missing, calls });
    body.total = com(1000, 100);
    body.byBilling = Object.entries(formas).map(([key, f]) => ({ key, metric: com(...f) }));
    body.quality = { ...SEM_AVISO, ...qualidade };
    await route.fulfill({ json: body }).catch(() => {});
  });
}
const abrir = async (page: Page, app: App) => {
  await page.goto(app.url("/finops"));
  await expect(topo(page).first()).toBeVisible();
};

test("TO-1: o topo tem o custo e um cartão por forma de cobrança que teve chamada, com a fatia dela; a tabela de cobrança sai", async ({ page, start }) => {
  const app = await start();
  await cena(page, { unknown: [24, 2], subscription: [976, 98], api: [0, 0] });
  await abrir(page, app);
  await expect(topo(page).locator("h3")).toHaveText(["Equivalente em API", "Pela assinatura", "Cobrança não identificada"]);
  await expect(topo(page).locator(".big")).toHaveText(["≈ US$ 1.000,00", "≈ US$ 976,00", "≈ US$ 24,00"]);
  await expect(topo(page).locator("p.muted")).toHaveText(["(estimativa)", "97,6% do equivalente", "2,4% · o painel não sabe como foi cobrado"]);
  await expect(page.getByTestId("finops-tabela-billing")).toHaveCount(0);
  await expect(page.getByText("Desconhecido")).toHaveCount(0);
});

test("TO-2: com uma forma só, o número não se repete: vira nota do primeiro cartão", async ({ page, start }) => {
  const app = await start();
  const formas: Formas = { subscription: [1000, 100] };
  await cena(page, formas);
  await abrir(page, app);
  await expect(topo(page)).toHaveCount(1);
  await expect(topo(page).locator("p.muted")).toHaveText("(estimativa) · tudo pela assinatura");
  delete formas.subscription;
  formas.api = [1000, 100];
  await abrir(page, app);
  await expect(topo(page).locator("p.muted")).toHaveText("(estimativa) · tudo pago por uso");
});

test("TO-3: com o servidor de verdade, cada cartão tem o custo da forma dele e abre a própria fonte", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app);
  const api = await app.json("/api/finops?period=mes");
  const com = (chave: string) => api.byBilling.find((r: { key: string }) => r.key === chave)?.metric;
  const formas = ([["subscription", "kpi-assinatura"], ["api", "kpi-api"], ["unknown", "kpi-sem-cobranca"]] as const).filter(([chave]) => com(chave)?.calls);
  expect(formas.length, "a fixture tem mais de uma forma").toBeGreaterThan(1);
  await expect(topo(page)).toHaveCount(formas.length + 1);
  for (const [chave, id] of formas) if (com(chave).nanoUsd !== null && com(chave).missing === 0) await expectUsd(page.getByTestId(id), com(chave).nanoUsd);
  const [chave, id] = formas[0]!;
  const pedido = page.waitForRequest(/\/api\/provenance\?/);
  await page.getByTestId(id).locator("[data-metric]").click();
  expect(new URL((await pedido).url()).searchParams.get("billing")).toBe(chave);
  await expect(page.getByTestId("provenance")).toBeVisible();
});

test("TO-4: Mais números e Qualidade do dado nascem recolhidos, e o que foi aberto segue aberto ao trocar o período", async ({ page, start }) => {
  const app = await start();
  await cena(page, { subscription: [1000, 100] }, { ignoredLines: 3 });
  await abrir(page, app);
  await expect(mais(page).getByRole("heading", { name: "Mais números" })).toBeVisible();
  await expect(page.getByTestId("kpi-tokens")).toBeHidden();
  await expect(avisos(page).locator("ul")).toBeHidden();
  await mais(page).locator("> summary").click();
  await expect(mais(page).locator(".kpi h3")).toHaveText(["Tokens", "Chamadas", "Agentes", "Tempo somado"]);
  await expect(page.getByTestId("kpi-chamadas").locator(".big")).toHaveText(int(100));
  await expect(page.getByTestId("finops-tokens-detalhe")).toBeVisible();
  // aberto, os números são células do próprio cartão: cartão não fica dentro de cartão
  expect(await page.locator(".card .card").count()).toBe(0);
  const antes = await page.getByTestId("period-label").innerText();
  await page.getByTestId("periodo-6meses").click();
  await expect(page.getByTestId("period-label")).not.toHaveText(antes);
  await expect(page.getByTestId("kpi-tokens")).toBeVisible();
  await expect(avisos(page).locator("ul")).toBeHidden();
});

test("TO-5: Qualidade do dado fecha a página e diz quantos avisos há; sem aviso, não existe", async ({ page, start }) => {
  const app = await start();
  const qualidade: Record<string, number> = { ignoredLines: 3 };
  await cena(page, { subscription: [1000, 100] }, qualidade);
  await abrir(page, app);
  await expect(avisos(page).getByRole("heading")).toHaveText("Qualidade do dado: 1 aviso");
  qualidade.callsWithoutTokens = 2;
  qualidade.unpricedCalls = 5;
  await abrir(page, app);
  await expect(avisos(page).getByRole("heading")).toHaveText("Qualidade do dado: 3 avisos");
  await avisos(page).locator("> summary").click();
  await expect(avisos(page).getByRole("listitem")).toHaveCount(3);
  // fecha a página: nada vem depois dele, nem fora da caixa que guarda os dados
  expect(await avisos(page).evaluate((el) => {
    for (let e: Element = el; e.tagName !== "MAIN"; e = e.parentElement!) if (e.nextElementSibling) return e.nextElementSibling.outerHTML.slice(0, 80);
    return "nada depois";
  })).toBe("nada depois");
  Object.assign(qualidade, { ignoredLines: 0, callsWithoutTokens: 0, unpricedCalls: 0 });
  await abrir(page, app);
  await expect(mais(page)).toBeVisible();
  await expect(avisos(page)).toHaveCount(0);
});

test("TO-6: nos três gráficos o 0 do eixo aparece inteiro, as letras têm 12 px ou mais, e um valor enorme cabe numa linha só", async ({ page, start }) => {
  const app = await start();
  /** Rótulos do eixo y, de baixo para cima: o texto, o tamanho da letra e quanto dela fica fora do desenho. */
  const eixo = async (id: string) => {
    const rotulos = page.getByTestId(`finops-grafico-${id}`).locator(".recharts-yAxis-tick-labels text, .recharts-yAxis .recharts-cartesian-axis-tick-value");
    await expect(rotulos.first(), id).toBeVisible();
    const m = await rotulos.evaluateAll((ts) => ts.map((t) => {
      const r = t.getBoundingClientRect(), s = t.closest("svg")!.getBoundingClientRect();
      return { texto: t.textContent!.replace(/\s+/g, " "), px: parseFloat(getComputedStyle(t).fontSize), corte: Math.max(r.bottom - s.bottom, s.top - r.top, s.left - r.left) };
    }));
    for (const r of m) {
      expect(r.corte, `${id} ${r.texto} cortado`).toBeLessThanOrEqual(0.5);
      expect(r.px, `${id} ${r.texto}`).toBeGreaterThanOrEqual(12);
    }
    return m.map((r) => r.texto);
  };
  await abrir(page, app);
  for (const [id, zero] of [["usd", "US$ 0"], ["chamadas", "0"], ["tokens", "0"]] as const) expect((await eixo(id))[0], `${id}: o eixo começa em 0`).toBe(zero);
  // com espaço comum, o gráfico parte o rótulo largo em duas linhas: "US$ 400" em cima de "mi"
  await page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
    const body = await (await route.fetch()).json();
    for (const b of body.buckets) b.metric.nanoUsd = 345_678_901e9;
    await route.fulfill({ json: body }).catch(() => {});
  });
  await abrir(page, app);
  expect(await eixo("usd")).toEqual(["US$ 0", "US$ 200 mi", "US$ 400 mi"]);
});

test("TO-7: na janela do dono, na menor e no celular: uma fileira no topo, blocos com alvo de toque, sem rolagem de lado e sem falha de acessibilidade", async ({ browser, start }) => {
  const app = await start();
  for (const [w, h, colorScheme] of [[1248, 790, "dark"], [984, 662, "light"], [390, 800, "dark"]] as const) {
    const page = await (await browser.newContext({ colorScheme, viewport: { width: w, height: h } })).newPage();
    // o valor parcial é o texto mais longo de um cartão: o número fica inteiro numa linha e o resto desce
    await cena(page, { subscription: [976, 98], unknown: [24, 2, 1] }, { ignoredLines: 3 });
    await abrir(page, app);
    await expect(page.getByTestId("kpi-sem-cobranca").locator(".big")).toHaveText("≈ US$ 24,00 parcial (1 sem dado)");
    const tops = await topo(page).evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(tops).size, `${w}: fileiras no topo`).toBe(w === 390 ? 3 : 1);
    // o título começa na borda de dentro do card (16 px e a linha), sem margem própria por cima
    for (const id of ["finops-tabela-model", "finops-tabela-project", "finops-operacoes"])
      expect(await page.getByTestId(id).evaluate((s) => s.querySelector("h2")!.getBoundingClientRect().top - s.getBoundingClientRect().top), `${w}: respiro acima do título de ${id}`).toBeLessThanOrEqual(18);
    for (const bloco of [mais(page), avisos(page)]) {
      expect((await bloco.locator("> summary").boundingBox())!.height, `${w}: alvo`).toBeGreaterThanOrEqual(44);
      await bloco.locator("> summary").click();
    }
    await expect(page.getByTestId("kpi-parede")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w}: rolagem de lado`).toBe(true);
    const { violations } = await new AxeBuilder({ page }).include('[data-testid="finops-kpis"]').include('[data-testid="finops-mais-numeros"]').include('[data-testid="finops-avisos"]').analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]!.html.slice(0, 80)}`), `${w}`).toEqual([]);
    await page.context().close();
  }
});
