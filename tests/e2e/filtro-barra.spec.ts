// Tarefa 327, barra única: factory, período e "ao vivo" na faixa, em toda aba. Dados inventados.
import type { Page } from "@playwright/test";
import { resposta } from "./agile-epicos-cena";
import { type App, expect, test } from "./app";
import { cena } from "./dashboard-cena";

test.describe.configure({ timeout: 90_000 });

const COM_PERIODO = [
  "/", "/factories", "/agile", "/agile?visao=quadro", "/agile?visao=backlog", "/agile?visao=tempo", "/agile?visao=relatorios",
  "/agile?visao=como", "/agile?visao=agenda", "/tarefas", "/execucoes", "/traces", "/finops", "/tokenomics", "/desempenho", "/agentes", "/tipos-de-tarefas",
];
const faixa = (page: Page) => page.getByTestId("faixa");
const grupo = (page: Page) => page.getByRole("group", { name: "Período", exact: true });
const vivo = (page: Page) => faixa(page).locator(".ao-vivo");

async function prepara(page: Page) {
  await cena(page);
  await page.route(/\/api\/agile(\?.*)?$/, (r) => r.fulfill({ json: resposta() }));
}
async function abre(page: Page, app: App, rota: string) {
  await page.goto(app.url(rota));
  await expect(vivo(page), `${rota}: o ao vivo está na faixa`).toBeVisible();
  await expect(page.locator(".ao-vivo"), `${rota}: um só ao vivo`).toHaveCount(1);
}
/** Quantas linhas ocupam factory, período e ao vivo (centros a mais de 12 px são linhas diferentes), e os botões do grupo. */
async function medidas(page: Page) {
  const caixas = await Promise.all([faixa(page).getByTestId("faixa-nome"), faixa(page).getByRole("group", { name: "Período", exact: true }), vivo(page)].map((l) => l.boundingBox()));
  const centros = caixas.map((c) => c!.y + c!.height / 2).sort((a, b) => a - b);
  const botoes = await grupo(page).getByRole("button").evaluateAll((els) => els.map((e) => ({ topo: Math.round(e.getBoundingClientRect().top), h: e.getBoundingClientRect().height })));
  return {
    linhas: centros.filter((y, i) => i === 0 || y - centros[i - 1]! > 12).length,
    linhasDoGrupo: new Set(botoes.map((b) => b.topo)).size,
    menorAlvo: Math.min(...botoes.map((b) => b.h)),
  };
}
const rolaDeLado = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test("FB-1 a 1272 × 649, em toda aba: factory, período e ao vivo numa linha da faixa; só Ingestão sem período", async ({ page, start }) => {
  const app = await start();
  await prepara(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  for (const rota of COM_PERIODO) {
    await abre(page, app, rota);
    await expect(grupo(page), `${rota}: um só grupo`).toHaveCount(1);
    await expect(faixa(page).getByRole("group", { name: "Período", exact: true }), `${rota}: o grupo está na faixa`).toBeVisible();
    await expect.poll(async () => (await medidas(page)).linhas, { message: `${rota}: uma linha` }).toBe(1);
    expect((await medidas(page)).linhasDoGrupo, `${rota}: grupo numa linha`).toBe(1);
    expect(await rolaDeLado(page), `${rota}: sem rolagem lateral`).toBeLessThanOrEqual(0);
    await expect(page.getByText(/, vale para as abas/), `${rota}: o escopo saiu da linha`).toBeHidden();
    await expect(grupo(page)).toHaveAttribute("title", /vale para as abas/);
  }
  await abre(page, app, "/ingestao");
  await expect(grupo(page), "/ingestao: sem período").toHaveCount(0);
  await page.goto(app.url("/vigia"));
  await expect(faixa(page)).toBeVisible();
  await expect(grupo(page), "/vigia: período comum").toHaveCount(1);
  await expect(faixa(page).getByRole("group", { name: "Período", exact: true })).toBeVisible();
});

test("FB-2 Épicos a 1272 × 649 não tem rolagem vertical; a 984 a busca do Agile tem 220 px ou mais", async ({ page, start }) => {
  const app = await start();
  await prepara(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await abre(page, app, "/agile");
  await expect(page.locator(".agile-arvore").first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(649);
  await page.setViewportSize({ width: 984, height: 662 });
  await expect.poll(async () => (await page.locator(".agile-busca").boundingBox())!.width).toBeGreaterThanOrEqual(220);
});

test("FB-3 de 900 a 1199 no máximo duas linhas, grupo inteiro numa e alvos de 44 px; a 390 sem rolagem lateral", async ({ page, start }) => {
  const app = await start();
  await prepara(page);
  for (const rota of ["/", "/agile", "/execucoes", "/finops", "/agentes"]) {
    await page.setViewportSize({ width: 1199, height: 662 });
    await abre(page, app, rota);
    for (const largura of [1199, 984, 900]) {
      await page.setViewportSize({ width: largura, height: 662 });
      const onde = `${rota} ${largura}`;
      await expect.poll(async () => (await medidas(page)).linhas, { message: `${onde}: linhas` }).toBeLessThanOrEqual(2);
      const m = await medidas(page);
      expect(m.linhasDoGrupo, `${onde}: grupo numa linha`).toBe(1);
      expect(m.menorAlvo, `${onde}: alvo`).toBeGreaterThanOrEqual(44);
      expect(await rolaDeLado(page), `${onde}: sem rolagem lateral`).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => rolaDeLado(page), { message: `${rota} 390` }).toBeLessThanOrEqual(0);
  }
});

test("FB-4 links das telas levam factory e período (Tarefas, Traces, FinOps); as setas movem o foco no grupo", async ({ page, start }) => {
  const app = await start();
  await prepara(page);
  for (const destino of ["/tarefas", "/traces", "/finops"]) {
    await abre(page, app, "/?periodo=mes&factory=fa-loja");
    // um link sem nada no endereço, posto dentro da tela: só o ouvinte central pode completá-lo
    await page.evaluate((href) => {
      const a = Object.assign(document.createElement("a"), { href, textContent: "link inventado" });
      document.querySelector('[data-testid="shell"]')!.append(a);
    }, destino);
    await page.getByRole("link", { name: "link inventado" }).click();
    await expect.poll(() => new URL(page.url()).pathname).toBe(destino);
    const q = new URL(page.url()).searchParams;
    expect([q.get("factory"), q.get("periodo")], destino).toEqual(["fa-loja", "mes"]);
  }
  await abre(page, app, "/");
  const botao = (nome: string) => grupo(page).getByRole("button", { name: nome, exact: true });
  await botao("Semana").focus();
  await page.keyboard.press("ArrowRight");
  await expect(botao("Mês")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(botao("Semana")).toBeFocused();
});

test("FB-5 Agentes e Tipos usam o período do endereço (padrão Semana) e não têm filtro próprio", async ({ page, start }) => {
  const app = await start();
  for (const [rota, api, chave] of [["/agentes", "/api/agentes", "period"], ["/tipos-de-tarefas", "/api/tipos", "periodo"]] as const)
    for (const [q, esperado] of [["", "semana"], ["?periodo=mes", "mes"]] as const) {
      const pedido = page.waitForRequest((r) => new URL(r.url()).pathname === api);
      await page.goto(app.url(`${rota}${q}`));
      expect(new URL((await pedido).url()).searchParams.get(chave), `${rota}${q}`).toBe(esperado);
      await expect(grupo(page)).toHaveCount(1);
      await expect(faixa(page).getByRole("group", { name: "Período", exact: true })).toBeVisible();
      await expect(page.locator('main input[type="date"]')).toHaveCount(0);
    }
});
