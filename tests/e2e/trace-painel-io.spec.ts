// F15b folha 5 (trace-painel-io): o painel Entrada e Saída com o texto literal de cada span. Dados sintéticos pela rota mockada.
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
// a "Expandir todas" da regra 2 do Designer só existe depois da folha da altura; antes dela o clique é dispensado
const expande = async (page: Page) => {
  const todas = painel(page).getByRole("button", { name: "Expandir todas" }).first();
  if (await todas.count()) await todas.click();
};

test("TP-1: o painel mostra a Entrada (mensagens por papel) e a Saída com o texto literal", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expande(page);
  const entrada = painel(page).getByTestId("io-entrada");
  await expect(entrada.getByTestId("io-papel")).toHaveText(["system", "user", "user", "tool", "tool"]);
  await expect(entrada.getByTestId("io-texto").first()).toHaveText("Você é um agente sintético.");
  const saida = painel(page).getByTestId("io-saida");
  expect(await saida.getByTestId("io-texto").first().evaluate((e) => e.textContent)).toBe("Resposta literal.\n  com espaços");
  await expect(painel(page)).toContainText("claude-sonnet-5-5");
});

test("TP-2: HTML na entrada é texto: nenhum <img> no painel e o onerror não roda", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expande(page);
  await expect(painel(page).locator("img")).toHaveCount(0);
  await expect(painel(page)).toContainText("<img src=x onerror=window.__xss=1>");
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
});

test("TP-3: segredo vira '[segredo removido]' com a contagem; o marcador cru não aparece", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expande(page);
  await expect(painel(page)).not.toContainText("[REDIGIDO:");
  await expect(painel(page)).toContainText("[segredo removido]");
  await expect(painel(page)).toContainText("1 segredo removido neste bloco");
});

test("TP-4: código em bloco com o rótulo da linguagem e JSON formatado", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expande(page);
  const codigo = painel(page).locator('pre[data-formato="codigo"]');
  await expect(codigo).toHaveText("const x = 1;");
  await expect(painel(page).getByTestId("io-linguagem")).toHaveText("js");
  expect(await painel(page).locator('pre[data-formato="json"]').evaluate((e) => e.textContent)).toBe(JSON.stringify(JSON.parse(JSON_CRU), null, 2));
});

test("TP-5: texto longo mostra 40 linhas e 'Mostrar tudo' (aria-expanded) abre o resto", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expande(page);
  const bloco = painel(page).getByTestId("io-texto").filter({ hasText: "linha 1" }).first();
  expect((await bloco.evaluate((e) => e.textContent))!.split("\n")).toHaveLength(40);
  const botao = painel(page).getByRole("button", { name: "Mostrar tudo" });
  await expect(botao).toHaveAttribute("aria-expanded", "false");
  await botao.click();
  await expect(botao).toHaveAttribute("aria-expanded", "true");
  expect((await bloco.evaluate((e) => e.textContent))!.split("\n")).toHaveLength(100);
});

test("TP-6: o corte de 32 KiB mostra a faixa e 'Ver a fonte' mostra o arquivo e a linha", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expande(page);
  await expect(painel(page).getByTestId("io-corte")).toContainText("Cortado: mostrando os primeiros 32 KiB");
  await painel(page).getByRole("button", { name: "Ver a fonte" }).click();
  await expect(painel(page).getByTestId("io-fonte")).toHaveText("/tmp/sintetico.jsonl:7");
});

test("TP-7: 'Copiar' avisa 'Copiado' numa região aria-live", async ({ page, context, start }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const app = await start();
  await abre(page, app);
  await painel(page).getByRole("button", { name: /^Copiar/ }).first().click();
  await expect(painel(page).locator('[aria-live="polite"]')).toContainText("Copiado");
});

