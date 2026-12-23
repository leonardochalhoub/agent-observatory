// F2 finops-grafico, com o card da F19: eixo em 0, legenda em botões nas cores --serie-* e a tabela de 30 itens com o resto em <details>. As alturas estão em finops-dias (D-2).
import { abrirTabelaDeDias, expect, openFinops, test } from "./app";

const SECOES = ["finops-grafico-usd", "finops-grafico-chamadas", "finops-grafico-tokens"] as const;
const CORES = ["--serie-entrada", "--serie-saida", "--serie-escrita", "--serie-leitura"];

test("G-2: o eixo y começa em 0 nos três painéis", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  for (const id of SECOES) {
    const ticks = page.getByTestId(id).locator(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value");
    await expect.poll(() => ticks.count(), id).toBeGreaterThan(1);
    const baixo = await ticks.evaluateAll((l) => l.map((e) => ({ y: e.getBoundingClientRect().y, t: (e.textContent ?? "").replace(/\s+/g, " ").trim() })).sort((a, b) => b.y - a.y)[0]);
    expect(baixo.t, id).toMatch(/^(US\$ )?0(,00)?$/);
  }
});

test("G-3: a legenda é um grupo de botões com aria-pressed, e a amostra de cada um ligado tem a cor --serie-* da série", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  const legenda = page.getByTestId("finops-grafico-tokens").getByRole("group", { name: "Séries" });
  await expect(legenda).toBeVisible();
  const botoes = legenda.getByRole("button");
  await expect(botoes).toHaveCount(4);
  const cores = await botoes.evaluateAll((l, vars) => {
    const sonda = (v: string) => { const p = document.createElement("i"); p.style.background = `var(${v})`; document.body.append(p); const c = getComputedStyle(p).backgroundColor; p.remove(); return c; };
    return l.map((b, i) => ({ amostra: getComputedStyle(b.querySelector("i")!).backgroundColor, token: sonda(vars[i]!), pressed: b.getAttribute("aria-pressed") }));
  }, CORES);
  // a leitura de cache começa desligada (é quase tudo e esmaga as outras): o quadradinho dela fica vazado
  expect(cores.map((c) => c.pressed)).toEqual(["true", "true", "true", "false"]);
  for (const c of cores.slice(0, 3)) expect(c.amostra).toBe(c.token);
  expect(cores[3]!.amostra).not.toBe(cores[3]!.token);
  await botoes.nth(0).click();
  await expect(botoes.nth(0)).toHaveAttribute("aria-pressed", "false");
  await expect(botoes.nth(1)).toHaveAttribute("aria-pressed", "true");
  // série única não tem legenda: o título do painel já diz o que é
  for (const id of ["finops-grafico-usd", "finops-grafico-chamadas"]) await expect(page.getByTestId(id).getByRole("group", { name: "Séries" })).toHaveCount(0);
});

test("G-4: a tabela dos dias mostra até 30 linhas e recolhe o resto em <details> fechado; o total da API é a soma dos baldes", async ({ page, start }) => {
  const app = await start();
  const api = await app.json("/api/finops?period=mes");
  const soma = api.buckets.reduce((a: number, b: any) => a + (b.metric.nanoUsd ?? 0), 0);
  expect(soma).toBe(api.total.nanoUsd);
  // o recorte do fixture tem poucos baldes: repete o primeiro em 35 dias para exercitar o limite de 30 (só a forma, os números não são conferidos aqui)
  const n = 35;
  await page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
    const body = await (await route.fetch()).json();
    const base = Date.UTC(2026, 9, 1);
    body.buckets = Array.from({ length: n }, (_, i) => ({ key: new Date(base + i * 86400000).toISOString().slice(0, 10), metric: body.buckets[0].metric }));
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  const secao = await abrirTabelaDeDias(page);
  await expect(secao.locator("table").first().locator("tbody tr")).toHaveCount(30);
  const resto = secao.locator("details");
  await expect(resto).toHaveCount(1);
  await expect(resto).not.toHaveAttribute("open", "");
  await expect(resto.locator("summary")).toHaveText(`Mais ${n - 30} itens`);
  await resto.locator("summary").click();
  await expect(resto.locator("tbody tr")).toHaveCount(n - 30);
});
