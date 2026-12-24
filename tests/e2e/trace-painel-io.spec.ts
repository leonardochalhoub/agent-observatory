// F15b folha 5 (trace-painel-io), ajustado pela F65 trace-na-ordem: o painel do passo com o texto literal de cada passo. Dados sintéticos pela rota mockada.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { fakeSecrets } from "../fixtures/make";
import { expect, test, writeRows } from "./app";

const T0 = Date.UTC(2026, 11, 13, 12, 0, 0);
const trace = {
  id: 9600, name: "Worker sintético", papel: "worker", especialista: null, project: "repo-a", tarefa: "Folha A", semProva: null, model: "claude-sonnet-5-5", effort: "low",
  temperature: "1,0 · padrão fixo da API", startedAt: new Date(T0).toISOString(), endedAt: new Date(T0 + 100_000).toISOString(), durationMs: 100_000, tokens: 10, nanoUsd: 1, spans: 5, tools: 1, errors: 0, status: "done",
  tokensBy: { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0 }, turnos: 1, chamadas: 1, contextoMax: null,
};
const msg = (role: string, text: string, extra: object = {}) => ({ role, name: null, text, truncated: false, cutAtBytes: null, segredos: 0, fonte: "/tmp/sintetico.jsonl:7", ...extra });
const LONGO = Array.from({ length: 100 }, (_, i) => `linha ${i + 1}`).join("\n");
const JSON_CRU = '{"a":1,"b":{"c":[1,2,3]}}';
const IO: Record<string, unknown> = {
  m1: {
    kind: "modelo",
    input: [msg("system", "Você é um agente sintético."), msg("user", "Texto com <img src=x onerror=window.__xss=1> e </script> fim"), msg("user", LONGO), msg("tool", "```js\nconst x = 1;\n```"), msg("tool", JSON_CRU)],
    output: [msg("assistant", "Resposta literal.\n  com espaços", { truncated: true, cutAtBytes: 32_768 })],
  },
  m2: { kind: "modelo", input: [], output: [], semLigacao: true },
  f1: { kind: "ferramenta", input: [msg("tool_call", JSON.stringify({ command: 'ls -la\nprintf "a\\nb"', description: "Lista os arquivos" }), { name: "Bash" })], output: [msg("tool", "a.txt\nb.txt")] },
  j1: { kind: "julgamento", input: [msg("user", "Pedido de avaliação")], output: [msg("assistant", "Veredito com critérios")], veredito: { verdict: "UPHELD", passes: 1, judgeType: "juiz de código e SQL" } },
};
const PASSOS = {
  recebeu: msg("user", "Tarefa sintética"), entregou: msg("assistant", "Entrega sintética"), contexto: [], total: 4, ferramentas: 1, erros: 0,
  passos: [
    { id: "m1", kind: "modelo", inicioMs: 1_000, duracaoMs: 5_000, erro: false, frase: { tipo: "texto", texto: "Vou montar a vitrine" }, tokens: 1000 },
    { id: "m2", kind: "modelo", inicioMs: 20_000, duracaoMs: 5_000, erro: false, frase: { tipo: "semTexto" } },
    { id: "f1", kind: "ferramenta", ferramenta: "Bash", inicioMs: 40_000, duracaoMs: 5_000, erro: false, frase: { tipo: "rodou", texto: "ls" } },
    { id: "j1", kind: "julgamento", inicioMs: 60_000, duracaoMs: 5_000, erro: false, frase: { tipo: "avaliou", veredito: "aceito" } },
  ],
};

async function cena(page: Page) {
  await page.route("**/api/traces/9600", (route) => route.fulfill({ json: { trace, pai: null, filhos: [] } }));
  await page.route("**/api/traces/9600/passos", (route) => route.fulfill({ json: PASSOS }));
  await page.route("**/api/runs/9600/spans/*/io", (route) => {
    const passo = route.request().url().split("/").at(-2)!;
    return route.fulfill({ json: IO[passo] });
  });
}
const painel = (page: Page) => page.getByTestId("painel");
const bloco = (page: Page, nome: "recebeu" | "respondeu" | "voltou") => painel(page).locator(`[data-bloco="${nome}"]`);
const textoDe = (alvo: Locator) => alvo.evaluate((e) => e.textContent);
const passo = (page: Page, texto: string) => page.getByTestId("passo").filter({ hasText: texto }).first();
const abre = async (page: Page, app: { url: (p: string) => string }, passoId = "m1") => {
  await cena(page);
  await page.goto(app.url(`/traces/9600?span=${passoId}`));
  await expect(painel(page)).toBeVisible();
};

