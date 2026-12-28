// T-20261226-bots-nota9 e T-20261222-bots-nota9-b (eval_2): a gaveta do bot no navegador, com a resposta de /api/bots inventada.
// Dados inventados: Balcão Aurora, Estoque Sol, Vitrine Parada; Loja Aurora, Padaria Sol.
// Contas à mão:
//   Balcão, 12 sessões de 5 a 60 min (de 5 em 5): mediana (30 + 35) / 2 = 32,5 min = "32 min 30 s"; p90 na posição 9,9 = 50 + 0,9 x 5 = 54,5 min = "54 min 30 s";
//     p99 na posição 10,89 = 55 + 0,89 x 5 = 59,45 min = "59 min 27 s"; maior 60 min = "1 h 00 min"; casos 12.
//   Estoque, 3 sessões de 4, 6 e 8 min: mediana 6 min = "6 min 00 s"; maior "8 min 00 s"; poucos dados (n=3), sem p90.
//   Onde do Balcão: Loja Aurora 3 agentes (3 de 3 = 100%); Padaria Sol 2 (2 de 3); sem projeto 1 (1 de 3).
//   Por modelo do Balcão: opus 30 e haiku 10 de 40 = 75% e 25% do custo.
//   Sessões do Balcão: 12 no total, todas devolvidas; a tela mostra 10 (12 - 10 = "e mais 2").
//     17:30Z de 20/12 = "20/12/2026 14:30" (São Paulo, -3 h); 12:00Z de 19/12 = "19/12/2026 09:00", sem duração nem modelo nem custo.
//   Tarefas do Balcão: 12 concluídas (1 a 12) e 1 em andamento (13), a em andamento vem por último no mock e primeiro na tela.
//   Sem dado do Balcão: 1 chamada sem preço; 2 sessões sem hora de fim; 1 agente sem projeto; 1 chamada sem nome de modelo = 4.
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./app";
import { abrirEm } from "./idiomas";

test.use({ viewport: { width: 1248, height: 790 } });
test.describe.configure({ timeout: 60_000 });
expect.configure({ timeout: 15_000 });

const tokens = { input: 1_000, output: 500, cacheRead: 250, cacheWriteShort: 0, cacheWriteLong: 0 };
const chamou = { sessoes: 0, chamadasModelo: 0, tokens: null, nanoUsd: null, semPreco: 0, inferidas: 0 };
const modelo = (nome: string | null, nanoUsd: number | null) => ({ modelo: nome, chamadas: 1, tokens, nanoUsd, semPreco: nanoUsd === null ? 1 : 0 });
const medida = (casos: number, mediana: number, p90: number | null, p99: number | null, maior: number) => ({ casos, mediana, p90, p99, maior });
const tarefa = (numero: number, estado: string) => ({ numero, titulo: `Loja Aurora: tarefa ${numero}`, estado, despachos: 1 });
const DIA = 86_400_000;