test("TP-8: ferramenta mostra a chamada e o resultado; juiz mostra o veredito em texto; sem ligação não inventa", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "f1");
  await expect(painel(page).getByTestId("io-entrada")).toContainText('{"command":"ls"}');
  await expect(painel(page).getByTestId("io-saida")).toContainText("a.txt");
  await page.goto(app.url("/traces/9600?span=j1"));
  await expect(painel(page).getByTestId("io-veredito")).toHaveText(/aceito.*juiz de código e SQL/);
  await page.goto(app.url("/traces/9600?span=m2"));
  await expect(painel(page)).toContainText("Sem ligação com a conversa registrada");
  await page.unroute("**/api/runs/9600/spans/*/io");
  await page.route("**/api/runs/9600/spans/*/io", (route) => route.fulfill({ status: 500, json: { error: "falha" } }));
  await page.goto(app.url("/traces/9600?span=f1"));
  await expect(painel(page).getByRole("alert")).toContainText("Não foi possível ler a entrada e a saída deste span.");
  await expect(painel(page).getByRole("button", { name: "Tentar de novo" })).toBeVisible();
});

test("TP-9: Esc fecha o painel e devolve o foco ao span; clicar de novo abre", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await page.keyboard.press("Escape");
  await expect(painel(page)).toBeHidden();
  await expect(page.getByTestId("span-linha").filter({ hasText: "claude-sonnet-5-5" }).first()).toBeFocused();
  await page.getByTestId("span-linha").filter({ hasText: "Bash" }).click();
  await expect(painel(page)).toBeVisible();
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

for (const id of [9601, 9602, 9603, 9604]) {
  test(`TP-11: da lista, um clique na linha do ${PAPEL_DE[id]} (e Enter) abre o trace com o span selecionado e a Entrada e a Saída visíveis`, async ({ page, start }) => {
    const app = await start();
    await cenaLista(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(app.url("/traces"));
    const linha = page.getByTestId("trace-linha").filter({ hasText: `Trace ${PAPEL_DE[id]}` });
    await linha.locator("td").nth(4).click();
    await expect(page).toHaveURL(new RegExp(`/traces/${id}(\\?span=\\w+)?$`));
    await expect(page.getByTestId("span-linha").filter({ hasText: "claude-sonnet-5-5" }).first()).toHaveAttribute("aria-selected", "true");
    await expect(painel(page).getByTestId("io-entrada")).toBeVisible();
    await expect(painel(page).getByTestId("io-saida")).toBeVisible();
    await expect(painel(page).getByTestId("io-entrada").getByTestId("io-texto").first()).toBeVisible();
    await page.goBack();
    await linha.getByRole("link").first().focus();
    await page.keyboard.press("Enter");
    await expect(painel(page).getByTestId("io-saida")).toBeVisible();
  });
}

test("TP-12: um clique em outro span, ou uma seta, troca a Entrada e a Saída, sem Enter (a ordem das setas é a da cascata: por grupo)", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await page.getByTestId("span-linha").filter({ hasText: "Bash" }).click();
  await expect(painel(page).getByTestId("io-entrada")).toContainText('{"command":"ls"}');
  await expect(painel(page).getByTestId("io-saida")).toContainText("a.txt");
  await page.keyboard.press("ArrowUp"); // f1 -> m2, o último do grupo Modelo
  await expect(painel(page)).toContainText("Sem ligação com a conversa registrada");
  await page.keyboard.press("ArrowUp"); // m2 -> m1
  await expect(painel(page).getByTestId("io-saida")).toContainText("Resposta literal.");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown"); // m1 -> m2 -> f1
  await expect(painel(page).getByTestId("io-saida")).toContainText("a.txt");
});

test("TP-14: o trace abre na aba Traces: a URL fica em /traces/<id>, Traces segue ativa e o grafo da arquitetura não aparece", async ({ page, start }) => {
  const app = await start();
  await cenaLista(page);
  await page.goto(app.url("/traces"));
  await page.getByTestId("trace-linha").first().locator("td").nth(4).click();
  await expect(page).toHaveURL(/\/traces\/9601/);
  await expect(page.locator('header.top nav a[aria-current="page"]')).toHaveText("Traces");
  await expect(page.getByTestId("graph")).toHaveCount(0);
});

