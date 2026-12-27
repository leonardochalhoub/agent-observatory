// Datas em colunas (folha datas-em-colunas): em /tarefas e na página da factory, dia em cima e hora embaixo, três colunas que não se tocam,
// alinhadas de cartão para cartão, e o cartão não estoura em 390, 984 e 1272 px. Dados INVENTADOS ("Loja Aurora"), por rotas mockadas.
import type { Locator } from "@playwright/test";
import { expect, test } from "./app";

const AGORA_2026 = Date.parse("2026-12-22T22:00:00Z");
const LARGURAS = [390, 984, 1272];
const marcos = (over: Record<string, string | null> = {}) => ({ pedida: null, comecou: null, esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: null, cancelada: null, ...over });
const semTotal = { tokens: { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 0 }, nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 };

async function caixa(loc: Locator) {
  const b = await loc.boundingBox();
  if (!b) throw new Error("sem caixa");
  return { x: b.x, y: b.y, right: b.x + b.width, bottom: b.y + b.height };
}

/** As três colunas de um cartão: uma depois da outra com vão de 4 px, na mesma linha, dentro do cartão; dia acima da hora quando há hora. */
async function confereColunas(cartao: Locator, colunas: Locator[]): Promise<number[]> {
  const ids = await Promise.all(colunas.map((coluna) => coluna.getAttribute("data-testid")));
  const { caixas, dentro } = await cartao.evaluate(async (el, ids) => {
    await document.fonts.ready;
    const caixas = ids.map((id) => {
      const coluna = el.querySelector(`[data-testid="${id}"]`);
      if (!coluna) throw new Error(`Coluna ausente: ${id}`);
      return coluna.getBoundingClientRect().toJSON() as { x: number; y: number; right: number };
    });
    return { caixas, dentro: { right: el.getBoundingClientRect().right } };
  }, ids);
  expect(caixas[0].right + 4).toBeLessThanOrEqual(caixas[1].x);
  expect(caixas[1].right + 4).toBeLessThanOrEqual(caixas[2].x);
  for (const c of caixas) expect(Math.abs(c.y - caixas[0].y)).toBeLessThanOrEqual(1);
  expect(caixas[2].right).toBeLessThanOrEqual(dentro.right);
  expect(await cartao.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  for (const col of colunas) {
    const dia = col.locator(".d-dia");
    const hora = col.locator(".d-hora");
    if ((await hora.count()) === 0) continue;
    expect(await caixa(hora)).toMatchObject({ y: expect.any(Number) });
    expect((await caixa(hora)).y).toBeGreaterThanOrEqual((await caixa(dia)).bottom - 1);
  }
  return caixas.map((c) => c.x);
}

test("DE-1 /tarefas: as três datas de cada cartão, dia em cima e hora embaixo, em colunas alinhadas, a 390, 984 e 1272 px", async ({ page, start }) => {
  const tarefas = [
    { numero: 101, titulo: "Vitrine da Loja Aurora", resumo: null, estado: "done", bot: "bot-a", criadaEm: "2026-12-23T17:07:00Z", atualizadaEm: "2026-12-23T18:10:00Z", despachos: [], execucoes: [], total: semTotal, marcos: marcos({ pedida: "2026-12-23T17:07:00Z", comecou: "2026-12-23T17:20:00Z", concluida: "2026-12-23T18:10:00Z" }) },
    { numero: 102, titulo: "Tabela de preços inventada", resumo: null, estado: "planned", bot: "bot-a", criadaEm: "2026-12-21T13:00:00Z", atualizadaEm: "2026-12-21T13:00:00Z", despachos: [], execucoes: [], total: semTotal, marcos: marcos({ pedida: "2026-12-21T13:00:00Z" }) },
  ];
  await page.clock.setFixedTime(new Date(AGORA_2026));
  await page.route("**/api/tarefas", (route) => route.fulfill({ json: { tarefas } }));
  const app = await start();
  for (const largura of LARGURAS) {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto(app.url("/tarefas"));
    const cartoes = page.getByTestId("tarefa-cartao");
    await expect(cartoes).toHaveCount(2);
    const xs: number[][] = [];
    for (const nome of ["Vitrine da Loja Aurora", "Tabela de preços inventada"]) {
      const cartao = cartoes.filter({ hasText: nome });
      xs.push(await confereColunas(cartao, [cartao.getByTestId("tarefa-pedida"), cartao.getByTestId("tarefa-comecou"), cartao.getByTestId("tarefa-concluida")]));
    }
    // a mesma coluna cai no mesmo x em todos os cartões
    expect(xs[1], `${largura} px`).toEqual(xs[0]);
    const vitrine = cartoes.filter({ hasText: "Vitrine da Loja Aurora" });
    await expect(vitrine.getByTestId("tarefa-pedida").locator(".d-dia")).toHaveText("23/12");
    await expect(vitrine.getByTestId("tarefa-pedida").locator(".d-hora")).toHaveText("14:07");
    await expect(vitrine.getByTestId("tarefa-concluida").locator(".d-hora")).toHaveText("15:10");
  }
});

test("DE-2 página da factory: as três datas de cada tarefa em colunas alinhadas, a 390, 984 e 1272 px", async ({ page, start }) => {
  const base = { resumo: "Resumo inventado.", repos: ["loja-aurora"], estado: "trabalhando", agentesAgora: 0, ultimaAtividade: null, concluidas: 1, execucoes: 1, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 } };
  const linha = (numero: number, titulo: string, estado: string, m: Record<string, string | null>) => ({ numero, titulo, estado, atualizadaEm: m.concluida ?? m.comecou ?? m.pedida, execucoes: 1, agora: false, marcos: marcos(m) });
  const loja = { id: "loja-aurora", nome: "Loja Aurora", ...base, tarefas: [
    linha(101, "Vitrine da Loja Aurora", "done", { pedida: "2026-12-23T17:07:00Z", comecou: "2026-12-23T17:20:00Z", concluida: "2026-12-23T18:10:00Z" }),
    linha(102, "Tabela de preços inventada", "planned", { pedida: "2026-12-21T13:00:00Z" }),
  ] };
  const sem = { id: "sem-factory", nome: "Sem factory", ...base, tarefas: [] };
  await page.clock.setFixedTime(new Date(AGORA_2026));
  await page.route("**/api/factories*", (route) => route.fulfill({ json: { periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" }, avisos: [], factories: [loja], sem } }));
  const app = await start();
  for (const largura of LARGURAS) {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto(app.url("/factories/loja-aurora"));
    const linhas = page.getByTestId("factory-tarefa");
    await expect(linhas).toHaveCount(2);
    const xs: number[][] = [];
    for (let i = 0; i < 2; i++) {
      const l = linhas.nth(i);
      xs.push(await confereColunas(l, [l.getByTestId("factory-tarefa-pedida"), l.getByTestId("factory-tarefa-comecou"), l.getByTestId("factory-tarefa-concluida")]));
    }
    expect(xs[1], `${largura} px`).toEqual(xs[0]);
  }
});