const BALCAO = {
  nome: "Balcão Aurora",
  proprio: { sessoes: 12, chamadasModelo: 3, tokens, nanoUsd: 40_000_000_000, semPreco: 1 },
  chamou,
  // por modelo: o de maior custo primeiro, o sem preço por último
  modelos: [modelo("claude-opus-5-6", 30_000_000_000), modelo("claude-haiku-5-5", 10_000_000_000), modelo(null, null)],
  ultimaVez: "2026-12-20T17:30:00.000Z",
  onde: [
    { projeto: "Loja Aurora", agentes: 3, provados: 2, inferidos: 1 },
    { projeto: "Padaria Sol", agentes: 2, provados: 2, inferidos: 0 },
  ],
  semProjeto: 1,
  ferramentas: [{ nome: "Bash", chamadas: 40 }, { nome: "Read", chamadas: 10 }],
  // as concluídas primeiro no mock; a tela põe "Em andamento" no alto
  // T-20261222-bots-nota9-d: todas as situações no mock, fora da ordem da tela (a tela põe Em andamento, Esperando, Planejada, Concluída, Cancelada)
  tarefas: [
    ...Array.from({ length: 12 }, (_, i) => tarefa(i + 1, "done")),
    ...Array.from({ length: 12 }, (_, i) => tarefa(16 + i, "canceled")),
    tarefa(15, "planned"),
    tarefa(14, "needs_you"),
    tarefa(13, "in_progress"),
  ],
  duracao: medida(12, 1_950_000, 3_270_000, 3_567_000, 3_600_000),
  semFim: 2,
  // as 12 sessões do período, a mais nova primeiro; a tela mostra 10
  recentes: [
    { inicio: "2026-12-20T17:30:00.000Z", duracaoMs: 1_950_000, modelo: "claude-opus-5-6", modelos: 3, nanoUsd: 30_000_000_000, semPreco: 0 },
    { inicio: "2026-12-19T12:00:00.000Z", duracaoMs: null, modelo: null, modelos: 0, nanoUsd: null, semPreco: 0 },
    ...Array.from({ length: 10 }, (_, i) => ({
      inicio: new Date(Date.UTC(2026, 11, 18, 12) - i * DIA).toISOString(),
      duracaoMs: 600_000,
      modelo: "claude-haiku-5-5",
      modelos: 1,
      // a de 18/12 custa 9.458.230 nano (0,00945823 US$): a lista inteira pede quatro casas
      nanoUsd: i === 0 ? 9_458_230 : 1_000_000_000,
      semPreco: 0,
    })),
  ],
};
const ESTOQUE = {
  nome: "Estoque Sol",
  proprio: { sessoes: 3, chamadasModelo: 3, tokens, nanoUsd: 5_000_000_000, semPreco: 0 },
  chamou,
  modelos: [modelo("claude-haiku-5-5", 5_000_000_000)],
  ultimaVez: "2026-12-19T12:00:00.000Z",
  onde: [],
  semProjeto: 0,
  ferramentas: [],
  tarefas: [],
  duracao: medida(3, 360_000, null, null, 480_000),
  semFim: 0,
  recentes: [],
};
const VITRINE = {
  nome: "Vitrine Parada",
  proprio: { sessoes: 0, chamadasModelo: 0, tokens: null, nanoUsd: null, semPreco: 0 },
  chamou,
  modelos: [],
  ultimaVez: null,
  onde: [],
  semProjeto: 0,
  ferramentas: [],
  tarefas: [],
  duracao: null,
  semFim: 0,
  recentes: [],
};
const RESPOSTA = { linhas: [BALCAO, ESTOQUE, VITRINE], total: { proprio: BALCAO.proprio, chamou }, orcaLido: true };

// T-20261222-bots-nota9-e: números grandes (13 caracteres de tokens e US$ 1.865,45) para provar que nada se sobrepõe.
// Tokens: 2.000.000.000 + 500.000.000 + 296.369.355 = 2.796.369.355 (a conta é a soma dos cinco campos).
const TOKENS_GRANDES = { input: 2_000_000_000, output: 500_000_000, cacheRead: 296_369_355, cacheWriteShort: 0, cacheWriteLong: 0 };
const DEPOSITO = {
  nome: "Depósito Aurora",
  proprio: { sessoes: 3, chamadasModelo: 3, tokens: TOKENS_GRANDES, nanoUsd: 2_765_450_000_000, semPreco: 0 },
  chamou,
  modelos: [
    { modelo: "claude-opus-5-6", chamadas: 1, tokens: TOKENS_GRANDES, nanoUsd: 1_865_450_000_000, semPreco: 0 },
    { modelo: "claude-haiku-5-5", chamadas: 1, tokens: { input: 1_000_000_000, output: 234_567_890, cacheRead: 0, cacheWriteShort: 0, cacheWriteLong: 0 }, nanoUsd: 900_000_000_000, semPreco: 0 },
    modelo(null, null),
  ],
  ultimaVez: "2026-12-20T17:30:00.000Z",
  onde: [],
  semProjeto: 0,
  ferramentas: [],
  tarefas: [],
  duracao: null,
  semFim: 0,
  recentes: [
    { inicio: "2026-12-20T17:30:00.000Z", duracaoMs: 1_950_000, modelo: "claude-opus-5-6", modelos: 1, nanoUsd: 1_865_450_000_000, semPreco: 0 },
    { inicio: "2026-12-19T12:00:00.000Z", duracaoMs: null, modelo: null, modelos: 0, nanoUsd: null, semPreco: 0 },
    { inicio: "2026-12-18T12:00:00.000Z", duracaoMs: 600_000, modelo: "claude-haiku-5-5", modelos: 1, nanoUsd: 900_000_000_000, semPreco: 0 },
  ],
};
const RESPOSTA_GRANDE = { linhas: [DEPOSITO], total: { proprio: DEPOSITO.proprio, chamou }, orcaLido: true };

