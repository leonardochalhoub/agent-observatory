// F15b folha 5b (trace-painel-altura): divisão da altura, mensagens agrupadas e abas a 390. Dados sintéticos pela rota mockada.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const T0 = Date.UTC(2026, 11, 13, 12, 0, 0);
const trace = {
  id: 9600, name: "Worker sintético", papel: "worker", especialista: null, project: "repo-a", tarefa: "Folha A", semProva: null, model: "claude-sonnet-5-5", effort: "low",
  temperature: "1,0 · padrão fixo da API", startedAt: new Date(T0).toISOString(), endedAt: new Date(T0 + 100_000).toISOString(), durationMs: 100_000, tokens: 10, nanoUsd: 1, spans: 5, tools: 1, errors: 0, status: "done",
  tokensBy: { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0 }, turnos: 1, chamadas: 1, contextoMax: null,
};
const sp = (id: string, kind: string, name: string, at: number, extra: object = {}) => ({ id, depth: 1, kind, name, startMs: T0 + at, durationMs: 5_000, status: "ok", ...extra });
const SPANS = [
  { id: "a9600", depth: 0, kind: "agente", name: "Worker sintético", startMs: T0, durationMs: 100_000, status: "ok", run: 9600 },
  sp("m1", "modelo", "claude-sonnet-5-5", 1_000, { tokens: 1000, nanoUsd: 5_000_000_000, model: "claude-sonnet-5-5", effort: "low" }),
  sp("m2", "modelo", "claude-sonnet-5-5", 20_000),
  sp("f1", "ferramenta", "Bash", 40_000, { tool: "Bash" }),
  sp("j1", "julgamento", "julgamento", 60_000, { verdict: "UPHELD" }),
];
const msg = (role: string, text: string, extra: object = {}) => ({ role, name: null, text, truncated: false, cutAtBytes: null, segredos: 0, fonte: "/tmp/sintetico.jsonl:7", ...extra });
const LONGO = Array.from({ length: 100 }, (_, i) => `linha ${i + 1}`).join("\n");
const JSON_CRU = '{"a":1,"b":{"c":[1,2,3]}}';
const IO: Record<string, unknown> = {
  m1: {
    kind: "modelo",
    input: [msg("system", "Você é um agente sintético."), msg("user", "Texto com <img src=x onerror=window.__xss=1> e chave [REDIGIDO:token] fim", { segredos: 1 }), msg("user", LONGO), msg("tool", "```js\nconst x = 1;\n```"), msg("tool", JSON_CRU)],
    output: [msg("assistant", "Resposta literal.\n  com espaços", { truncated: true, cutAtBytes: 32_768 })],
  },
  m2: { kind: "modelo", input: [], output: [], semLigacao: true },
  f1: { kind: "ferramenta", input: [msg("tool_call", '{"command":"ls"}', { name: "Bash" })], output: [msg("tool", "a.txt\nb.txt")] },
  j1: { kind: "julgamento", input: [msg("user", "Pedido de avaliação")], output: [msg("assistant", "Veredito com critérios")], veredito: { verdict: "UPHELD", passes: 1, judgeType: "juiz de código e SQL" } },
};
async function cena(page: Page) {
  await page.route("**/api/traces/9600", (route) => route.fulfill({ json: { trace, pai: null, filhos: [] } }));
  await page.route("**/api/runs/9600/spans", (route) => route.fulfill({ json: { spans: SPANS, total: null, runs: [9600], handoff: null } }));
  await page.route("**/api/runs/9600/spans/*/io", (route) => {
    const passo = route.request().url().split("/").at(-2)!;
    return route.fulfill({ json: IO[passo] });
  });
}
const painel = (page: Page) => page.getByRole("region", { name: "Entrada e saída" });
const abre = async (page: Page, app: { url: (p: string) => string }, span = "m1") => {
  await cena(page);
  await page.goto(app.url(`/traces/9600?span=${span}`));
  await expect(painel(page)).toBeVisible();
};
// regra 2 do Designer: system recolhida, mensagens antes das 2 últimas agrupadas; "Expandir todas" mostra tudo
const expande = async (page: Page) => {
  await painel(page).getByRole("button", { name: "Expandir todas" }).first().click();
};

