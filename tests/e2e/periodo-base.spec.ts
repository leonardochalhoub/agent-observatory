// Periodo base (item 243 v10, parte 1): o filtro de período comum no Dashboard, com Personalizado (De e Até), o endereço que leva o período às abas,
// e os nomes para leitor de tela. Dados inventados: /api/dashboard e /api/quadro são respostas falsas (`cena`), e o intervalo tem rótulo fixo.
// Janelas da amostra: faixa a 1248 × 790 e 984 × 662. Textos em pt, es e en. Cada teste tem a sua carga de página.
// Mensagens esperadas na base: PB-1 "expected 4 to equal 5" (só Hoje, Semana, Mês e 6 meses; sem Personalizado);
// PB-2 "element(s) not found" (não há painel Personalizado); PB-3 "waiting for request" (sem from e to); PB-4 os erros não existem;
// PB-5 a 6 não existe. Os de endereço e de idioma falham do mesmo jeito.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { cena, dashboardFalso } from "./dashboard-cena";

const INTERVALO = { chave: "intervalo", de: "2026-12-01T03:00:00.000Z", ate: "2026-12-11T03:00:00.000Z", rotulo: "01/12/2026 a 10/12/2026" };
// a resposta de `/api/dashboard` para o intervalo; os outros períodos seguem a resposta da amostra
const porPeriodo = (p: string) => (p === "intervalo" ? dashboardFalso("intervalo", { periodo: INTERVALO }) : dashboardFalso(p));

const grupo = (page: Page, nome = "Período") => page.getByRole("group", { name: nome, exact: true });
const botao = (page: Page, nome: string) => grupo(page).getByRole("button", { name: nome, exact: true });
// o nome do botão vira "Personalizado: 01/12/2026 a 10/12/2026" quando há intervalo; em en, o nome é Custom
const personalizado = (page: Page) => page.getByRole("group", { name: /^(Período|Period)$/ }).getByRole("button", { name: /^(Personalizado|Custom)/ });
const painel = (page: Page, nome = "Personalizado") => page.getByRole("dialog", { name: nome, exact: true });

test("PB-1 o grupo Período tem Hoje, Semana, Mês, 6 meses e Personalizado; a 1248 px numa linha, a 984 px dentro da janela e com toque de 44 px; Semana marcada sem nada no endereço; o escopo diz que vale para as abas (B-1, B-11, R-2)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: porPeriodo });
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/"));
  await expect(grupo(page).getByRole("button")).toHaveText(["24 h", "Hoje", "Ontem", "Semana", "Mês", "6 meses", "12 meses", "Geral", "Personalizado"]);
  await expect(botao(page, "Semana")).toHaveAttribute("aria-pressed", "true");
  await expect(grupo(page)).toHaveAttribute("title", "Semana, vale para as abas");
  const caixas = () => grupo(page).getByRole("button").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ topo: r.top, esquerda: r.left, direita: r.right, altura: r.height })));
  const largo = await caixas();
  // 1248 px: os cinco na mesma linha (mesmo topo) e dentro da janela
  expect(new Set(largo.map((c) => c.topo)).size, "uma linha a 1248").toBe(1);
  for (const c of largo) expect(c.esquerda >= 0 && c.direita <= 1248, "dentro de 1248").toBe(true);
  await page.setViewportSize({ width: 984, height: 662 });
  for (const c of await caixas()) {
    expect(c.esquerda >= 0 && c.direita <= 984, "dentro de 984").toBe(true);
    expect(c.altura, "toque de 44 px a 984").toBeGreaterThanOrEqual(44);
  }
});