const mocka = (page: Page) => page.route("**/api/bots?*", (r) => r.fulfill({ json: RESPOSTA }));
const botao = (page: Page, nome: string) => page.locator(`.bots-lista tr[data-bot="${nome}"] th button`);
const gaveta = (page: Page) => page.locator("dialog.bots-gaveta");
const bloco = (page: Page, nome: string) => gaveta(page).locator(`[data-bloco="${nome}"]`);
/** Tamanho visível da barra e quanto dela está preenchido (razão), de uma linha. */
const proporcao = async (li: Locator) => {
  const barra = (await li.locator(".bots-barra").boundingBox())!;
  const cheia = (await li.locator(".bots-barra > i").boundingBox())!;
  return { altura: barra.height, razao: cheia.width / barra.width };
};
/** Quantas linhas de texto o elemento ocupa: os topos distintos dos retângulos do texto dele. */
const linhasDe = (el: Locator) =>
  el.evaluate((e) => {
    const faixa = document.createRange();
    faixa.selectNodeContents(e);
    return new Set([...faixa.getClientRects()].map((r) => Math.round(r.top))).size;
  });
/** Um alvo de toque: espera aparecer, desce até ele e mede. */
const alvo = async (el: Locator) => {
  await expect(el).toBeVisible();
  await el.scrollIntoViewIfNeeded();
  return (await el.boundingBox())!;
};

test("BN-1: a duração traz mediana, p90 e p99 com os casos; com 3 casos, mediana, maior e 'poucos dados'; sem sessão, 'sem dado' explicado", async ({ page, start }) => {
  const app = await start();
  await mocka(page);
  await page.goto(app.url("/bots"));
  await botao(page, "Balcão Aurora").click();
  await expect(gaveta(page).locator("p[data-duracao]")).toContainText("mediana 32 min 30 s · p90 54 min 30 s · p99 59 min 27 s · 12 casos");
  await page.keyboard.press("Escape");
  await botao(page, "Estoque Sol").click();
  await expect(gaveta(page).locator("p[data-duracao]")).toContainText("mediana 6 min 00 s · maior 8 min 00 s · poucos dados (n=3)");
  await expect(gaveta(page).locator("p[data-duracao]")).not.toContainText("p90");
  await page.keyboard.press("Escape");
  await botao(page, "Vitrine Parada").click();
  await expect(gaveta(page).locator("p[data-duracao]")).toContainText("sem dado: nenhuma sessão com início e fim");
});

