// T345 bots-detalhe (eval_2): a gaveta de um bot, só com o que /api/bots traz. Resposta inventada.
// Contas: tokens 1.000 + 500 + 250 = 1.750; custo do bot 40 US$; por modelo 30 e 10 de 40 = 75% e 25%; um modelo sem preço.
//   ferramentas: Bash 40; Busca = Grep 6 + Glob 5 = 11; Leitura 10. A barra é sobre a maior (40).
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { abrirEm } from "./idiomas";

test.use({ viewport: { width: 1248, height: 790 } });
test.describe.configure({ timeout: 60_000 });
expect.configure({ timeout: 15_000 });

const tokens = { input: 1_000, output: 500, cacheRead: 250, cacheWriteShort: 0, cacheWriteLong: 0 };
const chamou = { sessoes: 0, chamadasModelo: 0, tokens: null, nanoUsd: null, semPreco: 0, inferidas: 0 };
const modelo = (nome: string, nanoUsd: number | null) => ({ modelo: nome, chamadas: 1, tokens, nanoUsd, semPreco: nanoUsd === null ? 1 : 0 });
const tarefa = (numero: number, estado: string) => ({ numero, titulo: `Loja Aurora: tarefa ${numero}`, estado, despachos: 1 });
const LINHAS = [
  {
    nome: "Balcão Aurora",
    proprio: { sessoes: 12, chamadasModelo: 3, tokens, nanoUsd: 40_000_000_000, semPreco: 1 },
    chamou,
    modelos: [modelo("claude-opus-5-6", 30_000_000_000), modelo("claude-haiku-5-5", 10_000_000_000), modelo("modelo-inventado", null)],
    ultimaVez: "2026-12-20T17:30:00.000Z",
    onde: [{ projeto: "Loja Aurora", agentes: 3, provados: 2, inferidos: 1 }, { projeto: "Padaria Sol", agentes: 2, provados: 2, inferidos: 0 }],
    ferramentas: [["Bash", 40], ["Read", 10], ["Grep", 6], ["Glob", 5]].map(([nome, chamadas]) => ({ nome, chamadas })),
    tarefas: [tarefa(12, "in_progress"), tarefa(11, "done"), tarefa(10, "done")],
    // os campos novos (T-20261226-bots-nota9): a gaveta lê todos, mesmo nos testes antigos
    duracao: null,
    semFim: 0,
    semProjeto: 0,
    recentes: [],
  },
  { nome: "Vitrine Parada", proprio: { sessoes: 0, chamadasModelo: 0, tokens: null, nanoUsd: null, semPreco: 0 }, chamou, modelos: [], ultimaVez: null, onde: [], ferramentas: [], tarefas: [], duracao: null, semFim: 0, semProjeto: 0, recentes: [] },
];
const RESPOSTA = { linhas: LINHAS, total: { proprio: LINHAS[0]!.proprio, chamou }, orcaLido: true };
const mocka = (page: Page) => page.route("**/api/bots?*", (r) => r.fulfill({ json: RESPOSTA }));
const botao = (page: Page, nome: string) => page.locator(`.bots-lista tr[data-bot="${nome}"] th button`);
const gaveta = (page: Page) => page.locator("dialog.bots-gaveta");
const bloco = (page: Page, nome: string) => gaveta(page).locator(`[data-bloco="${nome}"]`);
const numero = (page: Page, nome: string) => gaveta(page).locator(`[data-numero="${nome}"] dd`);

test("BD-1: o nome abre a gaveta de 560 px com os números e os blocos; Esc fecha e o foco volta", async ({ page, start }) => {
  const app = await start();
  await mocka(page);
  await page.goto(app.url("/bots"));
  await botao(page, "Balcão Aurora").click();
  await expect(gaveta(page)).toBeVisible();
  expect((await gaveta(page).boundingBox())!.width).toBe(560);
  await expect(gaveta(page).getByRole("heading", { level: 2 })).toHaveText("Balcão Aurora");
  await expect(numero(page, "sessoes")).toHaveText("12");
  await expect(numero(page, "tokens")).toHaveText("1.750");
  await expect(numero(page, "custo")).toContainText("≈ US$ 40,00");
  await expect(numero(page, "ultima")).toHaveText("20/12 14:30");

  const modelos = bloco(page, "modelos").locator("li");
  await expect(modelos).toHaveCount(3);
  for (const texto of ["Opus 5.6", "1.750", "≈ US$ 30,00", "75%"]) await expect(modelos.nth(0)).toContainText(texto);
  await expect(modelos.nth(1)).toContainText("25%");
  await expect(modelos.nth(2)).toContainText("sem dado");
  await expect(modelos.nth(2).locator(".bots-barra")).toHaveCount(0);
  const barra = (await modelos.nth(0).locator(".bots-barra").boundingBox())!;
  const metade = (await modelos.nth(1).locator(".bots-barra > i").boundingBox())!;
  expect(barra.height).toBe(6);
  expect(metade.width / barra.width).toBeCloseTo(0.25, 1);

  const onde = bloco(page, "onde").locator("li");
  await expect(onde).toHaveCount(2);
  for (const texto of ["Loja Aurora", "3", "1 deduzido"]) await expect(onde.nth(0)).toContainText(texto);
  await expect(onde.nth(1)).not.toContainText("deduzido");
  const como = bloco(page, "como").locator("li");
  await expect(como).toHaveText([/Bash\s*40/, /Busca\s*11/, /Leitura\s*10/]);
  expect((await como.nth(0).locator(".bots-barra").boundingBox())!.height).toBe(6);
  const tarefas = bloco(page, "tarefas");
  await expect(tarefas.locator('[data-estado="in_progress"] h4')).toHaveText("Em andamento 1");
  await expect(tarefas.locator('[data-estado="done"] h4')).toHaveText("Concluída 2");
  await expect(tarefas.getByRole("link", { name: /tarefa 12/ })).toHaveAttribute("href", "/tarefas/12");

  await page.keyboard.press("Escape");
  await expect(gaveta(page)).toBeHidden();
  await expect(botao(page, "Balcão Aurora")).toBeFocused();
});

test("BD-2: a 390 px a gaveta ocupa a tela, sem rolar de lado; bot sem nada diz no data; Fechar devolve o foco", async ({ browser, start }) => {
  const app = await start();
  const page = await abrirEm(browser, app.url("/ingestao"), "en", { viewport: { width: 390, height: 800 } });
  await mocka(page);
  await page.goto(app.url("/bots"));
  await botao(page, "Vitrine Parada").click();
  const caixa = (await gaveta(page).boundingBox())!;
  expect([caixa.x, caixa.width, caixa.height]).toEqual([0, 390, 800]);
  for (const n of ["sessoes", "tokens", "custo", "ultima"]) await expect(numero(page, n)).toHaveText("no data");
  await expect(gaveta(page).locator("[data-duracao]")).toContainText("no session with start and end");
  for (const b of ["modelos", "onde", "como", "ultimas", "tarefas"]) await expect(bloco(page, b)).toContainText("no data");
  // sem lacuna, o bloco "Sem dado" não aparece (T-20261226-bots-nota9)
  await expect(gaveta(page).locator('details[data-bloco="semdado"]')).toHaveCount(0);
  await gaveta(page).locator("button.bots-fecha").click();
  await expect(gaveta(page)).toBeHidden();
  await expect(botao(page, "Vitrine Parada")).toBeFocused();
  await botao(page, "Balcão Aurora").click();
  await expect(bloco(page, "onde")).toContainText("1 deduced");
  expect(await gaveta(page).evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
});