test("TP-10: a 390 o painel é uma folha de baixo com as abas Entrada | Saída, Fechar e Próximo; sem rolar na horizontal; axe nos 2 temas", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const tema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    await abre(page, app);
    const folha = page.getByRole("dialog", { name: "Entrada e saída" });
    await expect(folha).toBeVisible();
    expect((await folha.boundingBox())!.height).toBeGreaterThanOrEqual(844 * 0.9);
    await expect(folha.getByRole("tab", { name: "Entrada" })).toHaveAttribute("aria-selected", "true");
    await expect(folha.getByTestId("io-entrada")).toBeVisible();
    await folha.getByRole("tab", { name: "Saída" }).click();
    await expect(folha.getByTestId("io-saida")).toBeVisible();
    expect((await folha.getByRole("tab", { name: "Saída" }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const r = await new AxeBuilder({ page }).analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  }
  await page.getByRole("button", { name: "Próximo" }).click();
  await expect(page).toHaveURL(/span=m2$/);
  await page.getByRole("button", { name: "Fechar" }).click();
  await expect(page.getByRole("dialog", { name: "Entrada e saída" })).toBeHidden();
});

// ---- um clique até ler (pedido do dono, 22/12): da lista ao conteúdo, sem outra ação ----
const PAPEL_DE: Record<number, string> = { 9601: "supervisor", 9602: "worker", 9603: "sub-worker", 9604: "juiz" };
const LONGAS = Array.from({ length: 14 }, (_, i) => msg(i % 2 ? "assistant" : "user", Array.from({ length: 60 }, (_, l) => `mensagem ${i + 1} linha ${l + 1}`).join("\n")));
async function cenaLista(page: Page, longa = false) {
  await page.route("**/api/traces*", (route) =>
    route.fulfill({ json: { total: 4, count: 4, rows: [9601, 9602, 9603, 9604].map((id) => ({ ...trace, id, name: `Trace ${PAPEL_DE[id]}`, papel: PAPEL_DE[id], tarefa: "Folha A", semProva: null })), opcoes: { tarefas: [], projetos: [], modelos: [] }, stats: { traces: 4, spans: 20, tokens: 4, nanoUsd: 4, durationMs: 4, tools: 4, errors: 0 } } }),
  );
  await page.route("**/api/traces/960*", (route) => {
    const id = Number(new URL(route.request().url()).pathname.split("/").pop());
    return route.fulfill({ json: { trace: { ...trace, id, name: `Trace ${PAPEL_DE[id]}`, papel: PAPEL_DE[id] }, pai: null, filhos: [] } });
  });
  await page.route("**/api/runs/960*/spans", (route) => {
    const id = Number(route.request().url().split("/api/runs/")[1]!.split("/")[0]);
    return route.fulfill({ json: { spans: SPANS.map((s) => (s.kind === "agente" ? { ...s, id: `a${id}`, run: id } : s)), total: null, runs: [id], handoff: null } });
  });
  await page.route("**/api/runs/960*/spans/*/io", (route) => {
    const passo = route.request().url().split("/").at(-2)!;
    return route.fulfill({ json: longa && passo === "m1" ? { kind: "modelo", input: LONGAS, output: LONGAS.slice(0, 6) } : IO[passo] });
  });
}

const linhas = (n: number, rotulo: string) => Array.from({ length: n }, (_, l) => `${rotulo} linha ${l + 1}`).join("\n");
const CASOS: Record<string, [number, number]> = { curta: [3, 3], "uma longa": [460, 3], "longa-longa": [460, 440] };
for (const largura of [1440, 1867]) {
  for (const [caso, [ne, ns]] of Object.entries(CASOS)) {
    test(`TP-13: a ${largura}x900, caso ${caso}: a altura se divide (regra 1), as duas seções ficam à vista e a página não rola`, async ({ page, start }) => {
      const app = await start();
      await cenaLista(page);
      await page.unroute("**/api/runs/960*/spans/*/io");
      await page.route("**/api/runs/960*/spans/*/io", (route) => route.fulfill({ json: { kind: "modelo", input: [msg("user", linhas(ne, "entrada"))], output: [msg("assistant", linhas(ns, "saida"))] } }));
      await page.setViewportSize({ width: largura, height: 900 });
      await page.goto(app.url("/traces/9602?span=m1"));
      await expect(painel(page).getByTestId("io-saida")).toBeVisible();
      await expect(painel(page).getByTestId("io-corpo")).toBeVisible();
      await expect(painel(page).getByTestId("io-cabecalho")).toHaveCount(2);
      await expect(painel(page).getByTestId("io-area")).toHaveCount(2);
      const m = await page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        const area = (s: string) => document.querySelector(s + ' [data-testid="io-area"]') as HTMLElement;
        const cab = (s: string) => document.querySelector(s + ' [data-testid="io-cabecalho"]')!.getBoundingClientRect();
        const e = box('[data-testid="io-entrada"]'), s = box('[data-testid="io-saida"]'), corpo = box('[data-testid="io-corpo"]');
        const ae = area('[data-testid="io-entrada"]'), as = area('[data-testid="io-saida"]');
        return {
          B: corpo.height, e: e.height, s: s.height, sTop: s.top, eBottom: e.bottom, H: window.innerHeight,
          naturalE: cab('[data-testid="io-entrada"]').height + ae.scrollHeight, naturalS: cab('[data-testid="io-saida"]').height + as.scrollHeight,
          rolaE: ae.scrollHeight > ae.clientHeight, rolaS: as.scrollHeight > as.clientHeight,
          conteudoE: ae.getBoundingClientRect().bottom, conteudoS: as.getBoundingClientRect().bottom, areaE: ae.clientHeight, areaS: as.clientHeight,
          doc: document.scrollingElement!.scrollHeight,
        };
      });
      expect(m.doc, "a página não rola").toBeLessThanOrEqual(m.H);
      expect(m.conteudoE, "rodapé da Entrada à vista").toBeLessThanOrEqual(m.H);
      expect(m.conteudoS, "rodapé da Saída à vista").toBeLessThanOrEqual(m.H);
      expect(m.areaE, "Entrada com ao menos 160 px de conteúdo").toBeGreaterThanOrEqual(Math.min(160, m.naturalE - 36) - 2);
      expect(m.areaS, "Saída com ao menos o mínimo").toBeGreaterThanOrEqual(Math.min(160, m.naturalS - 36) - 2);
      if (caso === "curta") {
        expect(Math.abs(m.e - m.naturalE), "Entrada na altura natural").toBeLessThanOrEqual(2);
        expect(Math.abs(m.s - m.naturalS), "Saída na altura natural").toBeLessThanOrEqual(2);
        expect(Math.abs(m.sTop - m.eBottom), "Saída colada sob a Entrada").toBeLessThanOrEqual(2);
        expect(m.e + m.s, "sobra vazia, sem esticar").toBeLessThan(m.B);
      } else if (caso === "uma longa") {
        expect(Math.abs(m.s - m.naturalS), "a curta fica natural").toBeLessThanOrEqual(2);
        expect(Math.abs(m.e - (m.B - m.s)), "a longa recebe o resto").toBeLessThanOrEqual(2);
        expect(m.rolaE, "a longa rola por dentro").toBe(true);
      } else {
        expect(Math.abs(m.e - m.s), "50/50").toBeLessThanOrEqual(4);
        expect(Math.abs(m.e + m.s - m.B), "soma = altura útil").toBeLessThanOrEqual(2);
        expect(m.rolaE && m.rolaS, "as duas rolam por dentro").toBe(true);
      }
    });
  }
}