test("BN-2: o Onde tem barra de 6 px com o valor escrito; agente sem projeto vira 'deduzido' hachurado", async ({ page, start }) => {
  const app = await start();
  await mocka(page);
  await page.goto(app.url("/bots"));
  await botao(page, "Balcão Aurora").click();
  const linhas = bloco(page, "onde").locator("li");
  await expect(linhas).toHaveCount(3);
  await expect(linhas.nth(0)).toContainText("Loja Aurora");
  await expect(linhas.nth(0)).toContainText("3 agentes");
  await expect(linhas.nth(1)).toContainText("2 agentes");
  const sem = bloco(page, "onde").locator("li[data-sem-projeto]");
  await expect(sem).toHaveCount(1);
  await expect(sem).toContainText("deduzido");
  await expect(sem).toContainText("1 agente");
  // a barra de cada linha é a mesma de 6 px; a largura é agentes sobre a maior (3): 3/3, 2/3 e 1/3
  const [um, dois, tres] = [await proporcao(linhas.nth(0)), await proporcao(linhas.nth(1)), await proporcao(sem)];
  expect([um.altura, dois.altura, tres.altura]).toEqual([6, 6, 6]);
  expect(um.razao).toBeCloseTo(1, 1);
  expect(dois.razao).toBeCloseTo(2 / 3, 1);
  expect(tres.razao).toBeCloseTo(1 / 3, 1);
  // hachura com tokens do tema, não cor fixa
  expect(await sem.locator(".bots-barra > i").evaluate((e) => getComputedStyle(e).backgroundImage)).toContain("repeating-linear-gradient");
});

test("BN-3: os blocos vêm em ordem; as sessões saem com data de São Paulo, duração, modelo e custo; 'e mais 2' mostra as outras", async ({ page, start }) => {
  const app = await start();
  await mocka(page);
  await page.goto(app.url("/bots"));
  await botao(page, "Balcão Aurora").click();
  const ordem = await gaveta(page).locator("[data-bloco]").evaluateAll((es) => es.map((e) => e.getAttribute("data-bloco")));
  expect(ordem).toEqual(["modelos", "onde", "como", "ultimas", "tarefas", "semdado"]);
  await expect(bloco(page, "modelos").locator("li b")).toHaveText(["Opus 5.6", "Haiku 5.5", "sem dado"]);
  const sessoes = bloco(page, "ultimas").locator("li[data-sessao]");
  // a tela mostra 10 das 12
  await expect(sessoes).toHaveCount(10);
  await expect(sessoes.nth(0)).toContainText("20/12/2026 14:30");
  await expect(sessoes.nth(0)).toContainText("32 min 30 s");
  await expect(sessoes.nth(0)).toContainText("Opus 5.6 e mais 2");
  await expect(sessoes.nth(0)).toContainText("≈ US$ 30,00");
  // a de 19/12 não tem fim, modelo nem chamada: três "sem dado"
  await expect(sessoes.nth(1)).toContainText("19/12/2026 09:00");
  expect(((await sessoes.nth(1).innerText()).match(/sem dado/g) ?? []).length).toBe(3);
  // o botão "Ver mais (2)" mostra as outras e some
  const mais = bloco(page, "ultimas").getByRole("button", { name: "Ver mais (2)" });
  await alvo(mais);
  await mais.click();
  await expect(sessoes).toHaveCount(12);
  await expect(mais).toHaveCount(0);
});

test("BN-4: em inglês a data sai mm/dd/aaaa e a duração sai com a mediana e o p90 em inglês", async ({ browser, start }) => {
  const app = await start();
  const page = await abrirEm(browser, app.url("/ingestao"), "en");
  await mocka(page);
  await page.goto(app.url("/bots"));
  await botao(page, "Balcão Aurora").click();
  await expect(gaveta(page).locator("p[data-duracao]")).toContainText("median 32 min 30 s · p90 54 min 30 s · p99 59 min 27 s · 12 cases");
  await expect(bloco(page, "ultimas").locator("li[data-sessao]").first()).toContainText("12/20/2026 14:30");
  await page.context().close();
});

test("BN-5: o Sem dado fica recolhido, no fim, e diz cada lacuna e quantas são; sem lacuna, o bloco não aparece", async ({ page, start }) => {
  const app = await start();
  await mocka(page);
  await page.goto(app.url("/bots"));
  await botao(page, "Balcão Aurora").click();
  const sem = gaveta(page).locator('details[data-bloco="semdado"]');
  await expect(sem).toBeVisible();
  await expect(sem.locator("summary")).toHaveText("Sem dado (4)");
  expect(await sem.evaluate((d) => (d as HTMLDetailsElement).open)).toBe(false);
  await sem.locator("summary").click();
  await expect(sem.locator("li")).toHaveText(["1 chamada sem preço", "2 sessões sem hora de fim", "1 agente sem projeto declarado", "1 chamada sem nome de modelo"]);
  await page.keyboard.press("Escape");
  await botao(page, "Estoque Sol").click();
  await expect(gaveta(page)).toBeVisible();
  await expect(gaveta(page).locator('details[data-bloco="semdado"]')).toHaveCount(0);
});

