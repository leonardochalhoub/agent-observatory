// A sigla antes do nome da tarefa em Tarefas, página da tarefa, Execuções, Traces, FinOps e Desempenho (tarefa 333, folha
// sigla-listas). /api/siglas e as telas são respostas inventadas ("Loja Aurora").
import type { Locator, Page } from "@playwright/test";
import { expect, openFinops, respostaDeLista, test } from "./app";
import { cena as cenaCausas, resposta } from "./desempenho-causas-cena";
import { comBloco } from "./tempo-e-custo-cena";

// 101 e 77 e 312 têm factory; 102, 298 não têm (chave igual ao número); 103 e 305 a rota não conhece
const CHAVES = { "101": "LAU-101", "102": "102", "77": "LAU-77", "312": "LAU-312", "298": "298", "1": "LAU-1" };
const siglas = (page: Page) => page.route("**/api/siglas*", (r) => r.fulfill({ json: { chaves: CHAVES } }));
/** A sigla é o irmão logo antes do alvo. */
const antesDe = (alvo: Locator) => alvo.locator('xpath=preceding-sibling::*[1][@data-testid="sigla"]');
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
/** Antes na leitura: na linha de cima, ou à esquerda na mesma linha. */
const antesNaTela = async (sigla: Locator, titulo: Locator) => {
  const [s, t] = [(await sigla.boundingBox())!, (await titulo.boundingBox())!];
  return s.y + s.height <= t.y + 1 || (s.x + s.width <= t.x + 1 && s.y < t.y + t.height);
};

const iso = "2026-12-22T12:00:00.000Z";
const metrica = { tokens: { input: 10, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 10 }, nanoUsd: 1_000_000_000, missing: 0, calls: 1, startedAt: null, endedAt: null, durationMs: 60_000, agents: 1 };
const tarefa = (numero: number, titulo: string, execucoes: number[] = []) => ({
  numero, titulo, resumo: null, estado: "done", bot: "bot-a", criadaEm: iso, atualizadaEm: iso,
  marcos: { pedida: iso, comecou: null, esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: iso, cancelada: null },
  despachos: execucoes.length ? [{ ref: `ctx_${numero}`, latest: null, titulo: `Despacho ${numero}`, estado: "completed", inicio: iso, fim: iso, execucoes, semSessao: false }] : [],
  execucoes, total: metrica, factory: "aurora",
});

test("SL-E1: em Tarefas o cartão começa pela sigla, em linha própria; sem factory, só o número; sem chave, nada", async ({ page, start }) => {
  const app = await start();
  await siglas(page);
  await page.route("**/api/tarefas", (r) => r.fulfill({ json: { tarefas: [tarefa(101, "Rever a vitrine"), tarefa(102, "Tarefa avulsa"), tarefa(103, "Tarefa sem chave")] } }));
  for (const [largura, altura] of [[1272, 649], [390, 844]] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto(app.url("/tarefas?periodo=6meses"));
    const cartao = (titulo: string) => page.getByTestId("tarefa-cartao").filter({ hasText: titulo });
    const titulo = cartao("Rever a vitrine").getByTestId("tarefa-titulo");
    await expect(antesDe(titulo)).toHaveText("LAU-101");
    await expect(titulo).toHaveText("Rever a vitrine");
    const [s, t] = [(await antesDe(titulo).boundingBox())!, (await titulo.boundingBox())!];
    expect(s.y + s.height, "linha própria").toBeLessThanOrEqual(t.y + 1);
    expect((await cartao("Rever a vitrine").boundingBox())!.height, "o cartão cresce só a linha da sigla").toBeLessThanOrEqual(largura > 600 ? 124 : 180);
    await expect(cartao("Tarefa avulsa").getByTestId("sigla").locator(".sr-only")).toHaveText("tarefa 102, sem factory");
    await expect(cartao("Tarefa sem chave").getByTestId("sigla")).toHaveCount(0);
    expect(await semRolagem(page), `${largura}: sem rolagem lateral`).toBe(true);
  }
});