test("TP-1: o painel mostra o que recebeu (de quem é cada mensagem, em palavras) e o que respondeu, com o texto literal", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expect(bloco(page, "recebeu").getByTestId("bloco-papel")).toHaveText(["Instruções", "Mensagem", "Mensagem", "Resultado", "Resultado"]);
  await expect(bloco(page, "recebeu").getByTestId("bloco-texto").first()).toHaveText("Você é um agente sintético.");
  expect(await bloco(page, "respondeu").getByTestId("bloco-texto").first().evaluate((e) => e.textContent)).toBe("Resposta literal.\n  com espaços");
});

test("TP-2: HTML no texto é texto: nenhum <img> no painel e o onerror não roda", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expect(painel(page).locator("img")).toHaveCount(0);
  await expect(painel(page)).toContainText("<img src=x onerror=window.__xss=1>");
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
});

// TP-3 não usa mock de /passos nem de /io: o segredo entra numa sessão falsa, o servidor real o redige com [REDIGIDO:tipo]
// e a página mostra "[segredo removido]". Sem o marcador real, este teste não prova nada.
test("TP-3: segredo real: o servidor redige, a página mostra '[segredo removido]' e nem o marcador cru nem o segredo aparecem", async ({ page, start }) => {
  const s = fakeSecrets();
  const at = "2026-12-12T16:00:40.000Z";
  const texto = `trace-sec chave ${s.openai} ${s.anthropic} ${s.card}`;
  const app = await start({
    prepare: (dir) => {
      writeRows(join(dir, "codex", "sessions", "2026", "12", "12", "rollout-2026-12-12T16-00-40-trace-sec.jsonl"), [
        { timestamp: at, type: "session_meta", payload: { session_id: "trace-sec", id: "trace-sec", timestamp: at, cwd: "/home/fake/f-trace", base_instructions: { text: "instrução sintética" } } },
        { timestamp: at, type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: texto }] } },
      ]);
    },
  });
  await page.goto(app.url(`/traces/${app.runId("trace-sec")}`));
  // a execução só tem a mensagem recebida: não há passo, e o segredo aparece em "Recebeu a tarefa", já escolhido
  await expect(painel(page)).toContainText("[segredo removido]");
  const corpo = await painel(page).innerText();
  expect(corpo).not.toContain("[REDIGIDO:");
  for (const v of [s.openai, s.anthropic, s.card]) expect(corpo).not.toContain(v);
});

test("TP-4: código em bloco aparece como código e JSON sai formatado", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expect(painel(page).locator("code").filter({ hasText: "const x = 1;" }).first()).toBeVisible();
  expect(await painel(page).locator('pre[data-formato="json"]').evaluate((e) => e.textContent)).toBe(JSON.stringify(JSON.parse(JSON_CRU), null, 2));
});

test("TP-5: texto maior que o bloco tem 'Ver tudo (N caracteres)', que abre no lugar, e 'Mostrar menos' volta", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const ver = painel(page).getByRole("button", { name: /^Ver tudo \(\d[\d.]* caracteres\)$/ }).first();
  await expect(ver).toBeVisible();
  await ver.click();
  expect((await bloco(page, "recebeu").getByTestId("bloco-texto").filter({ hasText: "linha 100" }).first().evaluate((e) => e.textContent))!.split("\n")).toHaveLength(100);
  await painel(page).getByRole("button", { name: "Mostrar menos" }).first().click();
  await expect(ver).toBeVisible();
});