test("BN-6: a 390 px, o nome, os três botões de ordem e o Fechar têm 44 px; Fechar leva o texto à vista; Esc fecha e devolve o foco", async ({ browser, start }) => {
  const app = await start();
  const page = await abrirEm(browser, app.url("/ingestao"), "pt", { viewport: { width: 390, height: 800 } });
  await mocka(page);
  await page.goto(app.url("/bots"));
  const ordens = page.locator(".bots-lista thead th button");
  await expect(ordens).toHaveCount(3);
  const alvos = [botao(page, "Balcão Aurora"), ...(await ordens.all())];
  expect(alvos).toHaveLength(4);
  for (const a of alvos) {
    const caixa = await alvo(a);
    expect(caixa.width).toBeGreaterThanOrEqual(44);
    expect(caixa.height).toBeGreaterThanOrEqual(44);
  }
  await botao(page, "Balcão Aurora").click();
  const fecha = gaveta(page).locator("button.bots-fecha");
  expect(await fecha.innerText()).toContain("Fechar");
  const caixaFecha = await alvo(fecha);
  expect(caixaFecha.width).toBeGreaterThanOrEqual(44);
  expect(caixaFecha.height).toBeGreaterThanOrEqual(44);
  const caixa = (await gaveta(page).boundingBox())!;
  expect([caixa.x, caixa.width, caixa.height]).toEqual([0, 390, 800]);
  expect(await gaveta(page).evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
  await page.keyboard.press("Escape");
  await expect(gaveta(page)).toBeHidden();
  await expect(botao(page, "Balcão Aurora")).toBeFocused();
  await page.context().close();
});

test("BN-7: o nome e o Fechar ficam no alto da gaveta ao rolar, a 1248 e a 390 px", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, altura] of [[1248, 790], [390, 800]] as const) {
    const page = await abrirEm(browser, app.url("/ingestao"), "pt", { viewport: { width: largura, height: altura } });
    await mocka(page);
    await page.goto(app.url("/bots"));
    await botao(page, "Balcão Aurora").click();
    const d = gaveta(page);
    await expect(bloco(page, "tarefas").locator("h4").first()).toBeAttached();
    expect(await d.evaluate((e) => e.scrollHeight > e.clientHeight), `${largura}: a gaveta rola`).toBe(true);
    await d.evaluate((e) => {
      e.scrollTop = e.scrollHeight;
    });
    const topo = (await d.boundingBox())!;
    const cabecalho = (await d.locator("header").boundingBox())!;
    expect(cabecalho.y - topo.y, `${largura}: o cabeçalho cola no alto`).toBeLessThanOrEqual(1);
    await expect(d.locator("button.bots-fecha")).toBeInViewport();
    await expect(d.getByRole("heading", { level: 2 })).toBeInViewport();
    await page.context().close();
  }
});

test("BN-8: as situações vêm em ordem (Em andamento, Esperando, Planejada, Concluída, Cancelada); Concluída e Cancelada mostram 10 e 'Ver mais' mostra as outras", async ({ page, start }) => {
  const app = await start();
  await mocka(page);
  await page.goto(app.url("/bots"));
  await botao(page, "Balcão Aurora").click();
  const grupos = bloco(page, "tarefas").locator("[data-estado]");
  await expect(grupos).toHaveCount(5);
  const ordem = await grupos.evaluateAll((es) => es.map((e) => e.getAttribute("data-estado")));
  expect(ordem).toEqual(["in_progress", "needs_you", "planned", "done", "canceled"]);
  for (const [estado, total] of [
    ["done", 12],
    ["canceled", 12],
  ] as const) {
    const grupo = bloco(page, "tarefas").locator(`[data-estado="${estado}"]`);
    await expect(grupo.locator("li")).toHaveCount(10);
    const ver = grupo.getByRole("button", { name: "Ver mais (2)" });
    await expect(ver).toBeVisible();
    await ver.click();
    await expect(grupo.locator("li")).toHaveCount(total);
    await expect(ver).toHaveCount(0);
  }
});

