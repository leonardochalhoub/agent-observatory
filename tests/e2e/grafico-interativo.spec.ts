import type { Page } from "@playwright/test";
import { abrirTabelaDeDias, expect, openFinops, test } from "./app";

// Gráficos da FinOps (regra do dono): o ponteiro mostra os números do dia; clique no dia filtra esse dia;
// legenda liga e desliga séries; eixo Y começa em 0; custo antes de tokens. Dados sintéticos (fixtures).
// F19: três painéis alinhados (custo, chamadas, tokens) com um balão só, igual nos três; a tabela dos dias é uma, fechada.
const PAINEIS = ["usd", "chamadas", "tokens"] as const;
type Painel = (typeof PAINEIS)[number];
const painel = (page: Page, p: Painel) => page.getByTestId(`finops-grafico-${p}`);
const linhasDaTabela = (page: Page) => page.getByTestId("finops-dias-tabela").locator("tbody th[scope='row']");
const tip = (page: Page) => page.locator(".recharts-tooltip-wrapper:visible");

/** Texto do balão: a data e uma linha por número ("rótulo valor"); sem execução, a linha única. */
const lerBalao = (page: Page) =>
  tip(page).evaluate((t) => {
    const txt = (e: Element) => (e.textContent ?? "").replace(/\s+/g, " ").trim();
    const li = [...t.querySelectorAll("li")];
    if (!li.length) return [txt(t)];
    return [txt(t.querySelector("strong")!), ...li.map((e) => (e.children.length ? [...e.children].map(txt).filter(Boolean).join(" ") : txt(e)))];
  });

// faixa do dia i: a coluna inteira da área do painel (perto do topo), não a barra. n = dias da tabela do período.
async function faixa(page: Page, p: Painel, i: number) {
  const rows = linhasDaTabela(page);
  await expect(rows.nth(i)).toBeAttached(); // espera a carga do período: sem a linha i a divisão dá infinito
  const n = await rows.count();
  await painel(page, p).locator(".recharts-wrapper").scrollIntoViewIfNeeded(); // o ponteiro só age dentro da tela
  const area = await painel(page, p).locator(".recharts-cartesian-grid").boundingBox();
  if (!area) throw new Error(`${p}: painel sem área`);
  return { x: area.x + ((i + 0.5) * area.width) / n, y: area.y + 3 };
}

/** Passa o ponteiro na faixa do dia i e confere todas as linhas do balão. */
async function hover(page: Page, p: Painel, i: number, lines: string[]) {
  await expect
    .poll(async () => {
      const at = await faixa(page, p, i);
      await page.mouse.move(0, 0);
      await page.mouse.move(at.x, at.y);
      return (await tip(page).count()) === 1 ? lerBalao(page) : null;
    }, { message: `${p}: balão ${lines.join(" | ")}` })
    .toEqual(lines);
}
/** O mesmo balão nos três painéis. */
const hoverNosTres = async (page: Page, i: number, lines: string[]) => {
  for (const p of PAINEIS) await hover(page, p, i, lines);
};

type N = number | null;
const dia = (key: string, t: { input: N; output: N; write: N; read: N }, nanoUsd: N, missing = 0, calls = 4) => ({
  key,
  metric: { calls, missing, nanoUsd, startedAt: null, endedAt: null, durationMs: 1000, agents: 0,
    tokens: { input: t.input, output: t.output, cacheWriteShort: t.write, cacheWriteLong: t.write, cacheRead: t.read, reasoning: null, total: null } },
});
const toks = (input: N, output: N, write: N, read: N) => ({ input, output, write, read });
const semExecucao = (key: string) => dia(key, toks(null, null, null, null), null, 0, 0);
const PARADO = "nenhuma execução · US$ 0,00";
/** As linhas do balão de um dia com execução. */
const linhas = (data: string, usd: string, calls: string, t: [string, string, string, string], total: string, aviso?: string) => [
  data, `Equivalente em API ${usd}`, `Chamadas ${calls}`, `Entrada ${t[0]}`, `Saída ${t[1]}`, `Escrita de cache ${t[2]}`, `Leitura de cache ${t[3]}`, `Total de tokens ${total}`, ...(aviso ? [aviso] : []),
];

