// T308 agentes-lista: a página /agentes no navegador. A conta vem de tests/fixtures/agentes-lista.ts pelo page.route (dados inventados); cada número esperado tem a conta ao lado.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, REPO, test } from "./app";
import { LINHAS } from "../fixtures/agentes-lista";

const TABELA = JSON.parse(readFileSync(join(REPO, "tests/fixtures/idioma/agentes.json"), "utf8")) as Record<string, string[]>;
const CONTA = { rows: LINHAS, catalogoLido: true };
// o nome do agente é o botão do cabeçalho da linha (rowheader); os cartões a 390 não entram aqui
// a tabela da lista, sem as tabelas dos rankings (folha agentes-rankings)
const LISTA = (page: Page) => page.getByRole("region", { name: "Lista de agentes" });
const NOMES = (page: Page) => LISTA(page).getByRole("table").getByRole("rowheader").getByRole("button").allTextContents();

async function mocka(page: Page, pedidos?: { n: number }) {
  await page.route("**/api/agentes**", (r) => {
    if (pedidos) pedidos.n++;
    return r.fulfill({ json: CONTA });
  });
}

test("LS-1: o três pontos lista Desempenho, Ingestão, Agentes, Bots, Tipos de Tarefas e Linhagem; Agentes abre /agentes; Hoje pede period=dia", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  await mocka(page);
  await page.goto(app.url("/desempenho"));
  await page.getByRole("button", { name: /Mais páginas: Desempenho, Ingestão, Agentes, Bots, Tipos de Tarefas, Linhagem e Vigia/ }).click();
  const links = page.locator("#mais-paginas a");
  await expect(links).toHaveCount(9); // nove cartões (Vigia, Teste Simples e Factory School entraram depois de Linhagem): a página atual não sai da lista
  await expect(links.nth(0)).toContainText("Desempenho");
  await expect(links.nth(1)).toContainText("Ingestão");
  await expect(links.nth(2)).toContainText("Agentes");
  await links.nth(2).click();
  await expect(page).toHaveURL(/\/agentes$/);
  await expect(page.getByRole("heading", { level: 1, name: "Agentes" })).toBeVisible();
  // tarefa 327: o período é o da faixa; o botão Hoje manda period=dia para a rota
  const pedido = page.waitForRequest((r) => r.url().includes("/api/agentes") && r.url().includes("period=dia"));
  await page.getByRole("group", { name: "Período", exact: true }).getByRole("button", { name: "Hoje", exact: true }).click();
  await pedido;
  await ctx.close();
});

test("LS-2: a linha-resumo, as linhas, os números e o nunca chamado batem com a conta inventada", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  await mocka(page);
  await page.goto(app.url("/agentes"));
  // 4 agentes (R1, R2, R3, R4); 3 chamados; 1 nunca chamado; 41 execuções sem especialidade (R5)
  // o resumo traz o botão das execuções sem especialidade (desenho, B-7): a frase tem duas partes
  await expect(page.locator(".agentes-resumo")).toContainText("4 agentes · 3 chamados · 1 nunca chamado");
  await expect(page.getByRole("button", { name: "41 execuções sem especialidade" })).toBeVisible();
  const tabela = LISTA(page).getByRole("table");
  // R1 (frontend): 214 chamadas; tokens 132 = 100 + 20 + 3 + 4 + 5; custo 90 US$ (90.000.000.000 nano); mediana 1080 s = 18 min; p90 3120 s = 52 min; p99 5760 s = 1 h 36; 201 casos
  const front = tabela.getByRole("row", { name: /frontend/ });
  await expect(front).toContainText("214");
  await expect(front).toContainText("132");
  await expect(front).toContainText("≈ US$ 90,00");
  await expect(front).toContainText("p90 52 min · p99 1 h 36 · 201 casos");
  await expect(front).toContainText("18 min");
  // R2 (dados): 71 chamadas sem preço: custo é sem dado, nunca zero
  await expect(tabela.getByRole("row", { name: /dados/ }).getByText("sem dado", { exact: true })).toBeVisible();
  // R3 (revisão de código): 4 casos, então mostra o maior (900 s = 15 min) e não p90 nem p99
  const revisao = tabela.getByRole("row", { name: /revisão de código/ });
  await expect(revisao).toContainText("maior 15 min · 4 casos");
  await expect(revisao).not.toContainText("p90");
  // R4 (segurança): nunca chamado em tokens, custo, modelos, temperaturas, tempo e última vez: seis células; chamadas 0 é a contagem
  const nunca = tabela.getByRole("row", { name: /segurança/ });
  await expect(nunca.getByText("nunca chamado", { exact: true })).toHaveCount(6);
  // R5: sem especialidade, fora dos agentes e à parte; recolhida a lista não a mostra
  await expect(tabela.getByText("⚠ sem especialidade")).toHaveCount(0);
  await page.getByRole("button", { name: /Ver a lista inteira/ }).click();
  await expect(tabela.getByText("⚠ sem especialidade")).toBeVisible();
  // total das linhas mostradas: chamadas 214 + 71 + 9 + 0 + 41 = 335; tokens 132 + 15 + 2 + 0 + 1.100 = 1.249; custo 90 + 1 + 0 + 2 = 93 US$, e 1 sem dado fora da soma
  await expect(page.getByText(/335 chamadas · 1\.249 tokens · US\$ 93,00/)).toBeVisible();
  await expect(page.getByText(/1 sem dado de custo fora da soma/)).toBeVisible();
  await ctx.close();
});