test("SL-E2: na página da tarefa a sigla vem antes do título", async ({ page, start }) => {
  const app = await start();
  await siglas(page);
  const t = tarefa(77, "Arrumar a página da loja");
  await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: { tarefa: t, despachos: [] } }));
  for (const [largura, altura] of [[1272, 649], [390, 844]] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto(app.url("/tarefas/77"));
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(antesDe(h1)).toHaveText("LAU-77");
    await expect(h1).toHaveText("Arrumar a página da loja");
    expect(await antesNaTela(antesDe(h1), h1), `${largura}`).toBe(true);
    expect(await semRolagem(page), `${largura}: sem rolagem lateral`).toBe(true);
  }
});

test("SL-E3: em Execuções o atalho da tarefa vem depois da sigla, e as opções do filtro começam por ela", async ({ page, start }) => {
  const app = await start();
  await siglas(page);
  await page.route("**/api/runs*", async (route) => {
    const body = await (await route.fetch({ url: route.request().url().split("?")[0] })).json();
    const molde = body.runs.find((r: any) => !r.child && r.kind === "main");
    const runs = [1, 2].map((n) => ({ ...molde, id: 9000 + n, externalId: `ex-${n}`, label: `Execução ${n}`, workers: 0, judges: 0, over200k: 0 }));
    await route.fulfill({ json: respostaDeLista(route.request().url(), body, runs) }).catch(() => {});
  });
  await page.route("**/api/tarefas", (r) => r.fulfill({ json: { tarefas: [tarefa(101, "Rever a vitrine", [9001]), tarefa(102, "Tarefa avulsa", [9002]), tarefa(103, "Tarefa sem chave")] } }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(app.url("/execucoes"));
  const atalho = (n: number) => page.locator(`[data-testid="run-item"][data-run-id="${n}"]`).getByTestId("run-tarefa");
  await expect(antesDe(atalho(9001))).toHaveText("LAU-101");
  await expect(atalho(9001)).toHaveText("Tarefa: Rever a vitrine");
  await expect(antesDe(atalho(9002)).locator(".sr-only")).toHaveText("tarefa 102, sem factory");
  await expect(page.locator("#filtro-tarefa option")).toHaveText(["Todas as tarefas", "LAU-101 Rever a vitrine", "102 Tarefa avulsa", "Tarefa sem chave"]);
  expect(await semRolagem(page)).toBe(true);
});

const linhaDeTrace = (id: number, nome: string, titulo: string, tarefaNumero: number | null) => ({
  id, name: nome, papel: "agente", especialista: null, abertura: null, project: "loja", tarefa: titulo, tarefaNumero, semProva: null, model: "claude-sonnet-5-5", effort: "low",
  temperature: "1,0 · padrão fixo da API", startedAt: iso, endedAt: null, durationMs: 90_000, tokens: 1000, nanoUsd: 1_000_000_000, spans: 5, tools: 2, errors: 0, status: "done",
});

test("SL-E4: em Traces a sigla vem antes do título na tabela e no cartão; título sem número fica sem sigla", async ({ page, start }) => {
  const app = await start();
  await siglas(page);
  const rows = [linhaDeTrace(9101, "Sessão um", "Rever a vitrine", 101), linhaDeTrace(9102, "Sessão dois", "Folha sem número", null)];
  await page.route("**/api/traces*", (r) => r.fulfill({ json: { total: 2, count: 2, rows, stats: { traces: 2, spans: 10, tokens: 2000, nanoUsd: 2_000_000_000, durationMs: 180_000, tools: 4, errors: 0 } } }));
  for (const [largura, altura, linha] of [[1272, 649, "trace-linha"], [390, 844, "trace-cartao"]] as const) {
    await page.setViewportSize({ width: largura, height: altura });
    await page.goto(app.url("/traces"));
    const titulo = (i: number) => page.getByTestId(linha).nth(i).getByTestId("trace-tarefa");
    await expect(antesDe(titulo(0)), `${largura}`).toHaveText("LAU-101");
    await expect(titulo(0)).toHaveText("Rever a vitrine");
    await expect(titulo(1)).toHaveText("Folha sem número");
    await expect(page.getByTestId(linha).nth(1).getByTestId("sigla")).toHaveCount(0);
    expect(await semRolagem(page), `${largura}: sem rolagem lateral`).toBe(true);
  }
});

test("SL-E5: na lista do FinOps cada tarefa começa pela sigla", async ({ page, start }) => {
  const app = await start();
  await siglas(page);
  await comBloco(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await openFinops(page, app);
  await page.getByTestId("finops-tempo").locator('li[data-medida="tempo"] .grande').first().click();
  const linhas = page.getByTestId("tempo-lista").locator("tbody tr > th");
  await expect(linhas).toHaveCount(10);
  const vitrine = linhas.filter({ hasText: "Loja Aurora: vitrine" });
  await expect(vitrine.locator(":scope > :first-child")).toHaveAttribute("data-testid", "sigla");
  await expect(vitrine).toHaveText(/^LAU-1\s*Loja Aurora: vitrine/);
  await expect(linhas.filter({ hasText: "Horta Basalto: colheita" }).getByTestId("sigla")).toHaveCount(0);
});

test("SL-E6: no Desempenho a sigla vem antes do título na tabela, nas causas e nas lições, no lugar do número solto", async ({ page, start }) => {
  const app = await start();
  await siglas(page);
  const voltouEm = [{ tarefa: 312, titulo: "Trocar o texto do botão de compra", minutos: 9, fim: "2026-12-22T15:00:00.000Z" }];
  await cenaCausas(page, { ...resposta, licoes: resposta.licoes.map((l, i) => (i === 0 ? { ...l, voltouEm } : l)) });
  await page.setViewportSize({ width: 1248, height: 790 });

  await page.goto(app.url("/desempenho?visao=tarefas&periodo=mes"));
  const linha = (n: number) => page.locator(`tr[data-tarefa="${n}"] .c-t`);
  await expect(antesDe(linha(312).locator(".titulo"))).toHaveText("LAU-312");
  await expect(linha(312).locator(".numero")).toHaveCount(0);
  await expect(antesDe(linha(298).locator(".titulo")).locator(".sr-only")).toHaveText("tarefa 298, sem factory");
  await expect(linha(305).locator(".numero")).toHaveText("305");
  await expect(linha(305).getByTestId("sigla")).toHaveCount(0);

  await page.goto(app.url("/desempenho?visao=causas&periodo=mes"));
  await page.locator('[data-causa="vaga"] .dc-nome').click();
  const itens = page.locator('ul.dc-lista[data-detalhe="vaga"] li');
  await expect(itens).toHaveCount(3);
  await expect(antesDe(itens.nth(0).locator("a"))).toHaveText("LAU-312");
  await expect(itens.nth(0).locator("a")).toHaveText("Trocar o texto do botão de compra");
  await expect(itens.filter({ hasText: "Lista de pedidos" }).locator("a")).toHaveText(/^305 · Lista de pedidos/);
  expect(await antesNaTela(antesDe(itens.nth(0).locator("a")), itens.nth(0).locator("a"))).toBe(true);
  await page.setViewportSize({ width: 390, height: 800 });
  expect(await semRolagem(page), "390: sem rolagem lateral").toBe(true);
  await page.setViewportSize({ width: 1248, height: 790 });

  await page.goto(app.url("/desempenho?visao=licoes&periodo=mes"));
  await page.locator(".al-lin", { hasText: "Mudança só de texto" }).locator(".desempenho-abre").click();
  const volta = page.locator(".al-det li a");
  await expect(antesDe(volta)).toHaveText("LAU-312");
  await expect(volta).toHaveText("Trocar o texto do botão de compra");
});
