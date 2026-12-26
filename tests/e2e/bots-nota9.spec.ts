// T-20261226-bots-nota9 (eval_2): a gaveta do bot no navegador, com a resposta de /api/bots inventada.
// Dados inventados: Balcão Aurora, Estoque Sol, Vitrine Parada; Loja Aurora, Padaria Sol.
// Contas à mão:
//   Balcão, 12 sessões de 5 a 60 min (de 5 em 5): mediana (30 + 35) / 2 = 32,5 min = "32 min 30 s"; p90 na posição 9,9 = 50 + 0,9 x 5 = 54,5 min = "54 min 30 s";
//     p99 na posição 10,89 = 55 + 0,89 x 5 = 59,45 min = "59 min 27 s"; maior 60 min = "1 h 00 min"; casos 12.
//   Estoque, 3 sessões de 4, 6 e 8 min: mediana 6 min = "6 min 00 s"; maior "8 min 00 s"; poucos dados (n=3), sem p90.
//   Onde do Balcão: Loja Aurora 3 agentes (3 de 3 = 100%); Padaria Sol 2 (2 de 3); sem projeto 1 (1 de 3).
//   Sessões do Balcão: 17:30Z de 20/12 = "20/12/2026 14:30" (São Paulo, -3 h); 12:00Z de 19/12 = "19/12/2026 09:00", sem duração nem modelo nem custo.
//   Mais sessões: 12 no total, 2 listadas, então "e mais 10".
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
  tarefas: [{ numero: 12, titulo: "Loja Aurora: tarefa 12", estado: "in_progress", despachos: 1 }],
  duracao: medida(12, 1_950_000, 3_270_000, 3_567_000, 3_600_000),
  semFim: 2,
  recentes: [
    { inicio: "2026-12-20T17:30:00.000Z", duracaoMs: 1_950_000, modelo: "claude-opus-5-6", modelos: 3, nanoUsd: 30_000_000_000, semPreco: 0 },
    { inicio: "2026-12-19T12:00:00.000Z", duracaoMs: null, modelo: null, modelos: 0, nanoUsd: null, semPreco: 0 },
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

test("BN-3: os blocos vêm em ordem; as sessões saem com data de São Paulo, duração, modelo e custo, e o que sobra em 'e mais'", async ({ page, start }) => {
  const app = await start();
  await mocka(page);
  await page.goto(app.url("/bots"));
  await botao(page, "Balcão Aurora").click();
  const ordem = await gaveta(page).locator("[data-bloco]").evaluateAll((es) => es.map((e) => e.getAttribute("data-bloco")));
  expect(ordem).toEqual(["modelos", "onde", "como", "ultimas", "tarefas", "semdado"]);
  await expect(bloco(page, "modelos").locator("li b")).toHaveText(["Opus 5.6", "Haiku 5.5", "sem dado"]);
  const sessoes = bloco(page, "ultimas").locator("li[data-sessao]");
  await expect(sessoes).toHaveCount(2);
  await expect(sessoes.nth(0)).toContainText("20/12/2026 14:30");
  await expect(sessoes.nth(0)).toContainText("32 min 30 s");
  await expect(sessoes.nth(0)).toContainText("Opus 5.6 e mais 2");
  await expect(sessoes.nth(0)).toContainText("≈ US$ 30,00");
  // a de 19/12 não tem fim, modelo nem chamada: três "sem dado"
  await expect(sessoes.nth(1)).toContainText("19/12/2026 09:00");
  expect(((await sessoes.nth(1).innerText()).match(/sem dado/g) ?? []).length).toBe(3);
  // 12 no total e 2 listadas
  await expect(bloco(page, "ultimas")).toContainText("e mais 10");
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
  await expect(page.locator(".bots-lista thead th button")).toHaveCount(3);
  const alvos = [botao(page, "Balcão Aurora"), ...(await page.locator(".bots-lista thead th button").all())];
  expect(alvos).toHaveLength(4);
  for (const alvo of alvos) {
    const caixa = (await alvo.boundingBox())!;
    expect(caixa.width).toBeGreaterThanOrEqual(44);
    expect(caixa.height).toBeGreaterThanOrEqual(44);
  }
  await botao(page, "Balcão Aurora").click();
  const fecha = gaveta(page).locator("button.bots-fecha");
  expect(await fecha.innerText()).toContain("Fechar");
  const caixaFecha = (await fecha.boundingBox())!;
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
