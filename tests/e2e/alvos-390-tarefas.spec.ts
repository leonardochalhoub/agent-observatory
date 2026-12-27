// F11 correção: a 390 px os controles do filtro de Tarefas e os cartões têm alvo de toque de 44 px (V9 do visual-geral achou os selects com 26 px).
import { expect, test } from "./app";

// Terça às 15h em São Paulo. Todos os cartões começam na mesma semana.
const agora = Date.parse("2026-12-22T18:00:00Z");
const tarefa = (n: number) => ({
  numero: n, titulo: `Tarefa sintética ${n}`, resumo: `Resumo ${n}`, estado: n % 2 ? "done" : "in_progress", bot: n % 3 ? "bot-a" : "bot-b", criadaEm: new Date(agora - n * 3_600_000).toISOString(), atualizadaEm: new Date(agora).toISOString(),
  marcos: {
    pedida: new Date(agora - n * 3_600_000).toISOString(),
    comecou: null,
    esperandoVoce: null,
    esperando: null,
    ultimoSinal: null,
    concluida: n % 2 ? new Date(agora).toISOString() : null,
    cancelada: null,
  },
  despachos: [], execucoes: [n], total: { tokens: { input: 1000, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 1000 }, nanoUsd: 1_000_000_000, missing: 0, calls: 1, startedAt: null, endedAt: null, durationMs: 60_000, agents: 1 },
});

for (const [largura, piso] of [[390, 44], [1440, 24]] as const) {
  test(`AL-${largura}: os controles do filtro e o cartão têm alvo de pelo menos ${piso} px`, async ({ browser, start }) => {
    const context = await browser.newContext({ viewport: { width: largura, height: 900 } });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(agora));
    await page.route("**/api/tarefas", (route) => route.fulfill({ json: { tarefas: [tarefa(1), tarefa(2), tarefa(3)] } }));
    const app = await start();
    await page.goto(app.url("/tarefas"));
    await expect(page.getByTestId("tarefa-cartao").first()).toBeVisible();
    // o link do título cobre o cartão inteiro (LT-2 clica no canto): o alvo dele é o cartão
    const pequenos = await page.evaluate((min) => [...document.querySelectorAll('[data-testid="tarefa-filtros"] :is(select, input, button, a[href]), [data-testid="tarefa-cartao"] a[href]')]
      .filter((e) => (e as HTMLElement).checkVisibility()).map((e) => ({ id: e.outerHTML.slice(0, 50), r: (e.matches('[data-testid="tarefa-link"]') ? e.closest('[data-testid="tarefa-cartao"]')! : e).getBoundingClientRect() }))
      .map(({ id, r }) => ({ id, h: Math.round(r.height), w: Math.round(r.width) })).filter((x) => x.h < min || x.w < min), piso);
    expect(pequenos).toEqual([]);
    await context.close();
  });
}
