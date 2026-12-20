import type { Page } from "@playwright/test";
import { expect, openFinops, setRange, test } from "./app";

// Tabelas e totais da FinOps seguem a regra do tooltip (grafico-faixa-r2): sem execução, zero, nulo,
// parcial e tudo nulo. O tooltip já tem os seus testes (TB-1 a TB-4 em grafico-interativo.spec.ts).
// Fixture sintética: cada caso é um balde (ou o total) inventado aqui.
const CUSTO = "Equivalente em API (estimativa) por intervalo";
const TOKENS = "Tokens por intervalo";
const SEM_EXECUCAO = "nenhuma execução · US$ 0,00";

type N = number | null;
const balde = (o: { calls: number; nanoUsd: N; missing: number; input: N; output: N; write: N; read: N }) => {
  const known = [o.input, o.output, o.write, o.read];
  return {
    calls: o.calls,
    missing: o.missing,
    nanoUsd: o.nanoUsd,
    startedAt: null,
    endedAt: null,
    durationMs: 1000,
    agents: 0,
    tokens: {
      input: o.input,
      output: o.output,
      cacheWriteShort: o.write,
      cacheWriteLong: o.write,
      cacheRead: o.read,
      reasoning: null,
      total: known.every((n) => n !== null) ? known.reduce((s, n) => s + n!, 0) : null,
    },
  };
};

// um caso por linha; `tabelaCusto`, `tabelaTokens` e `total` são o que a tela deve mostrar
const CASOS = [
  {
    nome: "sem execução",
    metric: balde({ calls: 0, nanoUsd: null, missing: 0, input: null, output: null, write: null, read: null }),
    tabelaCusto: SEM_EXECUCAO,
    tabelaTokens: "nenhuma execução · 0 tokens",
    total: SEM_EXECUCAO,
    dl: null,
  },
  {
    nome: "zero",
    metric: balde({ calls: 4, nanoUsd: 0, missing: 0, input: 0, output: 0, write: 0, read: 0 }),
    tabelaCusto: "≈ US$ 0,00",
    tabelaTokens: "0 | 0 | 0 | 0",
    total: "≈ US$ 0,00",
    dl: { input: "0", output: "0", total: "0" },
  },
  {
    nome: "nulo",
    metric: balde({ calls: 4, nanoUsd: 1_000_000_000, missing: 0, input: 100, output: null, write: 0, read: 0 }),
    tabelaCusto: "≈ US$ 1,00",
    tabelaTokens: "100 | sem dado | 0 | 0",
    total: "≈ US$ 1,00",
    dl: { input: "100", output: "sem dado", total: "sem dado" },
  },
  {
    nome: "parcial",
    metric: balde({ calls: 4, nanoUsd: 1_000_000_000, missing: 1, input: 100, output: 200, write: 0, read: 0 }),
    tabelaCusto: "≈ US$ 1,00 parcial (1 sem dado)",
    tabelaTokens: "100 | 200 | 0 | 0",
    total: "≈ US$ 1,00 parcial (1 sem dado)",
    dl: { input: "100", output: "200", total: "300" },
  },
  {
    nome: "tudo nulo",
    metric: balde({ calls: 3, nanoUsd: null, missing: 3, input: null, output: null, write: null, read: null }),
    tabelaCusto: "sem dado",
    tabelaTokens: "sem dado | sem dado | sem dado | sem dado",
    total: "sem dado",
    dl: { input: "sem dado", output: "sem dado", total: "sem dado" },
  },
] as const;

const section = (page: Page, title: string) => page.locator("section").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
/** Texto das células de uma linha, separado por " | " (a linha com "sem execução" tem uma célula só). */
const cells = async (row: ReturnType<Page["locator"]>) => (await row.locator("td").allInnerTexts()).map((t) => t.trim()).join(" | ");
/** Colunas que a linha ocupa (cabeçalho + células, com colspan): tem que bater com o cabeçalho da tabela. */
const ocupa = (row: ReturnType<Page["locator"]>) => row.evaluate((tr) => [...tr.children].reduce((n, c) => n + (c as HTMLTableCellElement).colSpan, 0));
const colunas = (sec: ReturnType<Page["locator"]>) => sec.locator("thead th").count();