test("LS-3: ordem por custo nos dois sentidos, e busca por modelo, temperatura e número de tarefa", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  await mocka(page);
  await page.goto(app.url("/agentes"));
  const custo = page.getByRole("columnheader", { name: /Custo/ }).getByRole("button");
  await custo.click(); // primeiro clique: números em maior primeiro
  // 90 (frontend), 1 (revisão de código), 0 (segurança); sem dado (dados) no fim
  expect(await NOMES(page)).toEqual(["frontend", "revisão de código", "segurança", "dados"]);
  await custo.click(); // segundo clique inverte
  expect(await NOMES(page)).toEqual(["segurança", "revisão de código", "frontend", "dados"]);
  const busca = page.getByRole("searchbox", { name: "Buscar" });
  await busca.fill("haiku"); // R1, R2 e R5 têm Haiku; a linha sem especialidade (R5) aparece no fim
  expect(await NOMES(page)).toEqual(["frontend", "dados", "⚠ sem especialidade"]);
  await expect(page.getByText("2 de 4 agentes")).toBeVisible();
  await busca.fill("medium"); // temperatura: R1 (88), R3 (5) e R5 (11); ordem asc por custo: R3 (1) antes de R1 (90)
  expect(await NOMES(page)).toEqual(["revisão de código", "frontend", "⚠ sem especialidade"]);
  await busca.fill("117"); // tarefa 117 só em R3
  expect(await NOMES(page)).toEqual(["revisão de código"]);
  await ctx.close();
});

test("LS-4: Pausar segura a atualização ao vivo; Retomar a devolve", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  const pedidos = { n: 0 };
  await mocka(page, pedidos);
  await page.goto(app.url("/agentes"));
  await expect.poll(() => pedidos.n).toBeGreaterThan(0);
  // o controle de pausa mora dentro da pílula: abre a pílula ("Abrir a pausa e os tempos") e só então clica
  const pilula = () => page.getByRole("button", { name: /Abrir a pausa e os tempos/ }).click();
  await pilula();
  await page.getByRole("button", { name: /Pausar atualização/ }).click();
  const antes = pedidos.n;
  await page.waitForTimeout(20_000); // intervalo padrão do ao vivo (ver TEMPOS_ATUALIZAR_S em data.ts): pelo menos uma atualização em 20 s, se não estivesse pausado
  expect(pedidos.n).toBe(antes);
  // se a pílula ficou aberta depois do clique, o botão já está à vista; abrir de novo a fecharia
  const retomar = page.getByRole("button", { name: /Retomar atualização/ });
  if (!(await retomar.isVisible())) await pilula();
  await retomar.click();
  await expect.poll(() => pedidos.n, { timeout: 25_000 }).toBeGreaterThan(antes);
  await ctx.close();
});

