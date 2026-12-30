import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import type { PassoDoTrace } from "@/server/trace-passos";

const trace = {
  id: 9840, name: "Trace sintético hierárquico", papel: "worker", especialista: null, project: "repo-sintetico", tarefa: "Cenário de timeline", semProva: null,
  model: "modelo-sintetico", effort: "low", temperature: "1,0", startedAt: "2026-12-13T12:00:00.000Z", endedAt: "2026-12-13T12:00:10.000Z",
  durationMs: 10_000, tokens: 10, nanoUsd: 1, spans: 8, tools: 1, errors: 1, status: "done",
  tokensBy: { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0 }, turnos: 1, chamadas: 1, contextoMax: null,
};
const children = [
  { id: "child-a", kind: "ferramenta", inicioMs: 1_250, duracaoMs: 1, erro: false, tem: { entrada: true, saida: true }, frase: { tipo: "rodou", texto: "Passo filho breve" } },
  { id: "child-b", kind: "modelo", inicioMs: 2_500, duracaoMs: 2_500, erro: false, tem: { entrada: true, saida: true }, frase: { tipo: "texto", texto: "Segundo filho sintético" } },
] satisfies PassoDoTrace[];
const steps = [
  { id: "root", kind: "modelo", inicioMs: 0, duracaoMs: 10_000, erro: false, tem: { entrada: true, saida: true }, frase: { tipo: "texto", texto: "Passo pai sintético" }, filhos: children },
  { id: "middle", kind: "ferramenta", inicioMs: 5_000, duracaoMs: 635, erro: false, tem: { entrada: true, saida: true }, frase: { tipo: "rodou", texto: "Passo intermediário" } },
  { id: "late", kind: "modelo", inicioMs: 7_500, duracaoMs: 2_000, erro: false, tem: { entrada: true, saida: true }, frase: { tipo: "texto", texto: "Passo quase final" } },
  { id: "seventh", kind: "modelo", inicioMs: 9_500, duracaoMs: 500, erro: false, tem: { entrada: false, saida: false }, frase: { tipo: "semTexto" } },
  { id: "unknown", kind: "modelo", inicioMs: null, duracaoMs: null, erro: true, tem: { entrada: false, saida: false }, frase: { tipo: "semTexto" } },
  { id: "empty", kind: "modelo", inicioMs: 10_000, duracaoMs: 0, erro: false, tem: { entrada: false, saida: false }, frase: { tipo: "semTexto" } },
] satisfies PassoDoTrace[];
const total = steps.length + children.length;
const rows = (page: Page) => page.getByTestId("passo");
const row = (page: Page, id: string) => page.locator(`[data-testid="passo"][data-id="${id}"]`);

async function openTrace(page: Page, app: App, width = 1272, height = 649, locale = "pt", tall = false) {
  await page.route("**/api/traces/9840", (route) => route.fulfill({ json: { trace: tall ? { ...trace, name: "Trace sintético que acompanha os passos de uma tarefa de revisão" } : trace, pai: { id: 9839, name: "Supervisor sintético", papel: "supervisor" }, filhos: [] } }));
  await page.route("**/api/traces/9840/passos", (route) => route.fulfill({
    json: { recebeu: null, entregou: null, contexto: [], total, ferramentas: 2, erros: 1, passos: steps },
  }));
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: locale, url: app.origin }]);
  await page.setViewportSize({ width, height });
  await page.goto(app.url("/traces/9840"));
  await expect(rows(page), "A cronologia deve renderizar todos os passos sintéticos").toHaveCount(total);
}

test("TD-1: passos vêm antes de O trabalho inteiro e o grupo abre e fecha sem alterar a cronologia (B-1)", async ({ page, start }) => {
  await openTrace(page, await start());
  const list = page.getByTestId("lista-passos");
  const whole = page.getByText("O trabalho inteiro", { exact: true });
  const follows = await list.evaluate((e, work) => !!(e.compareDocumentPosition(work as Node) & Node.DOCUMENT_POSITION_FOLLOWING), await whole.elementHandle());
  expect(follows, "O trabalho inteiro precisa seguir a lista de passos").toBe(true);
  const group = page.locator("details").filter({ has: whole });
  await expect(group, "O trabalho inteiro deve iniciar recolhido").toHaveJSProperty("open", false);
  await whole.click(); await expect(group).toHaveJSProperty("open", true);
  await whole.click(); await expect(group).toHaveJSProperty("open", false);
  await expect(rows(page)).toHaveCount(total);
});