/** Abre a FinOps no período semana com os baldes dados e, se pedido, troca o total do período. */
async function com(page: Page, app: Parameters<typeof openFinops>[1], buckets: unknown[] | null, total?: unknown) {
  await page.route(/\/api\/finops\?/, async (route) => {
    const body = await (await route.fetch()).json();
    if (buckets) body.buckets = buckets;
    if (total) body.total = total;
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  await page.getByTestId("period-semana").click();
}

for (const caso of CASOS) {
  test(`FT-custo ${caso.nome}: a linha "Quando" do custo segue a regra do tooltip`, async ({ page, start }) => {
    const app = await start({});
    await com(page, app, [{ key: "2026-12-09", metric: caso.metric }]);
    const row = section(page, CUSTO).locator("tbody tr").first();
    await expect(row.locator("th")).toHaveText("09/12");
    await expect.poll(() => cells(row)).toBe(caso.tabelaCusto);
    expect(await ocupa(row)).toBe(await colunas(section(page, CUSTO)));
  });

  test(`FT-tokens ${caso.nome}: a linha "Quando" dos tokens segue a regra do tooltip`, async ({ page, start }) => {
    const app = await start({});
    await com(page, app, [{ key: "2026-12-09", metric: caso.metric }]);
    const row = section(page, TOKENS).locator("tbody tr").first();
    await expect(row.locator("th")).toHaveText("09/12");
    await expect.poll(() => cells(row)).toBe(caso.tabelaTokens);
    expect(await ocupa(row)).toBe(await colunas(section(page, TOKENS)));
  });

  test(`FT-total ${caso.nome}: o total do período e as linhas de tokens seguem a regra do tooltip`, async ({ page, start }) => {
    const app = await start({});
    await com(page, app, null, caso.metric);
    await expect(page.getByTestId("finops-total")).toHaveText(caso.total);
    if (caso.dl === null) {
      await expect(page.locator("dl [data-field='input']")).toHaveCount(0);
    } else {
      await expect(page.locator("dl [data-field='input'] dd")).toHaveText(caso.dl.input);
      await expect(page.locator("dl [data-field='output'] dd")).toHaveText(caso.dl.output);
      await expect(page.getByTestId("kpi-tokens").locator("[data-field='total']")).toHaveText(caso.dl.total);
    }
  });
}

// Fixture: bill-login tem cost-state 0,013 contra 0,012 calculado, 1100+1000 tokens contra 1000+1000 (2026-12-09).
test("CR-1 o aviso diz sentido, número e fonte; 'ver a fonte' lista a execução com as duas linhas", async ({ page, start }) => {
  const app = await start({});
  await openFinops(page, app);
  await setRange(page, "2026-12-09", "2026-12-09");
  await expect(page.locator("ul.quality")).toContainText(
    "O cost-state do Claude Code registra +US$ <0,01 (100 tokens) a mais em 1 execução, sem registro nos arquivos locais. O total acima conta só o que tem fonte.",
  );
  await page.getByRole("button", { name: "ver a fonte" }).click();
  const linha = page.getByTestId("cost-state-row").filter({ hasText: "bill-login.jsonl:" });
  await expect(linha).toHaveCount(1);
  await expect(linha).toContainText("bill-login.jsonl:");
});

test("CR-2 sem diferença no período, a linha do aviso some", async ({ page, start }) => {
  const app = await start({});
  await openFinops(page, app);
  await setRange(page, "2026-12-10", "2026-12-10");
  await expect(page.locator("ul.quality")).not.toContainText("cost-state");
  await expect(page.getByRole("button", { name: "ver a fonte" })).toHaveCount(0);
});

// T-20261214-custo-acabamento: as frases novas, com o corpo da API trocado por números inventados.
test("CA-1 encerrada acima do cost-state tem frase própria e chamada sem tokens é dita à parte", async ({ page, start }) => {
  const app = await start({});
  await page.route(/\/api\/finops\?/, async (route) => {
    const body = await (await route.fetch()).json();
    body.quality.unpricedCalls = 0;
    body.quality.callsWithoutTokens = 2;
    body.quality.costState = {
      over: { runs: 0, usd: 0, tokens: 0 },
      behind: { runs: 0, usd: 0 },
      above: { runs: 1, usd: -20.3282 },
      rows: [{ id: "x", project: "p", models: [], usd: -20.3282, tokens: -5, live: false, costState: "x.jsonl:2", transcript: null }],
      rowsTotal: 1,
    };
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  const avisos = page.locator("ul.quality");
  await expect(avisos).toContainText("Em 1 execução encerrada o painel está acima do cost-state do Claude Code (−US$ 20,33).");
  await expect(avisos).toContainText("2 chamadas sem registro de tokens nos arquivos locais: não entram no equivalente.");
  await expect(avisos).not.toContainText("sem preço");
  await page.getByRole("button", { name: "ver a fonte" }).click();
  await expect(page.getByTestId("cost-state-row")).toContainText("sem chamada local");
});

test("CA-2 o eixo do gráfico de equivalente usa 2 casas", async ({ page, start }) => {
  const app = await start({});
  await page.route(/\/api\/finops\?/, async (route) => {
    const body = await (await route.fetch()).json();
    for (const b of body.buckets) b.metric.nanoUsd = 200_000;
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  const ticks = section(page, CUSTO).locator(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value");
  await expect.poll(() => ticks.count()).toBeGreaterThan(1);
  for (const label of await ticks.allTextContents()) expect(label).toMatch(/^US\$ [\d.]+,\d{2}$/); // F3 finops-eixos: ticks em US$ pt-BR
});
