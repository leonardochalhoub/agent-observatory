import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { resposta } from "./agile-epicos-cena";

const criadaEm = "2026-12-22T12:00:00Z";
const comecouEm = "2026-12-22T12:05:00Z";
const ultimoSinal = "2026-12-24T17:30:00Z";
const esperandoVoce = "2026-12-24T17:30:04Z";
const terminadaEm = "2026-12-24T00:39:00Z"; // do pedido ao fim: 36 h 39 min (2199 minutos)
const historia = {
  numero: 77, titulo: "Tarefa sintética", descricao: null, prontoQuando: null, estado: "done", bot: "Bot inventado",
  criadaEm, comecouEm, atualizadaEm: terminadaEm, terminadaEm, notaFinal: null, pergunta: null, espera: null, prs: [],
  conversa: { completa: true, comentarios: 0, doDono: 0, acontecimentos: [] },
  marcos: { pedida: criadaEm, comecou: comecouEm, esperandoVoce, esperando: ultimoSinal, ultimoSinal, concluida: terminadaEm, cancelada: null },
};
const zeros = { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 0 };
const tarefa = { ...historia, resumo: null, despachos: [], execucoes: [], total: { tokens: zeros, nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 } };

async function prepara(page: Page, start: () => Promise<App>, idioma: "pt" | "es" | "en") {
  const app = await start();
  await page.clock.setFixedTime(new Date("2026-12-24T17:30:04Z"));
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
  await page.route("**/api/tarefas/77", r => r.fulfill({ json: { tarefa, despachos: [] } }));
  await page.route("**/api/tarefas/77/spec*", r => r.fulfill({ json: { tipo: "nenhuma" } }));
  await page.route("**/api/agile/historias/77", r => r.fulfill({ json: historia }));
  await page.route(/\/api\/agile(\?.*)?$/, r => r.fulfill({ json: { ...resposta(), ordem: { versao: 0, lista: [] } } }));
  await page.goto(app.url("/tarefas/77?aba=conversa"));
}

test("B-1: detalhes abertos mostram menos de um minuto depois no marco correto em PT, ES e EN sem cortar a linha", async ({ page, start }) => {
  for (const [idioma, rotulo, texto] of [["pt", "Esperando você", "menos de 1 min depois"], ["es", "Esperando tu respuesta", "menos de 1 min después"], ["en", "Waiting for you", "less than 1 min later"]] as const) {
    await page.setViewportSize({ width: 1272, height: 800 });
    await prepara(page, start, idioma);
    const detalhes = page.locator("details.conversa-detalhes");
    await expect(detalhes).toHaveAttribute("open", "");
    const linha = detalhes.locator('[data-passo="esperando-voce"]');
    await expect(linha).toContainText(rotulo);
    await expect(linha).toContainText(texto);
    const arranjo = await linha.evaluate((el: HTMLElement) => {
      const range = document.createRange(); range.selectNodeContents(el);
      const caixa = el.getBoundingClientRect();
      return [...range.getClientRects()].every(r => r.right <= caixa.right + 1 && r.bottom <= caixa.bottom + 1);
    });
    expect(arranjo).toBe(true);
    await page.goto("about:blank");
  }
});

test("B-2: em 390 px, Detalhes recolhido mostra duração sob o título no controle clicável com tipografia pedida", async ({ page, start }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await prepara(page, start, "pt");
  const detalhes = page.locator("details.conversa-detalhes");
  const controle = detalhes.locator("summary");
  if (await detalhes.evaluate((el: HTMLDetailsElement) => el.open)) await controle.click();
  await expect(detalhes).not.toHaveAttribute("open", "");
  await expect(controle).toHaveAccessibleName("Detalhes Do pedido ao fim · 36 h 39 min");
  const medida = await controle.evaluate((el: HTMLElement) => {
    const [titulo, resumo] = el.querySelectorAll<HTMLElement>(".conversa-detalhes-titulo > span");
    const estilo = getComputedStyle(resumo);
    return { tamanho: estilo.fontSize, entrelinha: estilo.lineHeight, intervalo: resumo.getBoundingClientRect().top - titulo.getBoundingClientRect().bottom };
  });
  expect(medida).toEqual({ tamanho: "14px", entrelinha: "20px", intervalo: 4 });
  await controle.click();
  await expect(detalhes).toHaveAttribute("open", "");
});
