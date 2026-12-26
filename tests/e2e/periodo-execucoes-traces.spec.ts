// Periodo execuções e traces (item 243 v10, parte 3): o grupo Período de Execuções e Traces (o mesmo do Dashboard), a semana por padrão,
// o intervalo De e Até no endereço e nas rotas (from e to), e o select antigo de Traces fora. Servidor real com fixtures inventadas
// (tests/fixtures/make.ts) e relógio fixo (OBS_NOW 2026-12-12 12:00 UTC). Dias civis de São Paulo das sessões de F-TIME:
// time-day 11/12 (em 12/12 01:30 UTC), time-week 06/12, time-month 30/11, time-year 31/12/2025. Semana: 07/12 a 13/12.
// Mensagens esperadas na base: a maioria falha com "element(s) not found" (não há grupo Período em Execuções nem em Traces, e
// o select de Traces ainda existe); PXE-9 passa na base (a busca por id já ignora o período: é guarda). Rode com `-g "PXE-"`.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const grupo = (page: Page) => page.getByRole("group", { name: "Período", exact: true });
const personalizado = (page: Page) => grupo(page).getByRole("button", { name: /^(Personalizado|Custom)/ });
const painel = (page: Page) => page.getByRole("dialog", { name: /^(Personalizado|Custom)$/ });
const campo = (page: Page, nome: "De" | "Até") => painel(page).getByLabel(nome, { exact: true });
const aplicar = (page: Page) => painel(page).getByRole("button", { name: /^(Aplicar|Apply)$/ });
const linhaDeExecucao = (app: { runId: (ext: string) => number }, ext: string) => `[data-testid="run-item"][data-run-id="${app.runId(ext)}"]`;
// o aviso do link inválido (role status): filtra pelo texto, porque a faixa tem outros status
const aviso = (page: Page) => page.getByRole("status").filter({ hasText: "Período do link inválido" });

// o menu da faixa: as abas levam o período junto (B-6)
const aba = (page: Page, nome: string) => page.locator("header.top nav").getByRole("link", { name: nome, exact: true });

