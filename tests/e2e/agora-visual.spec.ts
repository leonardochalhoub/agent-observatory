// F62 agora-visual: o cartão com custo, duração e workers não cresce com o passo; a página com despacho e grafo cabe com a frase; o ícone de cada passo. Cena inventada ("Loja Aurora", "Nina").
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { AGORA, cartao, cena, colunas, quadroFalso } from "./dashboard-cena";

const MIN = 60_000;
const iso = (min: number) => new Date(Date.parse(AGORA) - min * MIN).toISOString(); // conta: AGORA − min × 60 000 ms
const passo = (etapa: string, min: number, over: Record<string, unknown> = {}) => ({
  etapa, desde: iso(min), worker: "Nina", especialista: "especialista-telas", naFrente: null, folha: "T-20261222-tela-exemplo", titulo: "Loja Aurora: página da tarefa", ...over,
});
const ETAPAS = ["fila", "escrevendo", "testando", "conferindo", "entregando"] as const;
// custo de 1,46 USD (1 USD = 1 000 000 000 nano-USD) e 43 min de duração: a linha que pode sair por largura
const metrica = (nanoUsd: number | null, min: number) => ({ tokens: { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 2 }, nanoUsd, missing: 0, calls: 9, startedAt: null, endedAt: null, durationMs: min * MIN, agents: 9 });