test("BN-12: o custo da sessão sai com as casas certas, sem ruído, numa linha; o rótulo do alto é Custo", async ({ page, start }) => {
  const app = await start();
  await mocka(page);
  await page.goto(app.url("/bots"));
  await botao(page, "Balcão Aurora").click();
  await expect(gaveta(page).locator('[data-numero="custo"] dt')).toHaveText("Custo");
  const sessoes = bloco(page, "ultimas").locator("li[data-sessao]");
  await expect(sessoes).toHaveCount(10);
  // a terceira sessão custa 9.458.230 nano: 0,00945823 US$, que sai com quatro casas, como "≈ US$ 0,0095"
  const custo = sessoes.nth(2).locator('[data-col="custo"]');
  await expect(custo).toHaveText("≈ US$ 0,0095");
  expect(await custo.evaluate((e) => e.textContent ?? "")).not.toMatch(/,\d{5,}/);
  expect(await linhasDe(custo)).toBe(1);
});

test("BN-13: a 390 px, Tokens N fica numa linha, a data da sessão não quebra no meio e o custo também; nada rola de lado", async ({ browser, start }) => {
  const app = await start();
  const page = await abrirEm(browser, app.url("/ingestao"), "pt", { viewport: { width: 390, height: 800 } });
  await mocka(page);
  await page.goto(app.url("/bots"));
  await botao(page, "Balcão Aurora").click();
  const modelos = bloco(page, "modelos").locator("li");
  await expect(modelos).toHaveCount(3);
  const tokens = modelos.nth(0).locator('[data-col="tokens"]');
  await expect(tokens).toBeVisible();
  expect(await tokens.evaluate((e) => getComputedStyle(e).whiteSpace)).toBe("nowrap");
  expect(await linhasDe(tokens)).toBe(1);
  const sessoes = bloco(page, "ultimas").locator("li[data-sessao]");
  await expect(sessoes).toHaveCount(10);
  const data = sessoes.nth(0).locator('[data-col="inicio"]');
  await expect(data).toHaveText("20/12/2026 14:30");
  expect(await linhasDe(data)).toBe(1);
  expect(await linhasDe(sessoes.nth(2).locator('[data-col="custo"]'))).toBe(1);
  expect(await gaveta(page).evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
  await page.context().close();
});

test("BN-9: a 390 px, 'Ver mais' e 'e mais 2' têm 44 px e nada rola de lado", async ({ browser, start }) => {
  const app = await start();
  const page = await abrirEm(browser, app.url("/ingestao"), "pt", { viewport: { width: 390, height: 800 } });
  await mocka(page);
  await page.goto(app.url("/bots"));
  await botao(page, "Balcão Aurora").click();
  const ver = bloco(page, "tarefas").locator('[data-estado="done"]').getByRole("button", { name: "Ver mais (2)" });
  const mais = bloco(page, "ultimas").getByRole("button", { name: "Ver mais (2)" });
  for (const b of [ver, mais]) {
    const caixa = await alvo(b);
    expect(caixa.width).toBeGreaterThanOrEqual(44);
    expect(caixa.height).toBeGreaterThanOrEqual(44);
  }
  expect(await gaveta(page).evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
  await page.context().close();
});

test("BN-10: Por modelo diz 'do custo'; o título de Onde e de Como diz que a barra é relativa ao maior; o de Por modelo, que é parte do custo", async ({ page, start }) => {
  const app = await start();
  await mocka(page);
  await page.goto(app.url("/bots"));
  await botao(page, "Balcão Aurora").click();
  const modelos = bloco(page, "modelos").locator("li");
  await expect(modelos.nth(0)).toContainText("75% do custo");
  await expect(modelos.nth(1)).toContainText("25% do custo");
  await expect(bloco(page, "modelos").locator("h3")).toContainText("barra é parte do custo do bot");
  await expect(bloco(page, "onde").locator("h3")).toContainText("barra relativa ao maior");
  await expect(bloco(page, "como").locator("h3")).toContainText("barra relativa ao maior");
});

test("BN-11: sessões e modelos em colunas fixas, com o rótulo Início e números alinhados", async ({ page, start }) => {
  const app = await start();
  await mocka(page);
  await page.goto(app.url("/bots"));
  await botao(page, "Balcão Aurora").click();
  const cabecalho = bloco(page, "ultimas").locator('[data-cabecalho="sessoes"]');
  await expect(cabecalho).toContainText("Início");
  await expect(cabecalho).toContainText("Duração");
  await expect(cabecalho).toContainText("Modelo");
  await expect(cabecalho).toContainText("Custo");
  const sessoes = bloco(page, "ultimas").locator("li[data-sessao]");
  await expect(sessoes).toHaveCount(10);
  // a duração começa no mesmo x em todas as linhas, e o custo termina no mesmo x
  const inicios = await sessoes.evaluateAll((lis) => lis.map((li) => Math.round(li.querySelector('[data-col="duracao"]')!.getBoundingClientRect().left)));
  expect(new Set(inicios).size).toBe(1);
  const fins = await sessoes.evaluateAll((lis) => lis.map((li) => Math.round(li.querySelector('[data-col="custo"]')!.getBoundingClientRect().right)));
  expect(new Set(fins).size).toBe(1);
  expect(await sessoes.first().locator('[data-col="custo"]').evaluate((e) => getComputedStyle(e).fontVariantNumeric)).toContain("tabular-nums");
  // o mesmo nos modelos: o custo termina no mesmo x
  const modelos = bloco(page, "modelos").locator("li");
  await expect(modelos).toHaveCount(3);
  const fimModelos = await modelos.evaluateAll((lis) => lis.map((li) => Math.round(li.querySelector('[data-col="custo"]')!.getBoundingClientRect().right)));
  expect(new Set(fimModelos).size).toBe(1);
});

/** Dentro de uma linha: os textos de colunas diferentes não se cruzam e, quando dividem a mesma linha, têm 8 px de folga. Roda na página; sem referência a outro helper. */
const conflitos = (li: Element): string[] => {
  const colunas = [...li.querySelectorAll("[data-col]")].map((col) => {
    const faixa = document.createRange();
    faixa.selectNodeContents(col);
    return { nome: col.getAttribute("data-col") ?? "", caixas: [...faixa.getClientRects()].filter((r) => r.width > 0 && r.height > 0) };
  });
  const problemas: string[] = [];
  for (let i = 0; i < colunas.length; i++)
    for (let j = i + 1; j < colunas.length; j++)
      for (const a of colunas[i]!.caixas)
        for (const b of colunas[j]!.caixas) {
          const mesmaLinha = a.top < b.bottom && b.top < a.bottom;
          const cruza = mesmaLinha && a.left < b.right && b.left < a.right;
          const folga = a.left <= b.left ? b.left - a.right : a.left - b.right;
          if (cruza || (mesmaLinha && folga < 8)) problemas.push(`${colunas[i]!.nome} x ${colunas[j]!.nome}`);
        }
  return problemas;
};

test("BN-14: em Por modelo e nas sessões, nenhum texto de coluna se cruza com outro e a folga na mesma linha é de 8 px, a 390, 984, 1248 e 1272 px; nada rola de lado", async ({ browser, start }) => {
  const app = await start();
  for (const largura of [390, 984, 1248, 1272]) {
    const page = await abrirEm(browser, app.url("/ingestao"), "pt", { viewport: { width: largura, height: 800 } });
    await page.route("**/api/bots?*", (r) => r.fulfill({ json: RESPOSTA_GRANDE }));
    await page.goto(app.url("/bots"));
    await botao(page, "Depósito Aurora").click();
    const modelos = bloco(page, "modelos").locator("li");
    await expect(modelos).toHaveCount(3);
    await expect(modelos.nth(0).locator('[data-col="tokens"]')).toContainText("2.796.369.355");
    await expect(modelos.nth(0).locator('[data-col="custo"]')).toContainText("1.865,45");
    const sessoes = bloco(page, "ultimas").locator("li[data-sessao]");
    await expect(sessoes).toHaveCount(3);
    // cada linha das duas listas: sem cruzamento e com 8 px de folga na mesma linha
    expect(await Promise.all((await modelos.all()).map((li) => li.evaluate(conflitos))), `${largura}: Por modelo`).toEqual([[], [], []]);
    expect(await Promise.all((await sessoes.all()).map((li) => li.evaluate(conflitos))), `${largura}: sessões`).toEqual([[], [], []]);
    // a coluna do custo termina no mesmo x em todas as linhas de Por modelo
    const fins = await modelos.evaluateAll((lis) => lis.map((li) => Math.round(li.querySelector('[data-col="custo"]')!.getBoundingClientRect().right)));
    expect(new Set(fins).size, `${largura}: custo alinhado`).toBe(1);
    expect(await gaveta(page).evaluate((d) => d.scrollWidth - d.clientWidth), `${largura}: rola de lado`).toBeLessThanOrEqual(0);
    await page.context().close();
  }
});

test("BN-15: uma linha separa o cabeçalho fixo da lista de números, na cor da borda do tema, a 1248 e a 390 px", async ({ browser, start }) => {
  const app = await start();
  for (const largura of [1248, 390]) {
    const page = await abrirEm(browser, app.url("/ingestao"), "pt", { viewport: { width: largura, height: 800 } });
    await mocka(page);
    await page.goto(app.url("/bots"));
    await botao(page, "Balcão Aurora").click();
    const linha = bloco(page, "tarefas").locator("li").first();
    await expect(linha).toBeAttached();
    const borda = await gaveta(page).locator("header").evaluate((h) => {
      const s = getComputedStyle(h);
      return { largura: s.borderBottomWidth, estilo: s.borderBottomStyle, cor: s.borderBottomColor };
    });
    // a cor vem do mesmo token que o filete das linhas: a mesma cor computada
    const corDaLinha = await linha.evaluate((li) => getComputedStyle(li).borderTopColor);
    expect(borda, `${largura}: linha na base do cabeçalho`).toEqual({ largura: "1px", estilo: "solid", cor: corDaLinha });
    await page.context().close();
  }
});

test("BN-16: a 390 px, a linha de tarefa de uma linha fica centrada na vertical no seu link de 44 px", async ({ browser, start }) => {
  const app = await start();
  const page = await abrirEm(browser, app.url("/ingestao"), "pt", { viewport: { width: 390, height: 800 } });
  await mocka(page);
  await page.goto(app.url("/bots"));
  await botao(page, "Balcão Aurora").click();
  const link = bloco(page, "tarefas").locator('[data-estado="in_progress"] a');
  const caixa = await alvo(link);
  expect(caixa.height).toBeGreaterThanOrEqual(44);
  const medida = await link.evaluate((a) => {
    const faixa = document.createRange();
    faixa.selectNodeContents(a);
    const textos = [...faixa.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    const caixaLink = a.getBoundingClientRect();
    return {
      linhas: new Set(textos.map((r) => Math.round(r.top))).size,
      textoNoMeio: (Math.min(...textos.map((r) => r.top)) + Math.max(...textos.map((r) => r.bottom))) / 2,
      linkNoMeio: (caixaLink.top + caixaLink.bottom) / 2,
    };
  });
  expect(medida.linhas).toBe(1);
  expect(Math.abs(medida.textoNoMeio - medida.linkNoMeio)).toBeLessThanOrEqual(1);
  await page.context().close();
});