test("PB-2 Personalizado abre o painel com De e Até em dd/mm/aaaa, com o foco em De; o botão diz que abre um painel (B-2, B-12)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: porPeriodo });
  await page.goto(app.url("/"));
  await personalizado(page).click();
  await expect(painel(page)).toBeVisible();
  await expect(painel(page).getByLabel("De", { exact: true })).toBeFocused();
  await expect(painel(page).getByLabel("De", { exact: true })).toHaveAttribute("placeholder", "dd/mm/aaaa");
  await expect(painel(page).getByLabel("Até", { exact: true })).toHaveAttribute("placeholder", "dd/mm/aaaa");
  await expect(personalizado(page)).toHaveAttribute("aria-haspopup", "dialog");
  await expect(personalizado(page)).toHaveAttribute("aria-expanded", "true");
});

test("PB-3 um intervalo válido muda os dados: o endereço leva periodo, de e ate; a API recebe from e to; o texto do período mostra o intervalo (B-3)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: porPeriodo });
  await page.goto(app.url("/"));
  await personalizado(page).click();
  await painel(page).getByLabel("De", { exact: true }).fill("01/12/2026");
  await painel(page).getByLabel("Até", { exact: true }).fill("10/12/2026");
  const pedido = page.waitForRequest((r) => r.url().includes("/api/dashboard") && r.url().includes("from=2026-12-01") && r.url().includes("to=2026-12-10"));
  await painel(page).getByRole("button", { name: "Aplicar", exact: true }).click();
  await pedido;
  await expect(page).toHaveURL(/periodo=intervalo&de=2026-12-01&ate=2026-12-10/);
  await expect(page.getByTestId("dashboard-periodo")).toContainText("01/12/2026 a 10/12/2026");
  await expect(personalizado(page)).toHaveAttribute("aria-pressed", "true");
  await expect(painel(page)).toBeHidden();
});

test("PB-4 data que não existe, De depois de Até e Até no futuro dizem o erro, marcam o campo, desligam Aplicar e não mudam o endereço (A-1, B-4)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: porPeriodo });
  await page.goto(app.url("/"));
  const antes = page.url();
  await personalizado(page).click();
  await painel(page).getByLabel("De", { exact: true }).fill("31/02/2026");
  await expect(painel(page).getByText("Data inválida. Use dd/mm/aaaa.")).toBeVisible();
  await expect(painel(page).getByLabel("De", { exact: true })).toHaveAttribute("aria-invalid", "true");
  await expect(painel(page).getByRole("button", { name: "Aplicar", exact: true })).toBeDisabled();
  await painel(page).getByLabel("De", { exact: true }).fill("10/12/2026");
  await painel(page).getByLabel("Até", { exact: true }).fill("01/12/2026");
  await expect(painel(page).getByText("De não pode ser depois de Até.")).toBeVisible();
  await painel(page).getByLabel("Até", { exact: true }).fill("01/01/2099");
  await expect(painel(page).getByText("Até não pode ser depois de hoje.")).toBeVisible();
  expect(page.url()).toBe(antes);
});

test("PB-5 Esc fecha o painel e devolve o foco a Personalizado; clicar fora fecha sem mudar o período (B-5)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: porPeriodo });
  await page.goto(app.url("/"));
  await personalizado(page).click();
  await page.keyboard.press("Escape");
  await expect(painel(page)).toBeHidden();
  await expect(personalizado(page)).toBeFocused();
  await personalizado(page).click();
  await expect(painel(page)).toBeVisible();
  // tarefa 327: o painel abre da faixa por cima da direita desta linha; o clique fora é na ponta esquerda
  await page.getByTestId("dashboard-periodo").click({ position: { x: 4, y: 4 } }); // texto parado: os cartões viraram links
  await expect(painel(page)).toBeHidden();
  await expect(botao(page, "Semana")).toHaveAttribute("aria-pressed", "true");
  expect(page.url()).not.toContain("periodo=");
});

