// Periodo factories-desempenho (Desempenho e a faixa): o grupo Período da base fica na faixa do alto, com semana sem nada no endereço,
// intervalo De e Até que vai para /api/desempenho como from e to, erros do painel, a faixa de 40 px numa linha sem cobrir "Mais páginas",
// e o período que segue para a aba seguinte pelo menu. A resposta é a inventada de desempenho-tela-cena.ts (Horta). Nomes em pt, es e en.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { RESPOSTA } from "./desempenho-tela-cena";
import { botao, campo, idioma, LINGUAS_TODAS, NOMES, ORDEM, painel, personalizado, type Lingua } from "./periodo-tela";

/** O grupo Período que fica na faixa (o seletor da faixa, não o da página). */
const naFaixa = (page: Page, l: Lingua) => page.getByTestId("faixa").getByRole("group", { name: NOMES[l].grupo, exact: true });

/** Serve a resposta inventada da rota e guarda os parâmetros de cada pedido. */
async function abre(page: Page, url: string) {
  const pedidos: URLSearchParams[] = [];
  await page.route("**/api/desempenho?*", (rota) => {
    pedidos.push(new URL(rota.request().url()).searchParams);
    return rota.fulfill({ json: RESPOSTA });
  });
  // a página de Factories também pede a lista: uma resposta inventada e vazia (só Sem factory) basta para a faixa existir
  const semFactory = { id: "sem-factory", nome: "Sem factory", resumo: "Trabalho sem factory.", repos: [], estado: "parada", agentesAgora: 0, ultimaAtividade: null, tarefas: [], concluidas: 0, execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 } };
  await page.route("**/api/factories*", (rota) => rota.fulfill({ json: { periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" }, avisos: [], factories: [], sem: semFactory } }));
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(url);
  return pedidos;
}

for (const l of LINGUAS_TODAS) {
  test(`PD-1 (${l}): Desempenho sem período tem o grupo Período na faixa, com os cinco botões na ordem, Semana marcada, e pede periodo=semana (B-1, B-2, B-13)`, async ({ page, start }) => {
    const app = await start();
    await page.context().addCookies([{ ...idioma(l), url: app.url("/") }]);
    const pedidos = await abre(page, app.url("/desempenho?visao=tarefas"));
    await expect(naFaixa(page, l).getByRole("button")).toHaveText(ORDEM(l));
    await expect(naFaixa(page, l).getByRole("button", { name: NOMES[l].botoes.semana, exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => pedidos.at(-1)?.get("periodo")).toBe("semana");
  });
}

test("PD-2 (B-3, B-4): Mês pede periodo=mes; um intervalo De e Até pede periodo=intervalo com from e to em todos os pedidos dele e fica no endereço", async ({ page, start }) => {
  const app = await start();
  const pedidos = await abre(page, app.url("/desempenho?visao=tarefas"));
  await botao(page, "pt", "mes").click();
  await expect(page).toHaveURL(/periodo=mes/);
  await expect.poll(() => pedidos.at(-1)?.get("periodo")).toBe("mes");
  await personalizado(page, "pt").click();
  await campo(page, "pt", "de").fill("01/12/2026");
  await campo(page, "pt", "ate").fill("10/12/2026");
  await painel(page, "pt").getByRole("button", { name: NOMES.pt.aplicar, exact: true }).click();
  await expect(page).toHaveURL(/periodo=intervalo/);
  await expect(page).toHaveURL(/de=2026-12-01/);
  await expect(page).toHaveURL(/ate=2026-12-10/);
  await expect.poll(() => pedidos.at(-1)?.get("periodo")).toBe("intervalo");
  const deIntervalo = pedidos.filter((q) => q.get("periodo") === "intervalo");
  expect(deIntervalo.length).toBeGreaterThan(0);
  for (const q of deIntervalo) {
    expect(q.get("from"), q.toString()).toBe("2026-12-01");
    expect(q.get("to"), q.toString()).toBe("2026-12-10");
  }
});

test("PD-3 (B-5): data que não existe e De depois de Até dizem o erro em Desempenho, desabilitam Aplicar e não pedem o intervalo", async ({ page, start }) => {
  const app = await start();
  const pedidos = await abre(page, app.url("/desempenho?visao=tarefas"));
  await personalizado(page, "pt").click();
  await campo(page, "pt", "de").fill("31/02/2026");
  await campo(page, "pt", "ate").fill("10/12/2026");
  await expect(painel(page, "pt").getByText("Data inválida. Use dd/mm/aaaa.")).toBeVisible();
  await expect(painel(page, "pt").getByRole("button", { name: NOMES.pt.aplicar, exact: true })).toBeDisabled();
  await campo(page, "pt", "de").fill("10/12/2026");
  await campo(page, "pt", "ate").fill("01/12/2026");
  await expect(painel(page, "pt").getByText("De não pode ser depois de Até.")).toBeVisible();
  await expect(page).not.toHaveURL(/periodo=intervalo/);
  expect(pedidos.some((q) => q.get("periodo") === "intervalo")).toBe(false);
});

test("PD-4 (B-7): a 1248 px o grupo da faixa cabe em 40 px numa linha em Factories e em Desempenho, e o clique em Mais páginas abre o menu", async ({ page, start }) => {
  const app = await start();
  for (const caminho of ["/factories", "/desempenho?visao=tarefas"]) {
    await abre(page, app.url(caminho));
    const caixas = await naFaixa(page, "pt").getByRole("button").evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ topo: r.top, altura: r.height, direita: r.right })));
    expect(new Set(caixas.map((c) => c.topo)).size, `${caminho}: uma linha`).toBe(1);
    const grupo = (await naFaixa(page, "pt").boundingBox())!;
    expect(grupo.height, `${caminho}: cabe em 40 px`).toBeLessThanOrEqual(40);
    // teste de clique: o Playwright só clica se o botão for o alvo do ponto; se o grupo cobrir "Mais páginas", o clique falha
    await page.locator("button.mais").click();
    await expect(page.locator("#mais-paginas")).toBeVisible();
    await page.keyboard.press("Escape");
  }
});

test("PD-5 (B-6): Mês escolhido em Factories segue para Desempenho pelo menu, com periodo=mes no endereço", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/factories?periodo=mes"));
  await page.locator("button.mais").click();
  await page.locator("#mais-paginas").getByRole("link", { name: "Desempenho", exact: true }).click();
  await expect(page).toHaveURL(/\/desempenho\?periodo=mes/);
  await expect(botao(page, "pt", "mes")).toHaveAttribute("aria-pressed", "true");
});