test("TP-6: o corte de 32 KiB mostra a faixa com o arquivo e a linha onde o texto está inteiro", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expect(bloco(page, "respondeu").getByTestId("bloco-corte")).toContainText("Cortado no banco");
  await expect(bloco(page, "respondeu").getByTestId("bloco-fonte")).toHaveText("/tmp/sintetico.jsonl:7");
});

test("TP-7: 'Copiar' avisa 'Copiado' numa região aria-live", async ({ page, context, start }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const app = await start();
  await abre(page, app);
  await painel(page).getByRole("button", { name: /^Copiar/ }).first().click();
  await expect(painel(page).locator('[aria-live="polite"]')).toContainText("Copiado");
});

test("TP-8: ferramenta mostra a chamada e o resultado; juiz mostra o veredito; sem ligação diz 'Respondeu (texto não registrado)'; falha do /io não derruba a lista", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "f1");
  expect(await textoDe(bloco(page, "recebeu").getByTestId("bloco-texto"))).toBe('ls -la\nprintf "a\\nb"\n\ndescription: Lista os arquivos');
  await expect(bloco(page, "voltou")).toContainText("a.txt");
  await page.goto(app.url("/traces/9600?span=j1"));
  await expect(painel(page).getByTestId("bloco-veredito")).toHaveText(/aceito.*juiz de código e SQL/);
  await page.goto(app.url("/traces/9600?span=m2"));
  await expect(painel(page)).toContainText("Respondeu (texto não registrado)");
  await page.unroute("**/api/runs/9600/spans/*/io");
  await page.route("**/api/runs/9600/spans/*/io", (route) => route.fulfill({ status: 500, json: { error: "falha" } }));
  await page.goto(app.url("/traces/9600?span=f1"));
  await expect(painel(page).getByRole("alert")).toContainText("Não foi possível ler a entrada e a saída deste passo.");
  await expect(page.getByTestId("passo")).toHaveCount(4);
  await expect(painel(page).getByRole("button", { name: "Tentar de novo" })).toBeVisible();
});

test("TP-9: escolher um passo põe o foco nele, e a seta volta à lista sem perder o passo", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await passo(page, "Vou montar a vitrine").focus();
  await expect(passo(page, "Vou montar a vitrine")).toBeFocused();
  await passo(page, "ls").click();
  await expect(painel(page)).toBeVisible();
  await expect(passo(page, "ls")).toHaveAttribute("aria-selected", "true");
});

// ---- um clique até ler (pedido do dono, 22/12): da lista ao conteúdo, sem outra ação ----
const PAPEL_DE: Record<number, string> = { 9601: "supervisor", 9602: "worker", 9603: "sub-worker", 9604: "juiz" };
async function cenaLista(page: Page) {
  await page.route("**/api/traces*", (route) =>
    route.fulfill({ json: { total: 4, count: 4, rows: [9601, 9602, 9603, 9604].map((id) => ({ ...trace, id, name: `Trace ${PAPEL_DE[id]}`, papel: PAPEL_DE[id], tarefa: "Folha A", semProva: null })), opcoes: { tarefas: [], projetos: [], modelos: [] }, stats: { traces: 4, spans: 20, tokens: 4, nanoUsd: 4, durationMs: 4, tools: 4, errors: 0 } } }),
  );
  await page.route("**/api/traces/960*", (route) => {
    const id = Number(new URL(route.request().url()).pathname.split("/")[3]);
    return route.fulfill({ json: { trace: { ...trace, id, name: `Trace ${PAPEL_DE[id]}`, papel: PAPEL_DE[id] }, pai: null, filhos: [] } });
  });
  await page.route("**/api/traces/960*/passos", (route) => route.fulfill({ json: PASSOS }));
  await page.route("**/api/runs/960*/spans/*/io", (route) => {
    const passo = route.request().url().split("/").at(-2)!;
    return route.fulfill({ json: IO[passo] });
  });
}

