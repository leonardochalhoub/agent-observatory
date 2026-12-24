// F15b folha trace-primeira-tela: na janela do dono (1248x790) o trace abre com a lista de spans e o painel à vista. Dados sintéticos pela rota mockada.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const T0 = Date.UTC(2026, 11, 13, 12, 0, 0);
const LONGO = "Trabalho sintético com um título muito comprido para provar que a primeira tela não depende de o nome caber em uma linha só";
const trace = {
  id: 9700, name: LONGO, papel: "worker", especialista: "claude-best-practices-specialist", project: "projeto-sintetico-com-um-nome-de-pasta-bem-comprido/e-um-subcaminho-igualmente-longo",
  tarefa: "Folha sintética com um título de tarefa também bem comprido", semProva: null, model: "claude-sonnet-5-5", effort: "medium", temperature: "1,0 · padrão fixo da API",
  startedAt: new Date(T0).toISOString(), endedAt: new Date(T0 + 600_000).toISOString(), durationMs: 600_000, tokens: 1_000, nanoUsd: 12_000_000, spans: 100, tools: 40, errors: 2, status: "done",
  tokensBy: { input: 100, output: 200, cacheWriteShort: 300, cacheWriteLong: 0, cacheRead: 400 }, turnos: 3, chamadas: 60, contextoMax: 123_456,
};
const detalhe = { trace, pai: { id: 9600, name: "Supervisor sintético", papel: "supervisor" }, filhos: [{ id: 9701, name: "Sub sintético", papel: "sub-worker" }, { id: 9702, name: "Juiz sintético", papel: "juiz" }] };
const sp = (id: string, kind: string, name: string, at: number, extra: object = {}) => ({ id, depth: 1, kind, name, startMs: T0 + at, durationMs: 4_000, status: "ok", ...extra });
// 100 spans: m1 é "sem ligação" e m2 é o primeiro com conteúdo
const SPANS = [
  { id: "a9700", depth: 0, kind: "agente", name: LONGO, startMs: T0, durationMs: 600_000, status: "ok", run: 9700 },
  ...Array.from({ length: 60 }, (_, i) => sp(`m${i + 1}`, "modelo", "claude-sonnet-5-5", 1_000 + i * 8_000, { tokens: 10, nanoUsd: 1_000_000, model: "claude-sonnet-5-5", effort: "medium" })),
  ...Array.from({ length: 40 }, (_, i) => sp(`f${i + 1}`, "ferramenta", "Bash", 2_000 + i * 12_000, { tool: "Bash", })),
];
const msg = (role: string, text: string) => ({ role, name: null, text, truncated: false, cutAtBytes: null, segredos: 0, fonte: "/tmp/sintetico.jsonl:7" });
async function cena(page: Page, semConteudoAteM2 = true, semNenhum = false) {
  await page.route("**/api/traces/9700", (route) => route.fulfill({ json: detalhe }));
  await page.route("**/api/runs/9700/spans", (route) => route.fulfill({ json: { spans: SPANS, total: null, runs: [9700], handoff: null } }));
  await page.route("**/api/runs/9700/spans/*/io", (route) => {
    const passo = route.request().url().split("/").at(-2)!;
    if (semNenhum || (semConteudoAteM2 && passo === "m1")) return route.fulfill({ json: { kind: "modelo", input: [], output: [], semLigacao: true } });
    return route.fulfill({ json: { kind: passo.startsWith("f") ? "ferramenta" : "modelo", input: [msg("user", `Entrada de ${passo}`)], output: [msg("assistant", `Saída de ${passo}`)] } });
  });
}
const linhasInteiras = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-testid="span-linha"]')].filter((el) => {
      const r = el.getBoundingClientRect();
      const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return r.height > 0 && r.top >= 0 && r.bottom <= window.innerHeight && !!topo && el.contains(topo);
    }).length,
  );
const cortados = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-testid="trace-cabecalho"] *, [data-testid="trace-faixa"] *')]
      .filter((el) => el.scrollWidth > el.clientWidth && getComputedStyle(el).display !== "inline" && el.clientWidth > 0)
      .map((el) => `${el.tagName}.${el.className}: ${el.scrollWidth}>${el.clientWidth}`),
  );
const JANELAS = [
  { w: 1248, h: 790, linhas: 8, teto: 260 },
  { w: 984, h: 662, linhas: 5, teto: 344 },
  { w: 1440, h: 900, linhas: 10, teto: 300 },
] as const;

for (const j of JANELAS) {
  test(`TPT-1: a ${j.w}x${j.h} aparecem pelo menos ${j.linhas} linhas de span inteiras na primeira tela, com a temperatura à vista e sem texto cortado`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: j.w, height: j.h });
    await cena(page);
    await page.goto(app.url("/traces/9700"));
    await expect(page.getByTestId("span-linha").first()).toBeVisible();
    await expect(page.getByRole("region", { name: "Entrada e saída" })).toBeVisible();
    expect(await linhasInteiras(page)).toBeGreaterThanOrEqual(j.linhas);
    await expect(page.getByTestId("trace-cabecalho").getByText("1,0 · padrão fixo da API").first()).toBeInViewport();
    expect(await cortados(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect((await page.getByTestId("span-linha").first().boundingBox())!.y).toBeLessThanOrEqual(j.teto);
  });
}