test("AV-1 (B-1, R-5): com passo, custo, duração e workers, o cartão tem a mesma altura de sem passo a 1272, 984 e 390 px; o passo cabe no cartão e o que sai da linha vai para a dica", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(new Date(AGORA));
  const titulo = "Corrigir o filtro de período da lista";
  const com = (agora: unknown[] | undefined) => cartao(511, titulo, "andamento", "Em andamento", 3, { workers: 3, total: metrica(1_460_000_000, 43), ...(agora && { agora }) });
  const c = await cena(page, { quadro: (p) => quadroFalso(p, colunas({ andamento: [com(undefined)] })) });
  const cartaoDe = () => page.locator('[data-numero="511"]');
  for (const largura of [1272, 984, 390]) {
    await page.setViewportSize({ width: largura, height: 790 });
    // cada largura começa pelo quadro sem o passo: a volta anterior deixou o quadro com ele
    c.quadro = (p) => quadroFalso(p, colunas({ andamento: [com(undefined)] }));
    await page.goto(app.url("/"));
    if (largura <= 900) await page.getByRole("button", { name: /Em andamento/ }).click();
    await expect(cartaoDe().getByTestId("quadro-meta"), `sem passo a ${largura} px`).toContainText("há 3 min");
    const semPasso = (await cartaoDe().boundingBox())!;
    c.quadro = (p) => quadroFalso(p, colunas({ andamento: [com([passo("escrevendo", 3)])] }));
    await page.goto(app.url("/"));
    if (largura <= 900) await page.getByRole("button", { name: /Em andamento/ }).click();
    const meta = cartaoDe().getByTestId("quadro-meta");
    await expect(meta.locator(".quadro-desde"), `${largura} px`).toContainText("escrevendo · 3 min");
    const comPasso = (await cartaoDe().boundingBox())!;
    // conta: 0,5 px de folga do arredondamento; a altura é a do cartão, não a da janela
    expect(Math.abs(comPasso.height - semPasso.height), `altura a ${largura} px`).toBeLessThanOrEqual(0.5);
    // o passo inteiro cabe dentro do cartão (sem cortar a direita)
    const passoBox = (await meta.locator(".quadro-desde").boundingBox())!;
    expect(passoBox.x + passoBox.width, `passo dentro do cartão a ${largura} px`).toBeLessThanOrEqual(comPasso.x + comPasso.width + 0.5);
    // workers e duração: ou estão à vista, ou saíram para a dica; se a duração saiu, os workers saíram antes
    const duracao = meta.locator('[data-parte="tempo"]');
    const workers = meta.locator('[data-parte="workers"]');
    const dica = (await cartaoDe().getAttribute("title")) ?? "";
    if (!(await duracao.isVisible())) {
      expect(await workers.isVisible(), `workers sai antes da duração a ${largura} px`).toBe(false);
      expect(dica, `duração na dica a ${largura} px`).toContain("43 min");
    }
    if (!(await workers.isVisible())) expect(dica.toLowerCase(), `workers na dica a ${largura} px`).toContain("3 workers");
  }
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("AV-2 (B-2): a 1272 × 649, com despacho e grafo, a página com a frase não é mais alta que a mesma página sem ela", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.clock.setFixedTime(new Date(AGORA));
  const run = (id: string) => app.runId(id);
  const despacho = {
    ref: "ctx_1b", latest: null, titulo: "Supervisor chamado às 22:00", estado: "working", inicio: iso(120), fim: null, execucoes: [run("tree-main")], semSessao: false,
    supervisor: run("tree-main"), parado: false, total: metrica(2_150_000_000, 26), ultimoEvento: null,
    estadoAgente: { codigo: "andamento", texto: "Em andamento", motivo: null, prova: "registro da Orca" },
  };
  const corpo = (agora: unknown) => ({
    tarefa: { numero: 77, titulo: "Loja Aurora: relatório de vendas por região com um título comprido o bastante para ocupar duas linhas no topo da página", resumo: null, estado: "in_progress", bot: "bot-aurora", criadaEm: iso(600), atualizadaEm: iso(0), despachos: [despacho], execucoes: [run("tree-main")], total: metrica(2_150_000_000, 26), revisao: null },
    despachos: [despacho],
    agora,
  });
  const alturaDaPagina = async (agora: unknown) => {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: corpo(agora) }));
    await page.goto(app.url("/tarefas/77"));
    await expect(page.getByTestId("graph")).toBeVisible();
    if (agora) await expect(page.getByTestId("agora-frase")).toBeVisible();
    else await expect(page.getByTestId("agora-frase")).toHaveCount(0);
    return page.evaluate(() => document.documentElement.scrollHeight);
  };
  const semFrase = await alturaDaPagina(null);
  const comFrase = await alturaDaPagina([passo("escrevendo", 3)]);
  // conta: a página com a frase tem de caber na mesma altura da sem ela (0 px de folga)
  expect(comFrase, "altura da página com a frase").toBeLessThanOrEqual(semFrase);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("AV-3 (B-3): cada passo tem o seu ícone, 16 px na frase e 12 px no cartão, escondido de leitor de tela; cinco ícones diferentes", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(new Date(AGORA));
  // cinco cartões em andamento, um por passo: o ícone de cada um sai do próprio passo
  const cartoes = ETAPAS.map((etapa, i) => cartao(601 + i, `Loja Aurora, item ${i + 1}`, "andamento", "Em andamento", 3, { workers: 1, total: metrica(null, 4), agora: [passo(etapa, 3)] }));
  // a coluna mostra só o que cabe na janela: alta o bastante para os cinco cartões
  await page.setViewportSize({ width: 1272, height: 1600 });
  await cena(page, { quadro: (p) => quadroFalso(p, colunas({ andamento: cartoes })) });
  await page.goto(app.url("/"));
  const formas = new Set<string>();
  for (const [i, etapa] of ETAPAS.entries()) {
    const icone = page.locator(`[data-numero="${601 + i}"] .quadro-desde svg`);
    await expect(icone, etapa).toHaveAttribute("data-passo", etapa);
    await expect(icone, etapa).toHaveAttribute("aria-hidden", "true");
    const caixa = (await icone.boundingBox())!;
    expect([caixa.width, caixa.height], etapa).toEqual([12, 12]);
    formas.add(await icone.evaluate((e) => e.innerHTML));
  }
  expect(formas.size, "cinco formas diferentes").toBe(5);
  // o texto da frase na página não muda: o ícone é só o desenho antes dele
  await page.clock.setFixedTime(new Date(AGORA));
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: { tarefa: { numero: 77, titulo: "Loja Aurora: página", resumo: null, estado: "in_progress", bot: "bot-aurora", criadaEm: iso(600), atualizadaEm: iso(0), despachos: [], execucoes: [], total: metrica(null, 0), revisao: null }, despachos: [], agora: [passo("testando", 3)] } }));
  await page.goto(app.url("/tarefas/77"));
  const frase = page.getByTestId("agora-frase");
  await expect(frase).toHaveText("O código da WORKER Nina está em teste há 3 min.");
  const iconeDaFrase = frase.locator("svg");
  await expect(iconeDaFrase).toHaveAttribute("aria-hidden", "true");
  const caixaDoIcone = (await iconeDaFrase.boundingBox())!;
  expect([caixaDoIcone.width, caixaDoIcone.height]).toEqual([16, 16]);
  await page.unrouteAll({ behavior: "ignoreErrors" });
});