async function comBaldes(page: Page, app: Parameters<typeof openFinops>[1], buckets: unknown[] | (() => unknown[]), period = "semana", range?: { from: string; to: string }) {
  await page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
    const body = await (await route.fetch()).json();
    body.buckets = typeof buckets === "function" ? buckets() : buckets;
    if (range) body.range = { ...body.range, ...range };
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  await page.getByTestId(`periodo-${period}`).click();
  await expect(page.getByTestId(`periodo-${period}`)).toHaveAttribute("aria-pressed", "true");
  await page.waitForLoadState("networkidle"); // o gráfico redesenha quando os baldes chegam: espera a resposta antes de medir
}
/** O intervalo que o clique na faixa grava no endereço (aaaa-mm-dd); os campos De e Até só existem no painel Personalizado. */
const intervalo = (page: Page) => {
  const q = new URL(page.url()).searchParams;
  return { de: q.get("de"), ate: q.get("ate") };
};
async function selecionaDia(page: Page, date: string, acao: () => Promise<void>) {
  const atual = intervalo(page);
  const resposta = atual.de === date && atual.ate === date ? null : page.waitForResponse((r) => {
    const { pathname, searchParams } = new URL(r.url());
    return pathname === "/api/finops" && !searchParams.has("more")
      && searchParams.get("from") === date && searchParams.get("to") === date;
  });
  await acao();
  await expect.poll(() => intervalo(page)).toEqual({ de: date, ate: date });
  await (await resposta)?.finished();
  await expect(page.locator(".finops-dados")).toHaveAttribute("aria-busy", "false");
}

const clica = async (page: Page, p: Painel, i: number, date: string) => {
  const at = await faixa(page, p, i);
  await selecionaDia(page, date, () => page.mouse.click(at.x, at.y));
};
const legenda = (page: Page) => painel(page, "tokens").getByRole("group", { name: "Séries" });

test("GI-1 passar o mouse na faixa do dia mostra todos os números, os mesmos da linha da tabela", async ({ page, start }) => {
  const app = await start({});
  await openFinops(page, app);
  await page.getByTestId("periodo-semana").click();
  const t = await abrirTabelaDeDias(page);
  const linha = t.locator("tbody tr").filter({ has: page.locator("[data-field='input']") }).first();
  const i = await linha.evaluate((tr) => [...tr.parentElement!.children].indexOf(tr));
  const celula = async (f: string) => (await linha.locator(`[data-field='${f}']`).first().innerText()).replace(/\s*parcial.*$/s, "").replace(/\s+/g, " ").trim();
  const esperado = { Entrada: await celula("input"), Chamadas: await celula("calls"), "Equivalente em API": await celula("usd") };
  for (const p of PAINEIS) {
    await expect.poll(async () => { const at = await faixa(page, p, i); await page.mouse.move(0, 0); await page.mouse.move(at.x, at.y); return tip(page).count(); }, { message: p }).toBe(1);
    const lido = await lerBalao(page);
    for (const [rotulo, valor] of Object.entries(esperado)) expect(lido, `${p} ${rotulo}`).toContain(`${rotulo} ${valor}`);
    for (const rotulo of ["Saída", "Escrita de cache", "Leitura de cache", "Total de tokens"]) expect(lido.some((l) => l.startsWith(`${rotulo} `)), `${p} ${rotulo}`).toBe(true);
  }
});

test("GI-2 clicar na faixa do dia, em qualquer painel, filtra esse dia e nenhuma pílula fica ativa", async ({ page, start }) => {
  const app = await start({});
  for (const p of PAINEIS) {
    await openFinops(page, app);
    await page.getByTestId("periodo-semana").click();
    const at = await faixa(page, p, 1);
    const bucket = (await linhasDaTabela(page).nth(1).textContent())!.trim(); // rótulo do dia 2 (dd/mm)
    await page.mouse.click(at.x, at.y);
    await expect.poll(() => intervalo(page).de, p).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const { de: from, ate: to } = intervalo(page);
    expect(to, p).toBe(from);
    await expect(page.getByTestId("period-label"), p).toContainText(bucket.slice(0, 5));
    for (const key of ["dia", "semana", "mes", "6meses"]) await expect(page.getByTestId(`periodo-${key}`), p).toHaveAttribute("aria-pressed", "false");
  }
});

