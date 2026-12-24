// Traces (F65 trace-na-ordem): os controles da lista (Todos, Com erro, busca) ficam abaixo do menu e cada um recebe o clique. Dados sintéticos pela rota mockada.
// A barra de duração de 8 px (TBF-2 antigo) saiu: a barra de tempo agora é 48 × 4 e só aparece com 5% ou mais (D6, trace-na-ordem-medidas).
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const trace = {
  id: 9700, name: "Trabalho sintético com um título muito comprido para provar que a primeira tela não depende de o nome caber em uma linha só", papel: "worker",
  especialista: "claude-best-practices-specialist", project: "projeto-sintetico-com-um-nome-de-pasta-bem-comprido/e-um-subcaminho-igualmente-longo",
  tarefa: "Folha sintética com um título de tarefa também bem comprido", semProva: null, model: "claude-sonnet-5-5", effort: "medium", temperature: "1,0 · padrão fixo da API",
  startedAt: "2026-12-13T12:00:00.000Z", endedAt: "2026-12-13T12:10:00.000Z", durationMs: 600_000, tokens: 1_000, nanoUsd: 12_000_000, spans: 100, tools: 40, errors: 2, status: "done",
  tokensBy: { input: 100, output: 200, cacheWriteShort: 300, cacheWriteLong: 0, cacheRead: 400 }, turnos: 3, chamadas: 60, contextoMax: 123_456,
};
const detalhe = { trace, pai: null, filhos: [] };
const passos = Array.from({ length: 40 }, (_, i) => ({ id: `f${i + 1}`, kind: "ferramenta", ferramenta: "Bash", inicioMs: 2_000 + i * 12_000, duracaoMs: 4_000, erro: i === 3, frase: { tipo: "rodou", texto: `comando ${i + 1}` } }));
async function cena(page: Page) {
  await page.route("**/api/traces/9700", (route) => route.fulfill({ json: detalhe }));
  await page.route("**/api/traces/9700/passos", (route) => route.fulfill({ json: { recebeu: null, entregou: null, contexto: [], passos, total: 40, ferramentas: 40, erros: 1 } }));
}
const JANELAS = [
  { w: 1248, h: 790 },
  { w: 984, h: 662 },
  { w: 1440, h: 900 },
] as const;

for (const j of JANELAS) {
  test(`TBF-1: a ${j.w}x${j.h} os controles da lista ficam abaixo do menu, sem fundo, e cada um recebe o clique`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: j.w, height: j.h });
    await cena(page);
    await page.goto(app.url("/traces/9700"));
    await expect(page.getByTestId("passo").first()).toBeVisible();
    const barra = page.getByTestId("barra-passos");
    await expect(barra).toBeVisible();
    const menu = (await page.locator("header.top").boundingBox())!;
    const caixa = (await barra.boundingBox())!;
    expect(caixa.y).toBeGreaterThanOrEqual(menu.y + menu.height);
    const estilo = await barra.evaluate((el) => { const c = getComputedStyle(el); return { posicao: c.position, fundo: c.backgroundColor }; });
    expect(estilo.posicao).not.toBe("absolute");
    expect(estilo.fundo).toBe("rgba(0, 0, 0, 0)");
    const alvos = [page.getByRole("button", { name: "Todos" }), page.getByRole("button", { name: "Com erro" }), page.getByRole("searchbox", { name: "Buscar nos passos" }), ...(await page.locator("header.top a:visible").all())];
    expect(alvos.length).toBeGreaterThanOrEqual(4);
    for (const alvo of alvos) {
      const b = (await alvo.boundingBox())!;
      const dono = await alvo.evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x!, y!)) || !!el.closest("label")?.contains(document.elementFromPoint(x!, y!)), [b.x + b.width / 2, b.y + b.height / 2]);
      expect(dono).toBe(true);
    }
  });
}
