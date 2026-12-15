import type { Page } from "@playwright/test";
import { expect, openFinops, test } from "./app";

// Gráficos da FinOps (regra do dono): hover mostra séries e total; clique no dia filtra esse dia;
// legenda liga e desliga séries; eixo Y começa em 0; custo antes de tokens. Dados sintéticos (fixtures).
// Desenho (dono, 2026-12-14): barras com o tamanho real; o alvo de hover e de clique é a faixa inteira do dia.
const TOKENS = "Tokens por intervalo";
const CUSTO = "Equivalente em API (estimativa) por intervalo";

// seção = um gráfico com a sua legenda e a sua tabela "Quando" (seletor por seção, não por posição)
const section = (page: Page, title: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
const tip = (page: Page) => page.locator(".recharts-tooltip-wrapper:visible");

// faixa do dia i: a coluna inteira da área do gráfico (perto do topo), não o segmento. n = dias da tabela do período.
async function faixa(page: Page, title: string, i: number) {
  const sec = section(page, title);
  const rows = sec.locator("tbody th[scope='row']");
  await expect(rows.nth(i)).toBeVisible(); // espera a carga do período: sem a linha i a divisão dá infinito
  const n = await rows.count();
  await sec.locator(".recharts-wrapper").scrollIntoViewIfNeeded(); // o ponteiro só age dentro da tela
  const area = await sec.locator(".recharts-cartesian-grid").boundingBox();
  if (!area) throw new Error(`${title}: gráfico sem área`);
  return { x: area.x + ((i + 0.5) * area.width) / n, y: area.y + 3 };
}

test("GI-1 passar o mouse na faixa do dia mostra as séries ligadas, o total e os valores da tabela da linha", async ({ page, start }) => {
  const app = await start({});
  await openFinops(page, app);
  await page.getByTestId("period-semana").click();
  const p = await faixa(page, TOKENS, 0);
  // logo após trocar o período o gráfico ainda refaz o desenho: repete o movimento até o tooltip aparecer
  await expect.poll(async () => { await page.mouse.move(p.x, p.y); return tip(page).count(); }).toBe(1);
  for (const name of ["Entrada", "Saída", "Escrita de cache", "Leitura de cache", "Total"]) await expect(tip(page), name).toContainText(name);
  // o valor de entrada no tooltip é o da linha 1 da tabela de tokens (mesma fonte, mesmo número)
  const cell = (await section(page, TOKENS).locator("tbody tr").filter({ has: page.locator("td") }).first().locator("td").first().innerText()).replace(/\s*parcial.*$/s, "").trim();
  expect(cell).not.toBe("");
  await expect(tip(page)).toContainText(`Entrada: ${cell}`);
});

test("GI-2 clicar na faixa do dia filtra esse dia: De e Até iguais, o rótulo do período mostra o dia e nenhuma pílula fica ativa", async ({ page, start }) => {
  const app = await start({});
  await openFinops(page, app);
  await page.getByTestId("period-semana").click();
  const bucket = await section(page, CUSTO).locator("tbody th[scope='row']").nth(1).innerText(); // rótulo do dia 2 (dd/mm)
  const p = await faixa(page, CUSTO, 1);
  await page.mouse.click(p.x, p.y);
  const from = await page.getByTestId("period-from").inputValue();
  const to = await page.getByTestId("period-to").inputValue();
  expect(from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(to).toBe(from);
  await expect(page.getByTestId("period-label")).toContainText(bucket.trim().slice(0, 5));
  for (const key of ["dia", "semana", "mes", "6meses"]) await expect(page.getByTestId(`period-${key}`)).toHaveAttribute("aria-pressed", "false");
});

test("GI-3 legenda liga e desliga uma série: some do gráfico e do tooltip; ligar de volta a devolve; Y continua a partir de 0", async ({ page, start }) => {
  const app = await start({});
  await openFinops(page, app);
  await page.getByTestId("period-semana").click();
  const legenda = section(page, TOKENS).locator("ul.legend");
  const entrada = legenda.getByRole("button", { name: "Entrada" });
  await expect(entrada).toHaveAttribute("aria-pressed", "true");
  await entrada.click();
  await expect(entrada).toHaveAttribute("aria-pressed", "false");
  const p = await faixa(page, TOKENS, 0);
  await page.mouse.move(p.x, p.y);
  await expect(tip(page)).toHaveCount(1);
  await expect(tip(page)).not.toContainText("Entrada");
  await expect(section(page, TOKENS).locator('.recharts-bar-rectangle [fill="var(--chart-1)"]')).toHaveCount(0); // some das barras, não só do tooltip
  const ticks = await section(page, TOKENS).locator(".recharts-yAxis-tick-labels text").allTextContents(); // SVG não tem innerText
  expect(ticks).toContain("0");
  await entrada.click();
  await expect(entrada).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(p.x, p.y);
  await expect(tip(page)).toContainText("Entrada");
});

test("GI-4 com todas as séries desligadas diz que nenhuma está ligada, e religar uma volta o gráfico", async ({ page, start }) => {
  const app = await start({});
  await openFinops(page, app);
  await page.getByTestId("period-semana").click();
  const legenda = section(page, TOKENS).locator("ul.legend");
  for (const name of ["Entrada", "Saída", "Escrita de cache", "Leitura de cache"]) await legenda.getByRole("button", { name }).click();
  await expect(section(page, TOKENS).getByText("Nenhuma série ligada")).toBeVisible();
  await expect(section(page, TOKENS).locator(".recharts-bar-rectangle")).toHaveCount(0);
  await legenda.getByRole("button", { name: "Saída" }).click();
  await expect(section(page, TOKENS).getByText("Nenhuma série ligada")).toHaveCount(0);
  await expect(section(page, TOKENS).locator(".recharts-bar-rectangle").first()).toBeVisible();
});

test("GI-5 o gráfico de custo vem antes do de tokens", async ({ page, start }) => {
  const app = await start({});
  await openFinops(page, app);
  const titles = await page.locator("h2").allInnerTexts();
  const cost = titles.indexOf("Equivalente em API (estimativa) por intervalo");
  const tokens = titles.indexOf("Tokens por intervalo");
  expect(cost).toBeGreaterThanOrEqual(0);
  expect(tokens).toBeGreaterThanOrEqual(0);
  expect(cost).toBeLessThan(tokens);
});

// Dia sem execução (calls 0), dia com custo/tokens não registrados (missing > 0) e dia zerado: três textos que não se confundem.
// Fixture sintética: a resposta de /api/finops com os baldes trocados.
const balde = (key: string, calls: number, missing: number, v: number | null, nanoUsd: number | null) => ({
  key,
  metric: { calls, missing, nanoUsd, startedAt: null, endedAt: null, durationMs: 1000, agents: 0,
    tokens: { input: v, output: v, cacheWriteShort: v, cacheWriteLong: v, cacheRead: v, reasoning: v, total: v } },
});
const semExecucao = (key: string) => balde(key, 0, 0, null, null);
const SERIES = ["Entrada", "Saída", "Escrita de cache", "Leitura de cache"];

test("GI-6 dia sem execução, dia sem dado e dia zerado continuam na faixa, no tooltip e no clique, cada um com o seu texto", async ({ page, start }) => {
  const app = await start({});
  let parado = false; // período inteiro sem execução
  await page.route(/\/api\/finops\?/, async (route) => {
    const body = await (await route.fetch()).json();
    body.buckets = parado
      ? ["2026-12-08", "2026-12-09", "2026-12-10"].map(semExecucao)
      : [balde("2026-12-08", 4, 1, 100, 1_000_000_000), semExecucao("2026-12-09"), balde("2026-12-10", 3, 3, null, null), balde("2026-12-11", 2, 0, 0, 0)];
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  await page.getByTestId("period-semana").click();

  // passa o ponteiro na faixa do dia i e confere todas as linhas do tooltip
  const hover = async (title: string, i: number, lines: string[]) => {
    await expect
      .poll(async () => {
        const p = await faixa(page, title, i);
        await page.mouse.move(0, 0);
        await page.mouse.move(p.x, p.y);
        if ((await tip(page).count()) !== 1) return null;
        return (await tip(page).innerText()).split("\n").map((l) => l.trim()).filter(Boolean);
      }, { message: `${title}: tooltip ${lines.join(" | ")}` })
      .toEqual(lines);
  };
  const clica = async (title: string, i: number, date: string) => {
    const p = await faixa(page, title, i);
    await page.mouse.click(p.x, p.y);
    await expect(page.getByTestId("period-from")).toHaveValue(date);
    await expect(page.getByTestId("period-to")).toHaveValue(date);
  };

  const PARADO = "09/12 · nenhuma execução · US$ 0,00";
  // dia zerado, com chamadas
  await hover(TOKENS, 3, ["11/12", ...SERIES.map((s) => `${s}: 0`), "Total: 0"]);
  await hover(CUSTO, 3, ["11/12", "Equivalente em API: ≈ US$ 0,00"]);
  await clica(CUSTO, 3, "2026-12-11");
  // dia sem execução
  await hover(TOKENS, 1, [PARADO]);
  await hover(CUSTO, 1, [PARADO]);
  await clica(TOKENS, 1, "2026-12-09");
  // dia com chamadas sem custo calculado, e dia com parte delas
  await hover(TOKENS, 2, ["10/12", ...SERIES.map((s) => `${s}: sem dado`), "Total: sem dado"]);
  await hover(CUSTO, 2, ["10/12", "Equivalente em API: sem dado", "3 chamadas sem custo calculado"]);
  await hover(CUSTO, 0, ["08/12", "Equivalente em API: ≈ US$ 1,00 parcial (1 sem dado)", "1 chamada sem custo calculado"]);
  await clica(CUSTO, 2, "2026-12-10");

  // uma única série ligada
  const legenda = section(page, TOKENS).locator("ul.legend").first();
  for (const name of SERIES.slice(1)) await legenda.getByRole("button", { name }).click();
  await hover(TOKENS, 1, [PARADO]);
  await hover(TOKENS, 2, ["10/12", "Entrada: sem dado", "Total do dia (todas as séries): sem dado"]);

  // período inteiro sem execução: a faixa continua lá
  parado = true;
  await page.reload();
  await page.getByTestId("period-semana").click();
  await hover(CUSTO, 0, ["08/12 · nenhuma execução · US$ 0,00"]);
  for (const name of SERIES.slice(1)) await section(page, TOKENS).locator("ul.legend").first().getByRole("button", { name }).click();
  await hover(TOKENS, 0, ["08/12 · nenhuma execução · US$ 0,00"]);
  await clica(CUSTO, 0, "2026-12-08");
});

test("GI-2 na divisa entre dois dias e nas bordas do gráfico, o clique filtra o mesmo dia que o tooltip mostra", async ({ page, start }) => {
  const app = await start({});
  const dias = ["06", "07", "08", "09", "10", "11", "12"];
  await page.route(/\/api\/finops\?/, async (route) => {
    const body = await (await route.fetch()).json();
    body.buckets = dias.map((d) => balde(`2026-12-${d}`, 1, 0, 100, 1_000_000_000)); // mesmos baldes em qualquer período
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  await page.getByTestId("period-semana").click();
  const sec = section(page, CUSTO);
  const de = page.getByTestId("period-from");
  const area = async () => {
    await sec.locator(".recharts-wrapper").scrollIntoViewIfNeeded();
    return (await sec.locator(".recharts-cartesian-grid").boundingBox())!;
  };
  type Area = Awaited<ReturnType<typeof area>>;
  const pontos: [string, (a: Area) => { x: number; y: number }][] = [];
  for (const d of [-1.5, -1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1, 1.5])
    pontos.push([`divisa ${d}px`, (a) => ({ x: a.x + (2 * a.width) / dias.length + d, y: a.y + 3 })]);
  for (const d of [-0.5, 0, 0.5]) {
    pontos.push([`borda esquerda ${d}px`, (a) => ({ x: a.x + d, y: a.y + 3 })]);
    pontos.push([`borda direita ${d}px`, (a) => ({ x: a.x + a.width + d, y: a.y + 3 })]);
    pontos.push([`borda de cima ${d}px`, (a) => ({ x: a.x + a.width / 2, y: a.y + d })]);
    pontos.push([`borda de baixo ${d}px`, (a) => ({ x: a.x + a.width / 2, y: a.y + a.height + d })]);
  }
  const errados: string[] = [];
  for (const [nome, ponto] of pontos) {
    const longe = await faixa(page, CUSTO, 5); // filtra outro dia antes: um clique ignorado não passa por acerto
    await page.mouse.click(longe.x, longe.y);
    await expect(de).toHaveValue("2026-12-11");
    await page.waitForTimeout(150);
    const p = ponto(await area());
    await page.mouse.move(0, 0);
    await page.mouse.move(p.x, p.y);
    await page.waitForTimeout(150); // o tooltip segue o ponteiro no quadro seguinte
    const mostrado = (await tip(page).count()) === 1 ? (await tip(page).locator("strong").innerText()).slice(0, 2) : null;
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout(150);
    const filtrado = (await de.inputValue()).slice(8);
    if (filtrado !== (mostrado ?? "11")) errados.push(`${nome}: tooltip ${mostrado ?? "fechado"}, filtrou ${filtrado}`);
  }
  expect(errados, "o clique filtra o dia do tooltip (sem tooltip, não filtra): as duas coisas saem da mesma fonte").toEqual([]);
});

test.describe("toque", () => {
  test.use({ hasTouch: true });
  test("GI-2 no toque (sem hover antes) o toque na faixa filtra o dia tocado, não o do toque anterior", async ({ page, start }) => {
    const app = await start({});
    const dias = ["06", "07", "08", "09", "10", "11", "12"];
    await page.route(/\/api\/finops\?/, async (route) => {
      const body = await (await route.fetch()).json();
      body.buckets = dias.map((d) => balde(`2026-12-${d}`, 1, 0, 100, 1_000_000_000));
      await route.fulfill({ json: body }).catch(() => {});
    });
    await openFinops(page, app);
    await page.getByTestId("period-semana").click();
    for (const i of [1, 4, 2]) {
      const p = await faixa(page, CUSTO, i);
      await page.touchscreen.tap(p.x, p.y);
      await expect(page.getByTestId("period-from")).toHaveValue(`2026-12-${dias[i]}`);
      await page.waitForTimeout(150);
    }
  });
});

test("GI-6 em período que cruza o ano, o dia sem execução leva o ano", async ({ page, start }) => {
  const app = await start({});
  await page.route(/\/api\/finops\?/, async (route) => {
    const body = await (await route.fetch()).json();
    body.range = { ...body.range, from: "2025-12-31", to: "2026-01-01" };
    body.buckets = ["2025-12-31", "2026-01-01"].map(semExecucao);
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  await page.getByTestId("period-semana").click();
  await expect(section(page, CUSTO).locator("tbody th[scope='row']").first()).toHaveText("31/12/2025"); // o período é mesmo de dois anos
  for (const title of [CUSTO, TOKENS]) {
    await expect
      .poll(async () => {
        const p = await faixa(page, title, 0);
        await page.mouse.move(0, 0);
        await page.mouse.move(p.x, p.y);
        return (await tip(page).count()) === 1 ? (await tip(page).innerText()).trim() : null;
      })
      .toBe("31/12/2025 · nenhuma execução · US$ 0,00");
  }
});

test("GI-6 balde de hora sem execução diz o dia e a hora (não o dia inteiro)", async ({ page, start }) => {
  const app = await start({});
  await page.route(/\/api\/finops\?/, async (route) => {
    const body = await (await route.fetch()).json();
    body.buckets = ["2026-12-09T09", "2026-12-09T10"].map(semExecucao);
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  await page.getByTestId("period-dia").click();
  for (const title of [CUSTO, TOKENS]) {
    await expect
      .poll(async () => {
        const p = await faixa(page, title, 0);
        await page.mouse.move(0, 0);
        await page.mouse.move(p.x, p.y);
        return (await tip(page).count()) === 1 ? (await tip(page).innerText()).trim() : null;
      })
      .toBe("09/12 09h · nenhuma execução · US$ 0,00");
  }
});

// Tabela fechada de estados do tooltip (spec grafico-faixa-r2): um teste por linha, as três colunas. Fixture sintética.
type N = number | null;
const dia = (key: string, t: { input: N; output: N; write: N; read: N }, nanoUsd: N, missing = 0, calls = 4) => ({
  key,
  metric: { calls, missing, nanoUsd, startedAt: null, endedAt: null, durationMs: 1000, agents: 0,
    tokens: { input: t.input, output: t.output, cacheWriteShort: t.write, cacheWriteLong: t.write, cacheRead: t.read, reasoning: null, total: null } },
});
const toks = (input: N, output: N, write: N, read: N) => ({ input, output, write, read });
const PERIODO_PARADO = "nenhuma execução · US$ 0,00";

/** Abre a FinOps no período pedido com os baldes dados e devolve o conferidor de tooltip. */
async function tabela(page: Page, app: Parameters<typeof openFinops>[1], buckets: unknown[], period = "semana", range?: { from: string; to: string }) {
  await page.route(/\/api\/finops\?/, async (route) => {
    const body = await (await route.fetch()).json();
    body.buckets = buckets;
    if (range) body.range = { ...body.range, ...range };
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  await page.getByTestId(`period-${period}`).click();
  return async (title: string, i: number, lines: string[]) => {
    await expect
      .poll(async () => {
        const p = await faixa(page, title, i);
        await page.mouse.move(0, 0);
        await page.mouse.move(p.x, p.y);
        if ((await tip(page).count()) !== 1) return null;
        return (await tip(page).innerText()).split("\n").map((l) => l.trim()).filter(Boolean);
      }, { message: `${title}: tooltip ${lines.join(" | ")}` })
      .toEqual(lines);
  };
}
const desligar = async (page: Page, ...names: string[]) => {
  for (const name of names) await section(page, TOKENS).locator("ul.legend").first().getByRole("button", { name }).click();
};
const CACHE = "Escrita de cache: sem dado";

test("TB-1 nenhuma execução no dia: linha única nos dois gráficos, sem séries nem total", async ({ page, start }) => {
  const app = await start({});
  const hover = await tabela(page, app, [semExecucao("2026-12-09")]);
  await hover(TOKENS, 0, [`09/12 · ${PERIODO_PARADO}`]);
  await hover(CUSTO, 0, [`09/12 · ${PERIODO_PARADO}`]);
});

test("TB-2 séries em zero: 0, total e custo somam normal", async ({ page, start }) => {
  const app = await start({});
  const hover = await tabela(page, app, [dia("2026-12-09", toks(0, 0, 0, 0), 0)]);
  await hover(TOKENS, 0, ["09/12", "Entrada: 0", "Saída: 0", "Escrita de cache: 0", "Leitura de cache: 0", "Total: 0"]);
  await hover(CUSTO, 0, ["09/12", "Equivalente em API: ≈ US$ 0,00"]);
});

test("TB-3 série nula: sem dado, total parcial com a contagem, custo parcial pelas chamadas", async ({ page, start }) => {
  const app = await start({});
  const hover = await tabela(page, app, [
    dia("2026-12-09", toks(100, null, 0, 0), 1_000_000_000, 1), // o caso do juiz: Entrada 100, Saída nula, cache 0
    dia("2026-12-10", toks(0, 0, null, 0), 1_000_000_000), // zero + nulo, nenhuma chamada sem preço
    dia("2026-12-11", toks(10, null, null, null), 2_000_000_000, 2),
  ]);
  await hover(TOKENS, 0, ["09/12", "Entrada: 100", "Saída: sem dado", "Escrita de cache: 0", "Leitura de cache: 0", "Total: 100 parcial (1 sem dado)"]);
  await hover(CUSTO, 0, ["09/12", "Equivalente em API: ≈ US$ 1,00 parcial (1 sem dado)", "1 chamada sem custo calculado"]);
  await hover(TOKENS, 1, ["10/12", "Entrada: 0", "Saída: 0", CACHE, "Leitura de cache: 0", "Total: 0 parcial (1 sem dado)"]);
  await hover(CUSTO, 1, ["10/12", "Equivalente em API: ≈ US$ 1,00"]);
  await hover(TOKENS, 2, ["11/12", "Entrada: 10", "Saída: sem dado", CACHE, "Leitura de cache: sem dado", "Total: 10 parcial (3 sem dado)"]);
  await hover(CUSTO, 2, ["11/12", "Equivalente em API: ≈ US$ 2,00 parcial (2 sem dado)", "2 chamadas sem custo calculado"]);
});

test("TB-4 todas as séries nulas: sem dado em cada uma, no total e no custo", async ({ page, start }) => {
  const app = await start({});
  const hover = await tabela(page, app, [dia("2026-12-09", toks(null, null, null, null), null, 3, 3)]);
  await hover(TOKENS, 0, ["09/12", "Entrada: sem dado", "Saída: sem dado", CACHE, "Leitura de cache: sem dado", "Total: sem dado"]);
  await hover(CUSTO, 0, ["09/12", "Equivalente em API: sem dado", "3 chamadas sem custo calculado"]);
});

test("TB-5 série oculta some do tooltip e o total do dia continua somando todas", async ({ page, start }) => {
  const app = await start({});
  const hover = await tabela(page, app, [
    dia("2026-12-09", toks(100, 200, 5, 1), 1_000_000_000),
    dia("2026-12-10", toks(100, null, 0, 0), 1_000_000_000),
    dia("2026-12-11", toks(null, null, null, null), null, 3, 3),
  ]);
  await desligar(page, "Saída");
  // escrita de cache = 5 min + 1 h (a fixture põe o mesmo valor nas duas)
  await hover(TOKENS, 0, ["09/12", "Entrada: 100", "Escrita de cache: 10", "Leitura de cache: 1", "Total do dia (todas as séries): 311"]);
  await hover(CUSTO, 0, ["09/12", "Equivalente em API: ≈ US$ 1,00"]);
  // a oculta é a nula: o total continua parcial
  await hover(TOKENS, 1, ["10/12", "Entrada: 100", "Escrita de cache: 0", "Leitura de cache: 0", "Total do dia (todas as séries): 100 parcial (1 sem dado)"]);
  // uma só série ligada
  await desligar(page, "Escrita de cache", "Leitura de cache");
  await hover(TOKENS, 0, ["09/12", "Entrada: 100", "Total do dia (todas as séries): 311"]);
  await hover(TOKENS, 2, ["11/12", "Entrada: sem dado", "Total do dia (todas as séries): sem dado"]);
  // religar tudo devolve o rótulo curto
  await desligar(page, "Saída", "Escrita de cache", "Leitura de cache");
  await hover(TOKENS, 0, ["09/12", "Entrada: 100", "Saída: 200", "Escrita de cache: 10", "Leitura de cache: 1", "Total: 311"]);
});

test("TB-6 balde por hora: o rótulo do tooltip é DD/MM HHh, com e sem execução", async ({ page, start }) => {
  const app = await start({});
  const hover = await tabela(page, app, [dia("2026-12-09T09", toks(1, 2, 0, 3), 1_000_000_000), semExecucao("2026-12-09T10")], "dia");
  await hover(TOKENS, 0, ["09/12 09h", "Entrada: 1", "Saída: 2", "Escrita de cache: 0", "Leitura de cache: 3", "Total: 6"]);
  await hover(CUSTO, 0, ["09/12 09h", "Equivalente em API: ≈ US$ 1,00"]);
  await hover(TOKENS, 1, [`09/12 10h · ${PERIODO_PARADO}`]);
  await hover(CUSTO, 1, [`09/12 10h · ${PERIODO_PARADO}`]);
});

test("TB-7 período que cruza o ano: o rótulo leva o ano, com e sem execução", async ({ page, start }) => {
  const app = await start({});
  const hover = await tabela(page, app, [dia("2025-12-31", toks(1, 2, 0, 3), 1_000_000_000), semExecucao("2026-01-01")], "semana", { from: "2025-12-31", to: "2026-01-02" });
  await hover(TOKENS, 0, ["31/12/2025", "Entrada: 1", "Saída: 2", "Escrita de cache: 0", "Leitura de cache: 3", "Total: 6"]);
  await hover(CUSTO, 0, ["31/12/2025", "Equivalente em API: ≈ US$ 1,00"]);
  await hover(TOKENS, 1, [`01/01/2026 · ${PERIODO_PARADO}`]);
  await hover(CUSTO, 1, [`01/01/2026 · ${PERIODO_PARADO}`]);
});