test("GI-3 a legenda liga e desliga as barras de uma série; o balão continua com todos os números; Y continua a partir de 0", async ({ page, start }) => {
  const app = await start({});
  await comBaldes(page, app, [dia("2026-12-08", toks(100, 200, 50, 9000), 1e9), dia("2026-12-09", toks(300, 100, 20, 5000), 2e9)]);
  const barras = painel(page, "tokens").locator('.recharts-bar-rectangle [fill="var(--serie-entrada)"]');
  const entrada = legenda(page).getByRole("button", { name: "Entrada" });
  await expect(entrada).toHaveAttribute("aria-pressed", "true");
  await expect(barras.first()).toBeVisible();
  await entrada.click();
  await expect(entrada).toHaveAttribute("aria-pressed", "false");
  await expect(barras).toHaveCount(0);
  await hover(page, "tokens", 0, linhas("08/12", "≈ US$ 1,00", "4", ["100", "200", "100", "9.000"], "9.400"));
  expect(await painel(page, "tokens").locator(".recharts-yAxis-tick-labels text").allTextContents()).toContain("0"); // SVG não tem innerText
  await entrada.click();
  await expect(barras.first()).toBeVisible();
});

test("GI-4 com todas as séries desligadas diz que nenhuma está ligada; os outros painéis seguem; religar uma volta o gráfico", async ({ page, start }) => {
  const app = await start({});
  await openFinops(page, app);
  await page.getByTestId("periodo-semana").click();
  for (const name of ["Entrada", "Saída", "Escrita de cache"]) await legenda(page).getByRole("button", { name }).click();
  await expect(painel(page, "tokens").getByText("Nenhuma série ligada")).toBeVisible();
  await expect(painel(page, "tokens").locator(".recharts-bar-rectangle")).toHaveCount(0);
  await expect(painel(page, "usd").locator(".recharts-bar-rectangle").first()).toBeAttached();
  await legenda(page).getByRole("button", { name: "Saída" }).click();
  await expect(painel(page, "tokens").getByText("Nenhuma série ligada")).toHaveCount(0);
  await expect(painel(page, "tokens").locator(".recharts-bar-rectangle").first()).toBeVisible();
});

test("GI-5 o painel de custo vem primeiro, depois chamadas e tokens", async ({ page, start }) => {
  const app = await start({});
  await openFinops(page, app);
  const y = await Promise.all(PAINEIS.map(async (p) => (await painel(page, p).boundingBox())!.y));
  expect(y[0]!).toBeLessThan(y[1]!);
  expect(y[1]!).toBeLessThan(y[2]!);
});

test("GI-6 dia sem execução, dia sem dado e dia zerado continuam na faixa, no balão e no clique, cada um com o seu texto", async ({ page, start }) => {
  const app = await start({});
  let parado = false; // período inteiro sem execução
  await comBaldes(page, app, () => parado
    ? ["2026-12-08", "2026-12-09", "2026-12-10"].map(semExecucao)
    : [dia("2026-12-08", toks(100, 100, 100, 100), 1_000_000_000, 1), semExecucao("2026-12-09"), dia("2026-12-10", toks(null, null, null, null), null, 3, 3), dia("2026-12-11", toks(0, 0, 0, 0), 0, 0, 2)]);
  const sd = "sem dado";
  await hoverNosTres(page, 3, linhas("11/12", "≈ US$ 0,00", "2", ["0", "0", "0", "0"], "0"));
  await clica(page, "usd", 3, "2026-12-11");
  await hoverNosTres(page, 1, [`09/12 · ${PARADO}`]);
  await clica(page, "tokens", 1, "2026-12-09");
  await hoverNosTres(page, 2, linhas("10/12", "custo não calculado", "3", [sd, sd, sd, sd], sd, "falta o custo de 3 chamadas"));
  await hover(page, "usd", 0, linhas("08/12", "≈ US$ 1,00", "4", ["100", "100", "200", "100"], "500", "falta o custo de 1 chamada"));
  await clica(page, "chamadas", 2, "2026-12-10");
  parado = true;
  await page.reload();
  await expect(page.locator(".finops-dados")).toHaveAttribute("aria-busy", "false");
  const semana = page.waitForResponse((r) => {
    const { pathname, searchParams } = new URL(r.url());
    return pathname === "/api/finops" && !searchParams.has("more") && searchParams.get("period") === "semana";
  });
  await page.getByTestId("periodo-semana").click();
  await (await semana).finished();
  await expect(page.locator(".finops-dados")).toHaveAttribute("aria-busy", "false");
  await hoverNosTres(page, 0, [`08/12 · ${PARADO}`]);
  await clica(page, "usd", 0, "2026-12-08");
});