// regra 2: várias mensagens (até 20), ordem cronológica, system recolhida, anteriores às 2 últimas agrupadas, as 2 últimas abertas
test("TP-16: com 20 mensagens, system e o grupo 'N mensagens anteriores' vêm recolhidos (28 px) e as 2 últimas abertas; o grupo abre sem mover a Saída", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  const vinte = [msg("system", "Regras do sistema sintético, longas o bastante para passar de cem caracteres: ".padEnd(160, "x")), ...Array.from({ length: 19 }, (_, i) => msg(i % 2 ? "assistant" : "user", `mensagem ${i + 2}`))];
  await page.unroute("**/api/runs/9600/spans/*/io");
  await page.route("**/api/runs/9600/spans/*/io", (route) => route.fulfill({ json: { kind: "modelo", input: vinte, output: [msg("assistant", "ok")] } }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(app.url("/traces/9600?span=m1"));
  const entrada = painel(page).getByTestId("io-entrada");
  const sistema = entrada.getByTestId("io-linha-recolhida").first();
  await expect(sistema).toHaveAttribute("aria-expanded", "false");
  await expect(sistema).toContainText("system");
  expect(Math.abs((await sistema.boundingBox())!.height - 28)).toBeLessThanOrEqual(1);
  const grupo = entrada.getByRole("button", { name: "17 mensagens anteriores" });
  await expect(grupo).toHaveAttribute("aria-expanded", "false");
  expect(Math.abs((await grupo.boundingBox())!.height - 28)).toBeLessThanOrEqual(1);
  await expect(entrada.getByTestId("io-texto")).toHaveText(["mensagem 19", "mensagem 20"]);
  const antes = (await painel(page).getByTestId("io-saida").boundingBox())!.y;
  await grupo.click();
  await expect(grupo).toHaveAttribute("aria-expanded", "true");
  await expect(entrada.getByTestId("io-texto")).toHaveCount(19);
  expect(Math.abs((await painel(page).getByTestId("io-saida").boundingBox())!.y - antes)).toBeLessThanOrEqual(1);
  await entrada.getByRole("button", { name: "Recolher todas" }).click();
  await expect(grupo).toHaveAttribute("aria-expanded", "false");
});

test("TP-15: a 390, 1 toque na lista abre a Entrada na folha de baixo e mais 1 toque na aba mostra a Saída", async ({ page, start }) => {
  const app = await start();
  await cenaLista(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(app.url("/traces"));
  await page.getByTestId("trace-cartao").first().click();
  const folha = page.getByRole("dialog", { name: "Entrada e saída" });
  await expect(folha).toBeVisible();
  await expect(folha.getByRole("tab", { name: "Entrada" })).toHaveAttribute("aria-selected", "true");
  await expect(folha.getByTestId("io-entrada")).toBeVisible();
  await folha.getByRole("tab", { name: "Saída" }).click();
  await expect(folha.getByTestId("io-saida")).toBeVisible();
});