for (const id of [9601, 9602, 9603, 9604]) {
  test(`TP-11: da lista, um clique na linha do ${PAPEL_DE[id]} (e Enter) abre o trace com 'O trabalho inteiro' e os dois textos à vista`, async ({ page, start }) => {
    const app = await start();
    await cenaLista(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(app.url("/traces"));
    const linha = page.getByTestId("trace-linha").filter({ hasText: `Trace ${PAPEL_DE[id]}` });
    await linha.locator("td").nth(4).click();
    await expect(page).toHaveURL(new RegExp(`/traces/${id}$`));
    await expect(page.getByTestId("passo-todo")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator('[data-bloco="recebeu-tarefa"]')).toBeVisible();
    await expect(page.locator('[data-bloco="entregou"]')).toBeVisible();
    await page.goBack();
    await linha.getByRole("link").first().focus();
    await page.keyboard.press("Enter");
    await expect(page.locator('[data-bloco="entregou"]')).toBeVisible();
  });
}

test("TP-12: uma seta troca o passo do painel, na ordem da lista (sem agrupar por tipo)", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await passo(page, "ls").click();
  await expect(bloco(page, "recebeu")).toContainText("description: Lista os arquivos");
  await page.keyboard.press("ArrowUp");
  await expect(painel(page)).toContainText("Respondeu (texto não registrado)");
  await page.keyboard.press("ArrowUp");
  await expect(bloco(page, "respondeu")).toContainText("Resposta literal.");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(bloco(page, "voltou")).toContainText("a.txt");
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

test("TP-AX: o painel passa no axe nos dois temas (serious e critical)", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  for (const tema of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: tema });
    const r = await new AxeBuilder({ page }).include('[data-testid="painel"]').analyze();
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  }
});

test("TP-15: a chamada de cada ferramenta que o modelo pediu aparece como ele escreveu, sem a embalagem JSON; 'Copiar' leva o mesmo texto e os dados brutos ficam no botão", async ({ page, context, start }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const app = await start();
  await cena(page);
  const pedidos = [msg("tool_call", JSON.stringify({ command: "cd /x\nnpm test", timeout: 5000 }), { name: "Bash" }), msg("tool_call", '{"file_path":"/x/a.ts","limit":5}', { name: "Read" })];
  await page.route("**/api/runs/9600/spans/m2/io", (route) => route.fulfill({ json: { kind: "modelo", input: [msg("tool", "Mudei **`src/a.ts`** e **só isso**.")], output: [msg("thinking", ""), ...pedidos] } }));
  await page.goto(app.url("/traces/9600?span=m2"));
  // código dentro do negrito é código em negrito: nenhuma crase à mostra
  expect(await textoDe(bloco(page, "recebeu").getByTestId("bloco-texto"))).toBe("Mudei src/a.ts e só isso.");
  await expect(bloco(page, "recebeu").locator("strong")).toHaveText(["src/a.ts", "só isso"]);
  await expect(bloco(page, "recebeu").locator("strong code")).toHaveText("src/a.ts");
  // raciocínio sem texto gravado não ganha botão
  await expect(painel(page).getByRole("button", { name: /^Dados brutos/ })).toBeVisible();
  await expect(painel(page).getByRole("button", { name: /^Raciocínio/ })).toHaveCount(0);
  const textos = ["cd /x\nnpm test\n\ntimeout: 5000", "file_path: /x/a.ts\nlimit: 5"];
  const mostra = bloco(page, "respondeu").getByTestId("bloco-texto");
  await expect(mostra).toHaveCount(2);
  expect([await textoDe(mostra.nth(0)), await textoDe(mostra.nth(1))]).toEqual(textos);
  // só código no bloco: a altura é um número inteiro de linhas de 20 px, nenhuma cortada ao meio
  const caixa = bloco(page, "respondeu").locator("[data-caixa]");
  await expect(caixa).toHaveAttribute("data-linha", "20");
  expect((await caixa.evaluate((e) => e.getBoundingClientRect().height)) % 20).toBe(0);
  await bloco(page, "respondeu").getByRole("button", { name: /^Copiar/ }).click();
  await expect(painel(page).locator('[aria-live="polite"]')).toContainText("Copiado");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(textos.join("\n\n"));
  await painel(page).getByRole("button", { name: /^Dados brutos/ }).click();
  await expect(painel(page).locator(".tno-gaveta")).toContainText('file_path');
  await expect(painel(page).locator(".tno-gaveta")).toContainText('\\"limit\\":5');
});