test("GI-2 na divisa entre dois dias e nas bordas do gráfico, o clique filtra o mesmo dia que o balão mostra", async ({ page, start }) => {
  test.setTimeout(90_000);
  const app = await start({});
  const dias = ["06", "07", "08", "09", "10", "11", "12"];
  await comBaldes(page, app, dias.map((d) => dia(`2026-12-${d}`, toks(100, 100, 50, 100), 1_000_000_000, 0, 1))); // mesmos baldes em qualquer período
  const area = async () => {
    await painel(page, "usd").locator(".recharts-wrapper").scrollIntoViewIfNeeded();
    return (await painel(page, "usd").locator(".recharts-cartesian-grid").boundingBox())!;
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
    // Filtra outro dia antes: um clique ignorado não passa por acerto.
    await clica(page, "usd", 5, "2026-12-11");
    const p = ponto(await area());
    await page.mouse.move(0, 0);
    await page.mouse.move(p.x, p.y);
    await page.waitForTimeout(150); // o balão segue o ponteiro no quadro seguinte
    const mostrado = (await tip(page).count()) === 1 ? (await tip(page).locator("strong").innerText()).slice(0, 2) : null;
    if (mostrado) {
      await selecionaDia(page, `2026-12-${mostrado}`, () => page.mouse.click(p.x, p.y));
    } else {
      await page.mouse.click(p.x, p.y);
      await page.waitForTimeout(150);
    }
    const filtrado = (intervalo(page).de ?? "").slice(8);
    if (filtrado !== (mostrado ?? "11")) errados.push(`${nome}: balão ${mostrado ?? "fechado"}, filtrou ${filtrado}`);
  }
  expect(errados, "o clique filtra o dia do balão (sem balão, não filtra): as duas coisas saem da mesma fonte").toEqual([]);
});

test.describe("toque", () => {
  test.use({ hasTouch: true });
  test("GI-2 no toque (sem hover antes) o toque na faixa filtra o dia tocado, não o do toque anterior", async ({ page, start }) => {
    const app = await start({});
    const dias = ["06", "07", "08", "09", "10", "11", "12"];
    await comBaldes(page, app, dias.map((d) => dia(`2026-12-${d}`, toks(100, 100, 50, 100), 1_000_000_000, 0, 1)));
    for (const [p, i] of [["usd", 1], ["chamadas", 4], ["tokens", 2]] as const) {
      const at = await faixa(page, p, i);
      await selecionaDia(page, `2026-12-${dias[i]}`, () => page.touchscreen.tap(at.x, at.y));
    }
  });
});

test("GI-6 em período que cruza o ano, o dia sem execução leva o ano", async ({ page, start }) => {
  const app = await start({});
  await comBaldes(page, app, ["2025-12-31", "2026-01-01"].map(semExecucao), "semana", { from: "2025-12-31", to: "2026-01-01" });
  await expect(linhasDaTabela(page).first()).toHaveText("31/12/2025"); // o período é mesmo de dois anos
  await hoverNosTres(page, 0, [`31/12/2025 · ${PARADO}`]);
});

test("GI-6 balde de hora sem execução diz o dia e a hora (não o dia inteiro)", async ({ page, start }) => {
  const app = await start({});
  await comBaldes(page, app, ["2026-12-09T09", "2026-12-09T10"].map(semExecucao), "dia");
  await hoverNosTres(page, 0, [`09/12 09h · ${PARADO}`]);
});