test("LS-5: nos três idiomas, cabeçalho, nunca chamado e números seguem a tabela e o padrão do idioma", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  await mocka(page);
  const idiomas = [
    { cod: "es", i: 0, local: "es-ES" },
    { cod: "en", i: 1, local: "en-US" },
  ];
  for (const { cod, i, local } of idiomas) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: cod, url: app.url("/") }]);
    await page.goto(app.url("/agentes"));
    // os textos vêm da tabela, pela posição do idioma: o teste não escreve texto à mão
    // o nome da região vem traduzido ("List of agents" em inglês): a busca usa o texto do idioma
    const tabela = page.getByRole("region", { name: TABELA["Lista de agentes"]![i]! }).getByRole("table");
    await expect(tabela.getByRole("columnheader", { name: new RegExp(TABELA["Tempo mediano"]![i]!) })).toBeVisible();
    await expect(tabela.getByText(TABELA["nunca chamado"]![i]!, { exact: true })).toHaveCount(6);
    // o custo segue o padrão do idioma (dólar sempre com US$, duas casas); o total vem recolhido e aberto logo abaixo
    // mesma opção de format.ts (useGrouping "always"): o espanhol também põe ponto no milhar de 4 dígitos (1.249)
    const fmt = (n: number, c = 0) => new Intl.NumberFormat(local, { useGrouping: "always", minimumFractionDigits: c, maximumFractionDigits: c }).format(n);
    await expect(tabela.getByText(`≈ US$ ${fmt(90, 2)}`)).toBeVisible();
    // texto literal (sem regex): "Ver la lista entera (" é só o começo do nome, e o nome casa por substring
    await page.getByRole("button", { name: TABELA["Ver a lista inteira ({n})"]![i]!.split("{n}")[0]! }).click();
    // 1.249 tokens com o separador do idioma
    await expect(page.getByText(new RegExp(`${fmt(335)} .*${fmt(1249)}`))).toBeVisible();
    // papel em maiúsculas e modelo em negrito, nos três idiomas
    await expect(tabela.getByText("WORKER").first()).toBeVisible();
    await expect(tabela.locator("b", { hasText: "Haiku 5.5" }).first()).toHaveCSS("font-weight", /^(600|700|bold)$/);
  }
  await ctx.close();
});

test("LS-7: com erro do servidor, a página mostra a falha e nenhuma linha; nunca chamado e zero não aparecem", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  await page.route("**/api/agentes**", (r) => r.fulfill({ status: 500, body: "erro" }));
  await page.goto(app.url("/agentes"));
  await expect(page.getByRole("button", { name: /tentar/i })).toBeVisible(); // B-2: falha com nova tentativa
  await expect(LISTA(page).getByRole("table").getByRole("row")).toHaveCount(1); // só o cabeçalho
  await expect(page.getByText("nunca chamado", { exact: true })).toHaveCount(0);
  await ctx.close();
});

test("LS-6: 1272 com o começo sem rolar; 984 com seis colunas sem rolagem; 390 com cartões e alvos de 44 px", async ({ browser, start }) => {
  const app = await start();
  const ctx = await browser.newContext({ viewport: { width: 1272, height: 649 } });
  const page = await ctx.newPage();
  await mocka(page);
  await page.goto(app.url("/agentes"));
  // 1272 × 649: a primeira linha de agente cabe dentro da tela, sem rolar a página (A-7 do desenho: os rankings sobem acima da lista)
  const primeira = (await LISTA(page).getByRole("table").getByRole("row").nth(1).boundingBox())!; // linha 0 é o cabeçalho
  expect(primeira.y + primeira.height).toBeLessThanOrEqual(649);
  // 984 × 662: seis colunas visíveis e a tabela sem rolagem horizontal
  await page.setViewportSize({ width: 984, height: 662 });
  await expect(LISTA(page).locator("thead th:visible")).toHaveCount(6);
  expect(await LISTA(page).locator("table").first().evaluate((t) => t.scrollWidth <= t.parentElement!.clientWidth + 1)).toBe(true);
  // 390 × 844: sem tabela; quatro cartões; "Ver a lista inteira" com 44 px ou mais; a página não rola na horizontal
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(LISTA(page).locator("table").first()).toBeHidden();
  await expect(page.locator(".cartao-agente")).toHaveCount(4);
  const ver = (await page.getByRole("button", { name: /Ver a lista inteira/ }).boundingBox())!;
  expect(ver.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await ctx.close();
});
