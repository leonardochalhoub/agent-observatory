// Traces: a barra de filtros volta para o lugar dela (a classe span-barra, da barra de duração, não pode ser reusada). Dados sintéticos pela rota mockada.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const T0 = Date.UTC(2026, 11, 13, 12, 0, 0);
const LONGO = "Trabalho sintético com um título muito comprido para provar que a primeira tela não depende de o nome caber em uma linha só";
const trace = {
  id: 9700, name: LONGO, papel: "worker", especialista: "claude-best-practices-specialist", project: "projeto-sintetico-com-um-nome-de-pasta-bem-comprido/e-um-subcaminho-igualmente-longo",
  tarefa: "Folha sintética com um título de tarefa também bem comprido", semProva: null, model: "claude-sonnet-5-5", effort: "medium", temperature: "1,0 · padrão fixo da API",
  startedAt: new Date(T0).toISOString(), endedAt: new Date(T0 + 600_000).toISOString(), durationMs: 600_000, tokens: 1_000, nanoUsd: 12_000_000, spans: 100, tools: 40, errors: 2, status: "done",
  tokensBy: { input: 100, output: 200, cacheWriteShort: 300, cacheWriteLong: 0, cacheRead: 400 }, turnos: 3, chamadas: 60, contextoMax: 123_456,
};
const detalhe = { trace, pai: { id: 9600, name: "Supervisor sintético", papel: "supervisor" }, filhos: [{ id: 9701, name: "Sub sintético", papel: "sub-worker" }, { id: 9702, name: "Juiz sintético", papel: "juiz" }] };
const sp = (id: string, kind: string, name: string, at: number, extra: object = {}) => ({ id, depth: 1, kind, name, startMs: T0 + at, durationMs: 4_000, status: "ok", ...extra });
// 100 spans: m1 é "sem ligação" e m2 é o primeiro com conteúdo
const SPANS = [
  { id: "a9700", depth: 0, kind: "agente", name: LONGO, startMs: T0, durationMs: 600_000, status: "ok", run: 9700 },
  ...Array.from({ length: 60 }, (_, i) => sp(`m${i + 1}`, "modelo", "claude-sonnet-5-5", 1_000 + i * 8_000, { tokens: 10, nanoUsd: 1_000_000, model: "claude-sonnet-5-5", effort: "medium" })),
  ...Array.from({ length: 40 }, (_, i) => sp(`f${i + 1}`, "ferramenta", "Bash", 2_000 + i * 12_000, { tool: "Bash", })),
];
const msg = (role: string, text: string) => ({ role, name: null, text, truncated: false, cutAtBytes: null, segredos: 0, fonte: "/tmp/sintetico.jsonl:7" });
async function cena(page: Page, semConteudoAteM2 = true, semNenhum = false) {
  await page.route("**/api/traces/9700", (route) => route.fulfill({ json: detalhe }));
  await page.route("**/api/runs/9700/spans", (route) => route.fulfill({ json: { spans: SPANS, total: null, runs: [9700], handoff: null } }));
  await page.route("**/api/runs/9700/spans/*/io", (route) => {
    const passo = route.request().url().split("/").at(-2)!;
    if (semNenhum || (semConteudoAteM2 && passo === "m1")) return route.fulfill({ json: { kind: "modelo", input: [], output: [], semLigacao: true } });
    return route.fulfill({ json: { kind: passo.startsWith("f") ? "ferramenta" : "modelo", input: [msg("user", `Entrada de ${passo}`)], output: [msg("assistant", `Saída de ${passo}`)] } });
  });
}
const JANELAS = [
  { w: 1248, h: 790 },
  { w: 984, h: 662 },
  { w: 1440, h: 900 },
] as const;

for (const j of JANELAS) {
  test(`TBF-1: a ${j.w}x${j.h} a barra de filtros fica abaixo do menu, sem fundo, e cada controle recebe o clique`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: j.w, height: j.h });
    await cena(page);
    await page.goto(app.url("/traces/9700"));
    await expect(page.getByTestId("span-linha").first()).toBeVisible();
    const barra = page.locator(".traces-filtros").locator("..");
    await expect(barra).toBeVisible();
    const menu = (await page.locator("header.top").boundingBox())!;
    const caixa = (await barra.boundingBox())!;
    expect(caixa.y).toBeGreaterThanOrEqual(menu.y + menu.height);
    const estilo = await barra.evaluate((el) => { const c = getComputedStyle(el); return { posicao: c.position, fundo: c.backgroundColor }; });
    expect(estilo.posicao).not.toBe("absolute");
    expect(estilo.fundo).toBe("rgba(0, 0, 0, 0)");
    expect(await barra.getAttribute("class")).not.toContain("span-barra");
    const alvos = [page.getByLabel("Tipo"), page.getByLabel("Só com erro"), page.getByLabel("Buscar"), ...(await page.locator("header.top a").all())];
    expect(alvos.length).toBeGreaterThanOrEqual(4);
    for (const alvo of alvos) {
      const b = (await alvo.boundingBox())!;
      const dono = await alvo.evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x!, y!)) || !!el.closest("label")?.contains(document.elementFromPoint(x!, y!)), [b.x + b.width / 2, b.y + b.height / 2]);
      expect(dono).toBe(true);
    }
  });
}

test("TBF-2: as barras de duração das linhas continuam iguais (absolutas, 8 px, com cor)", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await cena(page);
  await page.goto(app.url("/traces/9700"));
  const barra = page.getByTestId("span-barra").first();
  await expect(barra).toBeAttached();
  const estilo = await barra.evaluate((el) => { const c = getComputedStyle(el); return { posicao: c.position, altura: c.height, fundo: c.backgroundColor }; });
  expect(estilo.posicao).toBe("absolute");
  expect(estilo.altura).toBe("8px");
  expect(estilo.fundo).not.toBe("rgba(0, 0, 0, 0)");
});