test("PXE-1 Execuções sem período: o grupo tem Hoje, Semana, Mês, 6 meses e Personalizado, Semana marcada, nada no endereço, e a lista é a semana (B-1, B-2)", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/execucoes"));
  await expect(grupo(page).getByRole("button")).toHaveText(["24 h", "Hoje", "Ontem", "Semana", "Mês", "6 meses", "12 meses", "Geral", "Personalizado"]);
  await expect(grupo(page).getByRole("button", { name: "Semana", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\/execucoes$/);
  await expect(page.locator(linhaDeExecucao(app, "time-day"))).toHaveCount(1);
  // a execução de 30/11 (SP) é de antes da semana: a lista da semana não a mostra
  await expect(page.locator(linhaDeExecucao(app, "time-month"))).toHaveCount(0);
});

test("PXE-2 Traces sem período: o contador é o da semana (a API com periodo=semana), e o select Período antigo saiu (B-1, B-2)", async ({ page, start }) => {
  const app = await start();
  const semana = (await app.json("/api/traces?limit=200&periodo=semana")).count as number;
  const todas = (await app.json("/api/traces?limit=200")).count as number;
  expect(semana, "a semana tem traces").toBeGreaterThan(0);
  expect(todas, "a lista inteira é maior que a semana").toBeGreaterThan(semana);
  await page.goto(app.url("/traces"));
  await expect(page.getByTestId("traces-contador")).toHaveText(new RegExp(` de ${semana} traces$`));
  await expect(grupo(page).getByRole("button", { name: "Semana", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("select#filtro-periodo")).toHaveCount(0);
});

test("PXE-3 Personalizado em Execuções: abre com De em foco e Até em hoje (12/12/2026); aplica 30/11 a 06/12, põe o intervalo no endereço, manda from e to e fecha (B-3)", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(new Date("2026-12-12T15:00:00Z"));
  await page.goto(app.url("/execucoes"));
  await personalizado(page).click();
  await expect(painel(page)).toBeVisible();
  await expect(campo(page, "De")).toBeFocused();
  await expect(campo(page, "Até")).toHaveValue("12/12/2026");
  await campo(page, "De").fill("30/11/2026");
  await campo(page, "Até").fill("06/12/2026");
  const pedido = page.waitForRequest((r) => r.url().includes("/api/runs") && r.url().includes("from=2026-11-30") && r.url().includes("to=2026-12-06"));
  await aplicar(page).click();
  await pedido;
  await expect(page).toHaveURL(/\/execucoes\?periodo=intervalo&de=2026-11-30&ate=2026-12-06$/);
  await expect(painel(page)).toHaveCount(0);
  await expect(personalizado(page)).toHaveAccessibleName("Personalizado: 30/11/2026 a 06/12/2026");
  await expect(page.locator(linhaDeExecucao(app, "time-month"))).toHaveCount(1);
  await expect(page.locator(linhaDeExecucao(app, "time-day"))).toHaveCount(0);
});

test("PXE-4 Traces com intervalo no endereço: a API recebe from e to e o contador é o do intervalo (B-3)", async ({ page, start }) => {
  const app = await start();
  const esperado = (await app.json("/api/traces?limit=200&periodo=intervalo&from=2026-11-30&to=2026-12-06")).count as number;
  const pedido = page.waitForRequest((r) => r.url().includes("/api/traces") && r.url().includes("from=2026-11-30") && r.url().includes("to=2026-12-06"));
  await page.goto(app.url("/traces?periodo=intervalo&de=2026-11-30&ate=2026-12-06"));
  await pedido;
  await expect(page.getByTestId("traces-contador")).toHaveText(new RegExp(` de ${esperado} traces$`));
  await expect(personalizado(page)).toHaveAccessibleName("Personalizado: 30/11/2026 a 06/12/2026");
});

test("PXE-5 erros do painel: vazio, data que não existe, De depois de Até e Até depois de hoje; campo com aria-invalid, Aplicar desligado e nada muda (B-4)", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(new Date("2026-12-12T15:00:00Z"));
  const pedidos: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/runs")) pedidos.push(new URL(r.url()).search);
  });
  await page.goto(app.url("/execucoes"));
  await personalizado(page).click();
  await campo(page, "De").fill("");
  await expect(page.getByText("Preencha De e Até.")).toBeVisible();
  await expect(aplicar(page)).toBeDisabled();
  await campo(page, "De").fill("31/02/2026");
  await expect(page.getByText("Data inválida. Use dd/mm/aaaa.")).toBeVisible();
  await expect(campo(page, "De")).toHaveAttribute("aria-invalid", "true");
  await campo(page, "De").fill("12/12/2026");
  await campo(page, "Até").fill("10/12/2026");
  await expect(page.getByText("De não pode ser depois de Até.")).toBeVisible();
  await campo(page, "De").fill("01/12/2026");
  await campo(page, "Até").fill("20/12/2026");
  await expect(page.getByText("Até não pode ser depois de hoje.")).toBeVisible();
  await expect(campo(page, "Até")).toHaveAttribute("aria-invalid", "true");
  await expect(aplicar(page)).toBeDisabled();
  await expect(page).toHaveURL(/\/execucoes$/);
  expect(pedidos.filter((s) => s.includes("from="))).toEqual([]);
});