test("TPT-2: a faixa de números tem os 5 chips e o modelo com a temperatura; os outros números ficam em Mais detalhes, todos presentes", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await cena(page);
  await page.goto(app.url("/traces/9700"));
  const faixa = page.getByTestId("trace-faixa");
  await expect(faixa.getByTestId("trace-chip")).toHaveCount(5);
  await expect(faixa.getByTestId("trace-chip")).toHaveText([/Duração.*10 min/, /Custo.*≈ US\$ 0,012/, /Tokens.*1\.000/, /Spans.*100.*40 ferramentas/, /Erros.*2 erros/]);
  await expect(page.getByTestId("trace-modelo")).toContainText("claude-sonnet-5-5 · medium · temperatura 1,0 · padrão fixo da API");
  const detalhes = page.getByRole("button", { name: "Mais detalhes" });
  await expect(detalhes).toHaveAttribute("aria-expanded", "false");
  await detalhes.click();
  await expect(detalhes).toHaveAttribute("aria-expanded", "true");
  const reg = page.getByRole("region", { name: "Estatísticas" });
  for (const rotulo of ["Início", "Fim", "Duração", "Entrada", "Saída", "Escrita de cache", "Leitura de cache", "Total", "Valor", "Modelo", "Esforço", "Temperatura", "Turnos", "Chamadas ao modelo", "Ferramentas", "Erros", "Contexto máximo"])
    await expect(reg.getByTestId("trace-par").filter({ hasText: rotulo }).first(), rotulo).toBeVisible();
  await expect(reg.getByTestId("trace-par").filter({ hasText: "Contexto máximo" })).toContainText("123.456");
  await detalhes.click();
  await expect(detalhes).toHaveAttribute("aria-expanded", "false");
});

test("TPT-3: ao abrir fica selecionado o primeiro span com Entrada ou Saída; o sem ligação só quando nenhum outro tem conteúdo", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await cena(page);
  await page.goto(app.url("/traces/9700"));
  await expect(page.locator('[data-testid="span-linha"][aria-selected="true"]')).toHaveCount(1);
  await expect(page.locator('[data-testid="span-linha"][aria-selected="true"]')).toContainText("claude-sonnet-5-5");
  await expect(page.getByTestId("io-entrada")).toContainText("Entrada de m");
  await expect(page.getByTestId("io-entrada")).not.toContainText("Entrada de m1");
  await expect(page.getByTestId("io-saida")).toContainText("Saída de m");
  const outro = await page.context().newPage();
  await outro.setViewportSize({ width: 1248, height: 790 });
  await cena(outro, true, true);
  await outro.goto(app.url("/traces/9700"));
  await expect(outro.locator('[data-testid="span-linha"][aria-selected="true"]')).toHaveCount(1);
  await expect(outro.getByRole("region", { name: "Entrada e saída" })).toBeVisible();
});

test("TPT-5: com o caminho no topo, o título fica abaixo da linha dele, e quem rola é só a lista de spans", async ({ page, start }) => {
  const app = await start();
  const passos = [{ tipo: "factory", nome: "Factory de teste", href: "/factories/teste" }, { tipo: "trace", nome: LONGO, href: null }];
  await page.route("**/api/caminho?*", (route) => route.fulfill({ json: { passos, abas: null } }));
  await cena(page);
  for (const j of JANELAS) {
    await page.setViewportSize({ width: j.w, height: j.h });
    await page.goto(app.url("/traces/9700"));
    await expect(page.getByTestId("span-linha").first()).toBeVisible();
    await expect(page.getByRole("region", { name: "Entrada e saída" })).toBeVisible();
    const linha = (await page.locator(".caminho").boundingBox())!, titulo = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
    expect(titulo.y - linha.y - linha.height, `${j.w}: espaço entre a linha do caminho e o título`).toBeGreaterThanOrEqual(7.5);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), `${j.w}: quanto a página rola`).toBeLessThanOrEqual(0);
    expect(await linhasInteiras(page), `${j.w}: spans inteiros à vista`).toBeGreaterThanOrEqual(j.linhas);
  }
});

test("TPT-4: a 390 nada piora: sem rolar na horizontal, a faixa e Mais detalhes existem e o axe passa nos 2 temas", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const tema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    await cena(page);
    await page.goto(app.url("/traces/9700"));
    await expect(page.getByTestId("trace-faixa")).toBeVisible();
    await expect(page.getByRole("button", { name: "Mais detalhes" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  }
});
