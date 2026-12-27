// A-1: apresentação de tempo zero, com a fixture sintética da árvore Agile em /tarefas/77?aba=conversa.
// Sem dados reais ou persistência: as três rotas são atendidas no navegador.
import { type Page } from "@playwright/test";
import { expect, test } from "./app";
import { resposta } from "./agile-epicos-cena";
import { grupo } from "./imagem";
import type { Historia } from "../../src/server/agile/arvore";

test.use({ timezoneId: "America/Sao_Paulo", viewport: { width: 1272, height: 800 } });
test.describe.configure({ timeout: 180_000 });
test.afterEach(async ({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));
const AGORA = "2026-12-24T17:30:00Z";
const zeros = { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 0 };
const tarefaJson = () => ({ tarefa: { numero: 77, titulo: "Tarefa sintética", resumo: null, estado: "in_progress", bot: "Bot de teste", criadaEm: "2026-12-22T09:30:00Z", atualizadaEm: AGORA, despachos: [grupo(1, null)], execucoes: [], total: { tokens: zeros, nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 } }, despachos: [grupo(1, null)] });
const conversa = (fim: string | null) => ({ numero: 77, titulo: "Tarefa sintética", descricao: null, prontoQuando: null, estado: fim ? "done" : "in_progress", bot: "Bot de teste", criadaEm: "2026-12-22T09:30:00Z", comecouEm: "2026-12-22T09:35:00Z", atualizadaEm: AGORA, terminadaEm: fim, notaFinal: null, pergunta: null, espera: null, prs: [], conversa: { completa: true, comentarios: 0, doDono: 0, acontecimentos: [] }, marcos: { pedida: "2026-12-22T09:30:00Z", comecou: "2026-12-22T09:35:00Z", esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: fim, cancelada: null } });
type Item = Pick<Historia, "coluna" | "pontos" | "medidoMin" | "comparacao" | "terminadaEm"> & Partial<Pick<Historia, "contaExecucao">>;
const historia = (x: Item): Historia => ({ numero: 77, chave: "SYN-77", titulo: "Tarefa sintética", epico: null, factory: "sintetica", coluna: x.coluna, esperaVoce: false, bot: "Bot de teste", pontos: x.pontos, medidoMin: x.medidoMin, comparacao: x.comparacao, contaExecucao: x.contaExecucao ?? null, comentarios: 0, comecouEm: "2026-12-22T09:35:00Z", mexidaEm: AGORA, terminadaEm: x.terminadaEm, lugar: null, revisao: false, estado: null, desde: null, pedidaEm: null });
async function abre(page: Page, app: { url: (p: string) => string; origin: string }, item: Item, fim: string | null = item.terminadaEm, idioma = "pt") {
  await page.clock.setFixedTime(new Date(AGORA));
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
  await page.route("**/api/tarefas/77", r => r.fulfill({ json: tarefaJson() }));
  await page.route("**/api/tarefas/77/spec*", r => r.fulfill({ json: { tipo: "nenhuma" } }));
  await page.route("**/api/agile/historias/77", r => r.fulfill({ json: conversa(fim) }));
  await page.route(/\/api\/agile(\?.*)?$/, r => r.fulfill({ json: { ...resposta(), faixas: {}, ordem: { versao: 0, lista: [] }, historias: [...resposta().historias.filter(h => h.numero !== 77), historia(item)] } }));
  await page.goto(app.url("/tarefas/77?aba=conversa"));
  await expect(page.locator(".painel-pontos")).toBeVisible();
}
const painel = (page: Page) => page.locator(".painel-pontos");
const quadros = (page: Page) => painel(page).locator(".duelo .lado");

test("A-4: DatasDosMarcos omite duração sem execução e mede do pedido ao fim com duração válida em pt/es/en", async ({ page, start }) => {
  const app = await start();
  const cases = [
    { idioma: "pt", texto: /levou\s+\d+\s*(?:min|h)/i, pedido: /Do pedido ao fim/ },
    { idioma: "es", texto: /tardó\s+\d+\s*(?:min|h)/i, pedido: /Del pedido al final/ },
    { idioma: "en", texto: /took\s+\d+\s*(?:min|h)/i, pedido: /From request to done/ },
  ] as const;
  for (const { idioma, texto, pedido } of cases) {
    const contexto = await page.context().browser()!.newContext({ timezoneId: "America/Sao_Paulo", viewport: { width: 1272, height: 800 } });
    const pagina = await contexto.newPage();
    try {
      const fim = "2026-12-22T09:35:00Z"; // início e fim iguais; sem execução
      await abre(pagina, app, { coluna: "concluida", pontos: null, medidoMin: null, comparacao: null, terminadaEm: fim }, fim, idioma);
      const concluida = pagina.locator('[data-testid="datas-marco"] [data-passo="concluida"]');
      await expect(concluida).toBeVisible();
      // A linha deve omitir a frase completa, mesmo que o intervalo resulte em zero minutos.
      await expect(concluida).not.toContainText(texto);
      await expect(pagina.getByText(pedido)).toBeVisible();

      const fimValido = "2026-12-22T11:35:00Z"; // 2 h do pedido, 2 h do início ao fim
      await pagina.unroute("**/api/agile/historias/77");
      await pagina.route("**/api/agile/historias/77", r => r.fulfill({ json: conversa(fimValido) }));
      await pagina.route(/\/api\/agile(\?.*)?$/, r => r.fulfill({ json: { ...resposta(), faixas: {}, ordem: { versao: 0, lista: [] }, historias: [...resposta().historias.filter(h => h.numero !== 77), historia({ coluna: "concluida", pontos: null, medidoMin: null, comparacao: null, terminadaEm: fimValido })] } }));
      await pagina.reload();
      await expect(concluida).toContainText(texto);
      await expect(pagina.getByText(pedido)).toBeVisible();
    } finally {
      await contexto.close();
    }
  }
});