test("PB-6 escolher um botão troca o período, mantém a factory do endereço e volta ao recarregar; Semana sai do endereço (B-6, R-3)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: porPeriodo });
  await page.goto(app.url("/?factory=fa-loja"));
  await botao(page, "Mês").click();
  await expect(page).toHaveURL(/periodo=mes/);
  await expect(page).toHaveURL(/factory=fa-loja/);
  await page.reload();
  await expect(botao(page, "Mês")).toHaveAttribute("aria-pressed", "true");
  await botao(page, "Semana").click();
  await expect(page).not.toHaveURL(/periodo=/);
  await expect(page).toHaveURL(/factory=fa-loja/);
});

test("PB-7 período que não existe, ou intervalo com data inválida ou invertida, mostra Semana e o aviso da amostra (B-7)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: porPeriodo });
  for (const q of ["?periodo=ano", "?periodo=intervalo&de=2026-02-30&ate=2026-03-01", "?periodo=intervalo&de=2026-12-10&ate=2026-12-01"]) {
    await page.goto(app.url(`/${q}`));
    await expect(botao(page, "Semana"), q).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Período do link inválido; mostrando Semana."), q).toBeVisible();
  }
});

test("PB-8 os links das abas levam o período e a factory; o intervalo vai junto com de e ate; Ingestão, no menu, não leva período (B-10, R-3)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: porPeriodo });
  await page.goto(app.url("/?periodo=mes&factory=fa-loja"));
  const abas = page.getByRole("navigation", { name: "Principal" });
  await expect(abas.getByRole("link", { name: /^Tarefas/ })).toHaveAttribute("href", /periodo=mes/);
  await expect(abas.getByRole("link", { name: /^Tarefas/ })).toHaveAttribute("href", /factory=fa-loja/);
  await page.goto(app.url("/?periodo=intervalo&de=2026-12-01&ate=2026-12-10"));
  await expect(page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: /^Traces/ })).toHaveAttribute("href", /de=2026-12-01&ate=2026-12-10/);
  await page.getByRole("button", { name: /^Mais páginas/ }).click();
  await expect(page.locator("#mais-paginas a[href^='/desempenho']")).toHaveAttribute("href", /periodo=intervalo/);
  await expect(page.locator("#mais-paginas a[href^='/ingestao']")).not.toHaveAttribute("href", /periodo=/);
});

test("PB-9 leitor de tela: o grupo se chama Período, o botão Personalizado abre um painel, e o painel aberto não tem violação grave no axe (B-12)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: porPeriodo });
  await page.goto(app.url("/"));
  await expect(grupo(page)).toBeVisible();
  await personalizado(page).click();
  await expect(painel(page)).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include(".periodo").analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
});

test("PB-10 em es e en os botões, o painel e os erros saem no idioma, e o campo de data segue o de cada um (B-13)", async ({ page, start }) => {
  const app = await start();
  await cena(page, { dashboard: porPeriodo });
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "es", url: app.url("/") }]);
  await page.goto(app.url("/"));
  await expect(grupo(page, "Período").getByRole("button")).toHaveText(["24 h", "Hoy", "Ayer", "Semana", "Mes", "6 meses", "12 meses", "Todo", "Personalizado"]);
  await personalizado(page).click();
  await painel(page).getByLabel("Desde", { exact: true }).fill("31/02/2026");
  await expect(painel(page).getByText("Fecha no válida. Usa dd/mm/aaaa.")).toBeVisible();
  await page.context().clearCookies();
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "en", url: app.url("/") }]);
  await page.goto(app.url("/"));
  await expect(grupo(page, "Period").getByRole("button")).toHaveText(["24 h", "Today", "Yesterday", "Week", "Month", "6 months", "12 months", "All time", "Custom"]);
  await personalizado(page).click();
  await expect(painel(page, "Custom").getByLabel("From", { exact: true })).toHaveAttribute("placeholder", "mm/dd/yyyy");
  await painel(page, "Custom").getByLabel("From", { exact: true }).fill("31/02/2026");
  await expect(painel(page, "Custom").getByText("Invalid date. Use mm/dd/yyyy.")).toBeVisible();
});