test("PXE-6 Esc fecha o painel e devolve o foco a Personalizado; clique fora fecha sem mudar o período (B-5)", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/execucoes"));
  await personalizado(page).click();
  await expect(painel(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(painel(page)).toHaveCount(0);
  await expect(personalizado(page)).toBeFocused();
  await personalizado(page).click();
  await expect(painel(page)).toBeVisible();
  // o clique fora vai ao documento: o topo da página é a faixa (pointer-events), então o pointerdown sai direto do corpo
  await page.mouse.click(5, 400);
  await expect(painel(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/execucoes$/);
  await expect(grupo(page).getByRole("button", { name: "Semana", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("PXE-7 Hoje, Semana, Mês e 6 meses trocam o período e tiram de/ate do endereço; o período fica ao recarregar e vale ao ir para a aba seguinte e ao voltar (B-6)", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/execucoes"));
  await grupo(page).getByRole("button", { name: "Mês", exact: true }).click();
  await expect(page).toHaveURL(/\/execucoes\?periodo=mes$/);
  await page.reload();
  await expect(grupo(page).getByRole("button", { name: "Mês", exact: true })).toHaveAttribute("aria-pressed", "true");
  await aba(page, "Traces").click();
  await expect(page).toHaveURL(/\/traces\?periodo=mes$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/execucoes\?periodo=mes$/);
  await grupo(page).getByRole("button", { name: "Semana", exact: true }).click();
  await expect(page).toHaveURL(/\/execucoes$/);
});

test("PXE-8 entrada ruim vira Semana com aviso (role status): período que não existe, e intervalo com De depois de Até (B-7)", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/traces?periodo=ano"));
  await expect(grupo(page).getByRole("button", { name: "Semana", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(aviso(page)).toHaveText("Período do link inválido; mostrando Semana.");
  await page.goto(app.url("/execucoes?periodo=intervalo&de=2026-12-11&ate=2026-12-01"));
  await expect(grupo(page).getByRole("button", { name: "Semana", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(aviso(page)).toHaveText("Período do link inválido; mostrando Semana.");
  await expect(page.locator(linhaDeExecucao(app, "time-day"))).toHaveCount(1);
});

test("PXE-9 abrir uma execução fora da semana por id (?run=) não mostra 'Execução não encontrada.': a busca por id ignora o período (B-9)", async ({ page, start }) => {
  const app = await start();
  const id = app.runId("time-month");
  const achada = await app.json(`/api/runs?id=${id}&limit=1&periodo=semana`);
  expect(achada.runs.map((r: any) => r.id)).toEqual([id]);
  await page.goto(app.url(`/execucoes?run=${id}`));
  await expect(page.getByText("Execução não encontrada.")).toHaveCount(0);
});

for (const [largura, altura] of [
  [1248, 790],
  [984, 662],
] as const) {
  test(`PXE-10 a ${largura} × ${altura}: o grupo Período fica na faixa numa linha só, dentro da janela, sem cobrir "Mais páginas"; a primeira linha da lista não desce (B-10)`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: largura, height: altura });
    for (const caminho of ["/execucoes", "/traces"]) {
      await page.goto(app.url(caminho));
      // tarefa 327: o grupo chega à faixa depois de montar; só então se mede
      await expect(page.getByTestId("faixa").getByRole("group", { name: "Período", exact: true }), caminho).toBeVisible();
      const caixa = await grupo(page).boundingBox();
      expect(caixa!.height, `${caminho}: altura do grupo`).toBeLessThanOrEqual(largura < 1200 ? 44 : 40); // alvo de toque abaixo de 1200
      const botoes = await grupo(page).getByRole("button").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()));
      expect(new Set(botoes.map((b) => Math.round(b.top))).size, `${caminho}: uma linha`).toBe(1);
      expect(Math.max(...botoes.map((b) => b.right)), `${caminho}: dentro da janela`).toBeLessThanOrEqual(largura);
      const mais = await page.getByRole("button", { name: /Mais páginas/ }).first().boundingBox();
      const sobre = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) =>
        a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      expect(sobre(caixa!, mais!), `${caminho}: não cobre Mais páginas`).toBe(false);
    }
    await page.goto(app.url("/execucoes"));
    const primeira = await page.getByTestId("run-item").first().boundingBox();
    if (largura === 1248) expect(primeira!.y + primeira!.height, "primeira linha cabe a 1248 × 790").toBeLessThanOrEqual(altura);
  });
}

test("PXE-11 nomes para leitor de tela: grupo Período; Personalizado com aria-haspopup e aria-expanded; painel Personalizado; axe sem violação grave no painel aberto (B-11)", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/traces"));
  await expect(personalizado(page)).toHaveAttribute("aria-haspopup", "dialog");
  await expect(personalizado(page)).toHaveAttribute("aria-expanded", "false");
  await personalizado(page).click();
  await expect(personalizado(page)).toHaveAttribute("aria-expanded", "true");
  await expect(painel(page)).toBeVisible();
  const r = await new AxeBuilder({ page }).include(".periodo").analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
});

test("PXE-12 textos em es e en: Hoy, Semana, Mes, 6 meses, Personalizado; em en, Today, Week, Month, 6 months, Custom e mm/dd/yyyy no campo (B-12)", async ({ page, start, context }) => {
  const app = await start();
  // o idioma vai no cookie de idioma (COOKIE_IDIOMA em src/lib/idioma.ts: "obs-idioma-escolhido")
  await context.addCookies([{ name: "obs-idioma-escolhido", value: "es", url: app.origin }]);
  await page.goto(app.url("/execucoes"));
  await expect(page.getByRole("group", { name: "Período", exact: true }).getByRole("button")).toHaveText(["24 h", "Hoy", "Ayer", "Semana", "Mes", "6 meses", "12 meses", "Todo", "Personalizado"]);
  await context.addCookies([{ name: "obs-idioma-escolhido", value: "en", url: app.origin }]);
  await page.goto(app.url("/execucoes"));
  await expect(page.getByRole("group", { name: "Period", exact: true }).getByRole("button")).toHaveText(["24 h", "Today", "Yesterday", "Week", "Month", "6 months", "12 months", "All time", "Custom"]);
  await page.getByRole("group", { name: "Period", exact: true }).getByRole("button", { name: "Custom" }).click();
  await expect(painel(page).getByLabel("From", { exact: true })).toHaveAttribute("placeholder", "mm/dd/yyyy");
});