// Tabela fechada de estados do balão (spec grafico-faixa-r2, com o balão único da F19): um teste por linha, nos três painéis.
const SD = "sem dado";

test("TB-2 séries em zero: 0, total e custo somam normal", async ({ page, start }) => {
  const app = await start({});
  await comBaldes(page, app, [dia("2026-12-09", toks(0, 0, 0, 0), 0)]);
  await hoverNosTres(page, 0, linhas("09/12", "≈ US$ 0,00", "4", ["0", "0", "0", "0"], "0"));
});

test("TB-3 série nula: sem dado, total parcial com a contagem, custo parcial pelas chamadas", async ({ page, start }) => {
  const app = await start({});
  await comBaldes(page, app, [
    dia("2026-12-09", toks(100, null, 0, 0), 1_000_000_000, 1), // o caso do juiz: Entrada 100, Saída nula, cache 0
    dia("2026-12-10", toks(0, 0, null, 0), 1_000_000_000), // zero + nulo, nenhuma chamada sem preço
    dia("2026-12-11", toks(10, null, null, null), 2_000_000_000, 2),
  ]);
  await hoverNosTres(page, 0, linhas("09/12", "≈ US$ 1,00", "4", ["100", SD, "0", "0"], "100 parcial (1 sem dado)", "falta o custo de 1 chamada"));
  await hoverNosTres(page, 1, linhas("10/12", "≈ US$ 1,00", "4", ["0", "0", SD, "0"], "0 parcial (1 sem dado)"));
  await hoverNosTres(page, 2, linhas("11/12", "≈ US$ 2,00", "4", ["10", SD, SD, SD], "10 parcial (3 sem dado)", "falta o custo de 2 chamadas"));
});

test("TB-4 todas as séries nulas: sem dado em cada uma e no total; o custo diz que não foi calculado", async ({ page, start }) => {
  const app = await start({});
  await comBaldes(page, app, [dia("2026-12-09", toks(null, null, null, null), null, 3, 3)]);
  await hoverNosTres(page, 0, linhas("09/12", "custo não calculado", "3", [SD, SD, SD, SD], SD, "falta o custo de 3 chamadas"));
});

test("TB-5 série desligada na legenda continua no balão, e o total soma todas", async ({ page, start }) => {
  const app = await start({});
  await comBaldes(page, app, [dia("2026-12-09", toks(100, 200, 5, 1), 1_000_000_000), dia("2026-12-10", toks(100, null, 0, 0), 1_000_000_000)]);
  await legenda(page).getByRole("button", { name: "Saída" }).click();
  // escrita de cache = 5 min + 1 h (a fixture põe o mesmo valor nas duas)
  await hoverNosTres(page, 0, linhas("09/12", "≈ US$ 1,00", "4", ["100", "200", "10", "1"], "311"));
  await hover(page, "tokens", 1, linhas("10/12", "≈ US$ 1,00", "4", ["100", SD, "0", "0"], "100 parcial (1 sem dado)"));
});

test("TB-6 balde por hora: o rótulo do balão é DD/MM HHh, com e sem execução", async ({ page, start }) => {
  const app = await start({});
  await comBaldes(page, app, [dia("2026-12-09T09", toks(1, 2, 0, 3), 1_000_000_000), semExecucao("2026-12-09T10")], "dia");
  await hoverNosTres(page, 0, linhas("09/12 09h", "≈ US$ 1,00", "4", ["1", "2", "0", "3"], "6"));
  await hoverNosTres(page, 1, [`09/12 10h · ${PARADO}`]);
});

test("TB-7 período que cruza o ano: o rótulo leva o ano, com e sem execução", async ({ page, start }) => {
  const app = await start({});
  await comBaldes(page, app, [dia("2025-12-31", toks(1, 2, 0, 3), 1_000_000_000), semExecucao("2026-01-01")], "semana", { from: "2025-12-31", to: "2026-01-02" });
  await hoverNosTres(page, 0, linhas("31/12/2025", "≈ US$ 1,00", "4", ["1", "2", "0", "3"], "6"));
  await hoverNosTres(page, 1, [`01/01/2026 · ${PARADO}`]);
});