for (const size of [{ width: 1272, height: 649, visible: 7, min: 44, max: 52 }, { width: 390, height: 844, visible: 5, min: 64, max: 64 }]) {
  test(`TD-2: linhas atingem a densidade e área visível em ${size.width}px, com cabeçalho sintético (B-2)`, async ({ page, start }) => {
    await openTrace(page, await start(), size.width, size.height, "pt", size.width === 390);
    if (size.width === 390) {
      const title = page.getByRole("heading", { level: 1 });
      expect((await title.boundingBox())!.height, "Título sintético ocupa duas linhas").toBe(52);
    }
    const measures = await rows(page).evaluateAll(items => {
      const rects = items.map(item => item.getBoundingClientRect());
      return { heights: rects.map(r => Math.round(r.height * 100) / 100), complete: rects.filter(r => r.top >= 0 && r.bottom <= innerHeight).length,
        firstTop: rects[0]?.top, fifthBottom: rects[4]?.bottom, scrollY, overflow: document.documentElement.scrollWidth - innerWidth };
    });
    console.log(`TD-2 ${size.width}×${size.height}: ${JSON.stringify(measures)}`);
    expect(measures.scrollY).toBe(0);
    expect.soft(measures.heights.filter(h => h < size.min || h > size.max), `Altura esperada ${size.min}–${size.max}px; medidas: ${JSON.stringify(measures.heights)}`).toEqual([]);
    expect(measures.complete, `Esperadas ${size.visible} linhas completas; medidas: ${JSON.stringify(measures)}`).toBeGreaterThanOrEqual(size.visible);
    expect(measures.overflow, "A página não deve transbordar horizontalmente").toBeLessThanOrEqual(0);
    if (size.width === 390) expect(measures.fifthBottom, "A quinta linha deve terminar até y=844").toBeLessThanOrEqual(844);
  });
}

test("TD-3: escala alinha cinco marcas, mostra duração indisponível e centraliza losango sub-2px (B-3)", async ({ page, start }) => {
  await openTrace(page, await start());
  await expect(page.locator(".tno-eixo-pista > span")).toHaveText(["0 s", "2,5 s", "5 s", "7,5 s", "10 s"]);
  const child = row(page, "child-a");
  await expect(child.getByTestId("passo-duracao")).toHaveText("0,001 s");
  const track = child.locator(".tno-pista");
  const bar = child.getByTestId("passo-barra");
  const geometry = await bar.evaluate(e => { const r=e.getBoundingClientRect(), t=e.closest(".tno-pista")!.getBoundingClientRect(); return { width:getComputedStyle(e).width, center:(r.left+r.right)/2-t.left, trackWidth:t.width }; });
  expect(geometry.width, "Uma duração sub-2px usa marcador de 6px").toBe("6px");
  expect(Math.abs(geometry.center - geometry.trackWidth / 8), "Centro do losango deve ficar a menos de 0,1px do tempo real").toBeLessThan(0.1);
  await expect(row(page, "empty").getByTestId("passo-duracao")).toHaveText("0,000 s");
  await expect(row(page, "middle").getByTestId("passo-duracao")).toHaveText("0,635 s");
  await expect(row(page, "root").getByTestId("passo-duracao")).toHaveText("10,000 s");
  await expect(row(page, "unknown").getByTestId("passo-barra")).toHaveCount(0);
  await expect(row(page, "unknown").getByTestId("passo-duracao")).toHaveText("sem dado");
  await expect(track).toHaveCSS("background-size", /25% 100%/);
});

test("TD-4: recolher filhos preserva números dos irmãos e seleção ao reabrir (B-4)", async ({ page, start }) => {
  await openTrace(page, await start());
  const parent = row(page, "root"), child = row(page, "child-a");
  await expect(parent).toHaveAttribute("data-nivel", "0"); await expect(child).toHaveAttribute("data-nivel", "1");
  await child.getByRole("button", { name: /Passo filho breve|Entrada/ }).click();
  await expect(child).toHaveAttribute("data-escolhido", "true");
  const collapse = parent.getByRole("button", { name: /passos dentro/ });
  await collapse.click(); await expect(rows(page)).toHaveCount(steps.length);
  await expect(row(page, "middle")).toHaveText(/^4\./);
  await collapse.click(); await expect(rows(page)).toHaveCount(total);
  await expect(row(page, "child-a")).toHaveAttribute("data-escolhido", "true");
});
