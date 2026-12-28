// F26 ate-o-span: do desenho da execução ao trace de cada agente, e do trace ao span, com o caminho dizendo onde a pessoa está.
// AS-1 usa o servidor de verdade; nos outros, o trace e o caminho são sintéticos, com a forma do contrato.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, openRun, test } from "./app";

const T0 = Date.UTC(2026, 11, 13, 12);
const trace = {
  id: 9700, name: "Regador da manhã, o worker do canteiro de trás", papel: "worker", especialista: null, project: "horta", tarefa: "Canteiro novo", semProva: null, model: "claude-sonnet-5-5", effort: "low",
  temperature: "1,0 · padrão fixo da API", startedAt: new Date(T0).toISOString(), endedAt: new Date(T0 + 60_000).toISOString(), durationMs: 60_000, tokens: 10, nanoUsd: 1, spans: 3, tools: 2, errors: 0, status: "done",
  tokensBy: { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0 }, turnos: 1, chamadas: 1, contextoMax: null,
};
const COMPRIDO = "Ferramenta do canteiro com um nome comprido o bastante para não caber no fim do caminho em janela nenhuma";
const span = (id: string, nome: string, em: number) => ({ id, depth: 1, kind: "ferramenta", tool: nome, name: nome, startMs: T0 + em, durationMs: 5_000, status: "ok" });
const SPANS = [{ id: "a9700", depth: 0, kind: "agente", name: trace.name, startMs: T0, durationMs: 60_000, status: "ok", run: 9700 }, span("f1", "Regar", 1_000), span("f2", "Podar", 10_000), span("f3", COMPRIDO, 20_000)];
const aba = { href: "/x", n: 1, por: "x" };
const PASSOS = [
  { tipo: "factory", nome: "Factory Horta do Bairro", href: "/factories/horta" },
  { tipo: "tarefa", nome: "Canteiro novo com um título comprido o bastante para ceder espaço", href: "/tarefas/10" },
  { tipo: "execucao", nome: "de 13/12 às 09:00", href: "/?run=9699" },
  { tipo: "trace", nome: trace.name, href: "/traces/9700" },
];
async function cena(page: Page) {
  await page.route("**/api/caminho?*", (r) => r.fulfill({ json: { passos: PASSOS, abas: { tarefas: aba, execucoes: aba, traces: aba } } }));
  await page.route("**/api/traces/9700", (r) => r.fulfill({ json: { trace, pai: null, filhos: [] } }));
  // os passos com a frase de cada um (a folha trace-em-passos é quem a calcula; aqui a forma é a do contrato)
  const fr = (id: string, texto: string) => ({ id, kind: "ferramenta", ferramenta: "Bash", inicioMs: 1_000, duracaoMs: 80, erro: false, frase: { tipo: "rodou", texto }, resumo: null, tem: { entrada: true, saida: true } });
  await page.route("**/api/traces/9700/passos", (r) => r.fulfill({ json: { recebeu: null, entregou: null, contexto: [], total: 3, ferramentas: 3, erros: 0, passos: [fr("f1", "regar a horta"), fr("f2", "podar a horta"), fr("f3", COMPRIDO)] } }));
  await page.route("**/api/runs/9700/spans", (r) => r.fulfill({ json: { spans: SPANS, total: null, runs: [9700], handoff: null } }));
}
const faixa = (page: Page) => page.getByRole("navigation", { name: "Caminho" });
const atual = (page: Page) => faixa(page).locator('[aria-current="page"]');
// F65 trace-na-ordem: a linha de cada passo é `passo`, e o nome dele no caminho é a frase (o texto que a página mostra)
const FRASES: Record<string, string> = { Regar: "Rodou: regar a horta", Podar: "Rodou: podar a horta", [COMPRIDO]: `Rodou: ${COMPRIDO}` };
const linha = (page: Page, nome: string) => page.getByTestId("passo").filter({ hasText: FRASES[nome] ?? nome });

