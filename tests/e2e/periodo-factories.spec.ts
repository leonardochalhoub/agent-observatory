// Periodo factories-desempenho (partes da aba Factories): a lista e a página de uma factory usam o grupo Período da base (Periodo.tsx).
// Semana sem nada no endereço; trocar e o intervalo De e Até vão para o endereço e para a API (from e to); erros do painel não mudam nada;
// o aviso do link inválido. Os nomes saem de tests/e2e/periodo-tela.ts (pt, es e en). A resposta de /api/factories é inventada (Horta).
import { expect, test } from "./app";
import { botao, campo, grupo, idioma, ORDEM, painel, NOMES, personalizado, type Lingua } from "./periodo-tela";
import type { Page } from "@playwright/test";

const LINGUAS: Lingua[] = ["pt", "es", "en"];
const antes = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const factory = (id: string, nome: string, over: Record<string, unknown> = {}) => ({
  id, nome, resumo: `O resumo da ${nome}.`, repos: [id], estado: "parada", agentesAgora: 0, ultimaAtividade: antes(300),
  tarefas: [], concluidas: 0, execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 }, ...over,
});
const br = (iso: string) => iso.split("-").reverse().join("/");
/** A resposta inventada: a Horta tem mais concluídas no mês do que na semana; o rótulo do período vem do próprio pedido. */
const corpo = (periodo: string, de: string | null, ate: string | null) => ({
  periodo: periodo === "intervalo" && de && ate ? { chave: "intervalo", rotulo: `${br(de)} a ${br(ate)}` } : { chave: periodo, rotulo: "01/12/2026 a 31/12/2026" },
  avisos: [],
  factories: [factory("horta", "Factory Horta do Bairro", { estado: "trabalhando", agentesAgora: 1, concluidas: periodo === "mes" ? 5 : 2, execucoes: 9 })],
  sem: factory("sem-factory", "Sem factory", { execucoes: 1 }),
});

/** Abre a página e guarda os pedidos à API (só os parâmetros). */
async function abre(page: Page, app: { url: (p: string) => string }, caminho: string) {
  const pedidos: URLSearchParams[] = [];
  await page.route("**/api/factories*", (rota) => {
    const q = new URL(rota.request().url()).searchParams;
    pedidos.push(q);
    return rota.fulfill({ json: corpo(q.get("periodo") ?? "semana", q.get("from"), q.get("to")) });
  });
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url(caminho));
  return pedidos;
}

for (const l of LINGUAS) {
  test(`PF-1 (${l}): a lista Factories sem período mostra o grupo com os cinco botões na ordem, marca Semana e pede periodo=semana (B-1, B-2, B-13)`, async ({ page, start }) => {
    const app = await start();
    await page.context().addCookies([{ ...idioma(l), url: app.url("/") }]);
    const pedidos = await abre(page, app, "/factories");
    await expect(grupo(page, l).getByRole("button")).toHaveText(ORDEM(l));
    await expect(botao(page, l, "semana")).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => pedidos.at(-1)?.get("periodo")).toBe("semana");
  });
}

test("PF-2 (B-3, B-6): trocar para Mês vai para o endereço e para a página de uma factory, e volta; recarregar mantém o período", async ({ page, start }) => {
  const app = await start();
  const pedidos = await abre(page, app, "/factories");
  await botao(page, "pt", "mes").click();
  await expect(page).toHaveURL(app.url("/factories?periodo=mes"));
  await expect.poll(() => pedidos.at(-1)?.get("periodo")).toBe("mes");
  await page.getByTestId("factory-link").first().click();
  await expect(page).toHaveURL(app.url("/factories/horta?periodo=mes"));
  await expect(botao(page, "pt", "mes")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "← Factories" }).click();
  await expect(page).toHaveURL(app.url("/factories?periodo=mes"));
  await page.reload();
  await expect(botao(page, "pt", "mes")).toHaveAttribute("aria-pressed", "true");
});

test("PF-3 (B-4, B-3): Personalizado com 01/12/2026 e 10/12/2026 põe periodo=intervalo, de e ate no endereço; a API recebe from e to; o botão mostra o intervalo", async ({ page, start }) => {
  const app = await start();
  const pedidos = await abre(page, app, "/factories");
  await personalizado(page, "pt").click();
  await campo(page, "pt", "de").fill("01/12/2026");
  await campo(page, "pt", "ate").fill("10/12/2026");
  await painel(page, "pt").getByRole("button", { name: NOMES.pt.aplicar, exact: true }).click();
  await expect(page).toHaveURL(/periodo=intervalo/);
  await expect(page).toHaveURL(/de=2026-12-01/);
  await expect(page).toHaveURL(/ate=2026-12-10/);
  await expect.poll(() => pedidos.at(-1)?.get("periodo")).toBe("intervalo");
  expect(pedidos.at(-1)?.get("from")).toBe("2026-12-01");
  expect(pedidos.at(-1)?.get("to")).toBe("2026-12-10");
  await expect(personalizado(page, "pt")).toHaveText("Personalizado: 01/12/2026 a 10/12/2026");
  await expect(painel(page, "pt")).toHaveCount(0);
});

test("PF-4 (B-5): data que não existe, De depois de Até e campo vazio dizem o erro, desabilitam Aplicar e não mudam o endereço nem a chamada", async ({ page, start }) => {
  const app = await start();
  const pedidos = await abre(page, app, "/factories");
  await personalizado(page, "pt").click();
  await campo(page, "pt", "de").fill("31/02/2026");
  await campo(page, "pt", "ate").fill("10/12/2026");
  await expect(painel(page, "pt").getByText("Data inválida. Use dd/mm/aaaa.")).toBeVisible();
  await expect(painel(page, "pt").getByRole("button", { name: NOMES.pt.aplicar, exact: true })).toBeDisabled();
  await campo(page, "pt", "de").fill("10/12/2026");
  await campo(page, "pt", "ate").fill("01/12/2026");
  await expect(painel(page, "pt").getByText("De não pode ser depois de Até.")).toBeVisible();
  await campo(page, "pt", "de").fill("");
  await expect(painel(page, "pt").getByText("Preencha De e Até.")).toBeVisible();
  await expect(page).not.toHaveURL(/periodo=intervalo/);
  expect(pedidos.some((q) => q.get("periodo") === "intervalo")).toBe(false);
});

test("PF-5 (legado): um período que não existe no endereço mostra Semana marcada e o aviso do link (B-7)", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/factories?periodo=ano");
  await expect(botao(page, "pt", "semana")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Período do link inválido; mostrando Semana.")).toBeVisible();
});

test("PF-6 (B-4, B-3): a página de uma factory com o intervalo no endereço mostra o intervalo no escopo e pede from e to", async ({ page, start }) => {
  const app = await start();
  const pedidos = await abre(page, app, "/factories/horta?periodo=intervalo&de=2026-12-01&ate=2026-12-10");
  await expect(personalizado(page, "pt")).toHaveAttribute("aria-pressed", "true");
  await expect(grupo(page, "pt")).toHaveAttribute("title", "01/12/2026 a 10/12/2026, vale para as abas");
  await expect.poll(() => pedidos.at(-1)?.get("from")).toBe("2026-12-01");
  expect(pedidos.at(-1)?.get("to")).toBe("2026-12-10");
});