test("AS-1: no desenho da execução, o painel de todo agente leva à página do trace dele, e o caminho traz de volta à execução inteira", async ({ page, start }) => {
  const app = await start();
  const { runs } = await app.json("/api/runs");
  const juiz = runs.find((r: any) => r.role === "judge");
  const raiz = app.runId("sup-main");
  await openRun(page, app, "sup-main");
  const { nodes } = await app.json(`/api/runs/${raiz}/tree`);
  expect(nodes.length).toBeGreaterThan(2);
  for (const n of nodes) {
    await page.locator(`[data-testid="node"][data-external-id="${n.externalId}"]`).click();
    await expect(page.getByTestId("abrir-trace"), n.name).toHaveAttribute("href", `/traces/${n.id}`);
    await page.keyboard.press("Escape");
  }
  await page.goto(app.url(`/?run=${juiz.id}`));
  await page.locator(`[data-testid="node"][data-external-id="${juiz.externalId}"]`).click();
  await expect(page.getByTestId("abrir-trace")).toHaveAttribute("href", `/traces/${juiz.id}`);
  // do trace de um worker, o passo da execução volta ao desenho com todos, e não ao dele sozinho
  const worker = nodes.find((n: any) => n.id !== raiz);
  await page.goto(app.url(`/?run=${raiz}`));
  await page.locator(`[data-testid="node"][data-external-id="${worker.externalId}"]`).click();
  await page.getByTestId("abrir-trace").click();
  await expect(page).toHaveURL(new RegExp(`/traces/${worker.id}$`));
  await expect(faixa(page).getByRole("listitem")).toHaveCount(4);
  await faixa(page).getByRole("link", { name: /^\d+ (das|de) / }).click();
  await expect(page).toHaveURL(new RegExp(`/\\?run=${raiz}$`));
});

test("AS-2: escolher um span fecha o caminho com o nome dele, e o passo do trace volta ao trace", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces/9700"));
  // o passo só entra no caminho quando a pessoa abre uma parte dele
  await expect(faixa(page).getByRole("listitem")).toHaveCount(4);
  await expect(atual(page)).toHaveText(trace.name);
  await linha(page, "Podar").getByRole("button", { name: "Entrada", exact: true }).click();
  await expect(page).toHaveURL(/\/traces\/9700\?span=f2$/);
  await expect(faixa(page).getByRole("listitem")).toHaveCount(5);
  await expect(faixa(page).getByRole("listitem").last()).toHaveText("Rodou: podar a horta");
  await expect(atual(page)).toHaveCount(1);
  await expect(atual(page)).toHaveText("Rodou: podar a horta");
  await expect(faixa(page).getByRole("link", { name: trace.name })).toHaveAttribute("href", "/traces/9700");
  // abrir outro span muda o caminho
  await linha(page, "Regar").getByRole("button", { name: "Entrada", exact: true }).click();
  await expect(atual(page)).toHaveText("Rodou: regar a horta");
  await page.reload();
  await expect(atual(page)).toHaveText("Rodou: regar a horta");
  await faixa(page).getByRole("link", { name: trace.name }).click();
  await expect(page).toHaveURL(/\/traces\/9700$/);
  await expect(atual(page)).toHaveText(trace.name);
});

test("AS-3: com os cinco passos a página não rola para o lado e o nome comprido do span cede com reticências, com o inteiro no title", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, altura, tema] of [[1248, 790, "dark"], [984, 662, "light"]] as const) {
    const page = await (await browser.newContext({ colorScheme: tema, viewport: { width: largura, height: altura } })).newPage();
    await cena(page);
    await page.goto(app.url("/traces/9700?span=f3"));
    await expect(faixa(page).getByRole("listitem").last(), `${largura}`).toHaveText(`Rodou: ${COMPRIDO}`);
    await expect(atual(page)).toHaveAttribute("title", `Rodou: ${COMPRIDO}`);
    const m = await page.evaluate(() => { const n = document.querySelector('nav[aria-label="Caminho"]')!; return { alto: n.getBoundingClientRect().height, cabe: n.querySelector("ol")!.getBoundingClientRect().right <= innerWidth, rola: document.documentElement.scrollWidth > innerWidth, visiveis: [...n.querySelectorAll("li")].every((l) => l.getBoundingClientRect().width >= 40) }; });
    // com a linha da data embaixo do caminho
    expect(m.alto, `${largura}`).toBeLessThanOrEqual(56);
    expect({ ...m, alto: 0 }, `${largura}`).toEqual({ alto: 0, cabe: true, rola: false, visiveis: true });
    const { violations } = await new AxeBuilder({ page }).include('nav[aria-label="Caminho"]').analyze();
    expect(violations.map((v) => v.id), tema).toEqual([]);
    await page.context().close();
  }
});

test("AS-4: um span que o trace não tem, ou spans que não carregaram, não criam passo: o caminho termina no trace", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/traces/9700?span=nao-existe"));
  await expect(linha(page, "Regar")).toBeVisible();
  await expect(faixa(page).getByRole("listitem")).toHaveCount(4);
  await expect(atual(page)).toHaveText(trace.name);
  await page.route("**/api/traces/9700/passos", (r) => r.fulfill({ status: 500, json: {} }));
  await page.goto(app.url("/traces/9700?span=f2"));
  await expect(page.getByRole("button", { name: "Tentar de novo" }).first()).toBeVisible();
  await expect(faixa(page).getByRole("listitem")).toHaveCount(4);
  await expect(atual(page)).toHaveText(trace.name);
});
