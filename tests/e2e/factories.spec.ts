// F17 aba-factories: /factories (um cartão por factory) e /factories/<id> (o que ela faz agora, os números e as tarefas).
// A resposta de /api/factories é sintética, com a forma do contrato; os dados reais ficam só na máquina do dono.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const AGORA = Date.now();
const antes = (min: number) => new Date(AGORA - min * 60_000).toISOString();
// sem marco (traço nas colunas Pedida, Começou e Concluída); o protótipo lê x.marcos em toda tarefa da factory
const MARCOS = { pedida: null, comecou: null, esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: null, cancelada: null };
const tarefa = (numero: number, titulo: string, estado: string, over: Record<string, unknown> = {}) => ({ numero, titulo, estado, atualizadaEm: antes(numero * 10), execucoes: 2, agora: false, marcos: MARCOS, ...over });
const factory = (id: string, nome: string, over: Record<string, unknown> = {}) => ({
  id, nome, resumo: `O resumo da ${nome}, com uma frase comprida que não cabe inteira na largura de um cartão da lista.`, repos: [id], estado: "parada", agentesAgora: 0, ultimaAtividade: antes(300),
  tarefas: [], concluidas: 0, execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 }, ...over,
});
const HORTA = factory("horta", "Factory Horta do Bairro", {
  estado: "trabalhando", agentesAgora: 3, ultimaAtividade: antes(1), execucoes: 1188, nanoUsd: 663_490_000_000, tokens: 3_536_207_097, concluidas: 11,
  tarefas: [
    ...Array.from({ length: 11 }, (_, i) => tarefa(30 + i, `Tarefa pronta ${30 + i}`, "done")),
    tarefa(20, "Canteiro novo com um título comprido o bastante para ocupar duas linhas do cartão", "in_progress", { agora: true }),
    tarefa(21, "Rega por horário", "in_progress", { agora: true }),
    tarefa(90, "Escolher as mudas", "needs_you"),
    tarefa(3, "Sem ninguém agora", "in_progress"),
  ],
});
const PADARIA = factory("padaria", "Factory Padaria", { estado: "esperando-voce", execucoes: 1, nanoUsd: 5_000, tokens: 900, concluidas: 1, tarefas: [tarefa(50, "Preço do pão", "needs_you"), tarefa(51, "Vitrine", "done")] });
const MUSEU = factory("museu", "Factory Museu", { ultimaAtividade: antes(60 * 24 * 3), execucoes: 4, nanoUsd: null, semPreco: 4, tokens: 10 });
const PRINCIPAL = factory("principal", "Factory", { estado: "sem-registro", ultimaAtividade: null });
const SEM = factory("sem-factory", "Sem factory", {
  resumo: "O que não é de nenhuma factory declarada.", execucoes: 7, nanoUsd: 2_000_000_000, tokens: 50, tarefas: [tarefa(70, "Avulsa", "in_progress", { execucoes: 0 })],
  partes: [{ nome: "Conversas com os bots", execucoes: 5, nanoUsd: 1_500_000_000, semPreco: 0, tokens: 40 }, { nome: "Outras pastas", execucoes: 2, nanoUsd: 500_000_000, semPreco: 0, tokens: 10 }],
});
// a semana é o padrão (Periodo factories-desempenho): sem período no endereço, o corpo inventado é da semana
const CORPO = { periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" }, avisos: [] as string[], factories: [HORTA, PADARIA, MUSEU, PRINCIPAL], sem: SEM };

/** Abre com a resposta trocada; `pedidos` guarda o período de cada busca. */
async function abre(browser: any, app: any, { caminho = "/factories", corpo = CORPO, largura = 1248, altura = 790, tema = "dark", antesDeAbrir }: { caminho?: string; corpo?: unknown; largura?: number; altura?: number; tema?: "dark" | "light"; antesDeAbrir?: (p: Page) => Promise<void> } = {}) {
  const page: Page = await (await browser.newContext({ colorScheme: tema, viewport: { width: largura, height: altura } })).newPage();
  const pedidos: string[] = [];
  await page.route("**/api/factories*", (r) => {
    pedidos.push(new URL(r.request().url()).searchParams.get("periodo") ?? "");
    return r.fulfill({ json: corpo });
  });
  await antesDeAbrir?.(page);
  await page.goto(app.url(caminho));
  return { page, pedidos };
}
const cartoes = (page: Page) => page.getByTestId("factory-cartao");
const numeros = (alvo: any): Promise<Record<string, string>> => alvo.evaluate((e: Element) => Object.fromEntries([...e.querySelectorAll("dl > div")].map((d) => [d.querySelector("dt")!.textContent, d.querySelector("dd")!.textContent])));

test("FT-1: a aba Factories vem depois do Dashboard, fica marcada na lista e dentro de uma factory, e as sete cabem em duas linhas a 390 e a 360", async ({ browser, start }) => {
  const app = await start();
  for (const caminho of ["/factories", "/factories/horta"]) {
    const { page } = await abre(browser, app, { caminho });
    await expect(page.locator("header.top nav a")).toHaveText(["Dashboard", "Factories", "Agile", "Tarefas", "Execuções", "Traces", "FinOps", "Tokenomics"]);
    expect(await page.locator("header.top nav a[aria-current=page]").allTextContents(), caminho).toEqual(["Factories"]);
  }
  for (const largura of [390, 360]) {
    const { page } = await abre(browser, app, { largura, altura: 800 });
    await expect(cartoes(page).first()).toBeVisible();
    const m = await page.evaluate(() => ({ linhas: new Set([...document.querySelectorAll<HTMLElement>("header.top nav a")].map((a) => a.offsetTop)).size, letra: Math.min(...[...document.querySelectorAll("header.top nav a")].map((a) => parseFloat(getComputedStyle(a).fontSize))), pagina: document.documentElement.scrollWidth <= innerWidth }));
    expect(m, `${largura}`).toEqual({ linhas: 2, letra: 13, pagina: true });
  }
});

test("FT-2: um cartão por factory, na ordem que o servidor manda, e o do que não é de nenhuma por último, com o estado em palavras e o que acontece agora", async ({ browser, start }) => {
  const { page } = await abre(browser, await start());
  await expect(page.getByTestId("factory-link")).toHaveText(["Factory Horta do Bairro", "Factory Padaria", "Factory Museu", "Factory", "Sem factory"]);
  await expect(page.getByTestId("factory-estado")).toHaveText(["●Trabalhando agora", "◐Esperando você", "○Parada há 3 dias", "–Ainda sem registro", "○Parada há 5 h"]);
  const agora = cartoes(page).getByTestId("factory-agora");
  await expect(agora.nth(0)).toHaveText("3 agentes em Canteiro novo com um título comprido o bastante para ocupar duas linhas do cartão e mais 1 tarefa");
  await expect(agora.nth(1)).toHaveText("Espera a sua resposta em Preço do pão");
  await expect(agora.nth(2)).toHaveText(/^Última atividade em \d\d\/\d\d \d\d:\d\d$/);
  await expect(agora.nth(3)).toHaveText("Nenhum agente dela apareceu no painel ainda");
  expect(await numeros(cartoes(page).nth(0))).toEqual({ "em andamento": "3 agora", "esperando você": "1 agora", "concluídas": "11 nesta semana" });
  expect(await numeros(cartoes(page).nth(1))).toEqual({ "em andamento": "0 agora", "esperando você": "1 agora", "concluídas": "1 nesta semana" });
  // o período numa linha: agentes, dinheiro e tokens (o número inteiro no title)
  await expect(page.getByTestId("factory-custo")).toHaveText(["1.188 agentes · ≈ US$ 663,49 · 3,54 bi tokens", "1 agente · ≈ US$ 0,000005 · 900 tokens", "4 agentes · custo não calculado · 10 tokens", "nenhum gasto", "7 agentes · ≈ US$ 2,00 · 50 tokens"]);
  await expect(page.getByTestId("factory-custo").first()).toHaveAttribute("title", "3.536.207.097 tokens");
  await expect(page.locator("main")).not.toContainText("sem dado");
});

test("FT-3: a faixa do alto é a soma dos cartões, e Sem factory é um cartão igual aos outros, que conta como factory", async ({ browser, start }) => {
  const { page } = await abre(browser, await start());
  const faixa = page.getByTestId("factory-faixa");
  await expect(faixa).toBeVisible();
  expect(await faixa.evaluate((e) => Object.fromEntries([...e.children].map((d) => [d.querySelector("dt")!.textContent, d.querySelector("dd")!.textContent])))).toEqual({
    "factories trabalhando agora": "1 de 5", "tarefas em andamento": "4 agora", "esperando você": "2 agora", "custo de 21/12/2026 a 27/12/2026 · 4 chamadas sem custo calculado": "≈ US$ 665,49",
  });
  // o que se lê em cima é a soma do que se lê embaixo: nenhum número fica escondido
  const lidos = await Promise.all((await cartoes(page).all()).map(numeros));
  const soma = (rotulo: string) => lidos.reduce((s, n) => s + Number.parseInt(n[rotulo]!, 10), 0);
  expect([soma("em andamento"), soma("esperando você")]).toEqual([4, 2]);
  // Sem factory: o último cartão, com as mesmas partes, na mesma ordem, e a mesma largura
  const [outra, sem] = [cartoes(page).nth(3), cartoes(page).last()];
  await expect(sem.getByRole("heading")).toHaveText("Sem factory");
  await expect(sem.getByTestId("factory-link")).toHaveAttribute("href", "/factories/sem-factory");
  const partes = (c: typeof sem) => c.evaluate((e) => [...e.children].map((f) => `${f.tagName}.${f.className}`));
  expect((await partes(sem)).slice(0, 6)).toEqual((await partes(outra)).slice(0, 6));
  expect(await numeros(sem)).toEqual({ "em andamento": "1 agora", "esperando você": "0 agora", "concluídas": "0 nesta semana" });
  expect((await sem.boundingBox())!.width).toBeCloseTo((await outra.boundingBox())!.width, 0);
  expect(await sem.evaluate((e) => getComputedStyle(e).borderTopStyle)).toBe("solid");
});

test("FT-4: o cartão inteiro abre a factory, por clique e por Enter; o nome da tarefa abre a tarefa", async ({ browser, start }) => {
  const app = await start();
  const { page } = await abre(browser, app);
  const canto = (await cartoes(page).first().boundingBox())!;
  await page.mouse.click(canto.x + canto.width - 8, canto.y + canto.height - 8);
  await expect(page).toHaveURL(app.url("/factories/horta"));
  await page.goBack();
  await page.getByTestId("factory-link").nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(app.url("/factories/padaria"));
  await page.goBack();
  await cartoes(page).first().getByRole("link", { name: /^Canteiro novo/ }).click();
  await expect(page).toHaveURL(app.url("/tarefas/20"));
});

test("FT-5: o período começa na semana; trocar pede o novo, fica na URL e vai junto para a factory e de volta", async ({ browser, start }) => {
  const app = await start();
  const { page, pedidos } = await abre(browser, app);
  await expect(page.getByTestId("periodo-semana")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => pedidos).toEqual(["semana"]);
  await page.getByTestId("periodo-mes").click();
  await expect(page).toHaveURL(app.url("/factories?periodo=mes"));
  await expect.poll(() => pedidos).toEqual(["semana", "mes"]);
  await expect(page.getByTestId("periodo-mes")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("factory-link").first().click();
  await expect(page).toHaveURL(app.url("/factories/horta?periodo=mes"));
  await expect(page.getByTestId("periodo-mes")).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "← Factories" }).click();
  await expect(page).toHaveURL(app.url("/factories?periodo=mes"));
  expect(new Set(pedidos.slice(1))).toEqual(new Set(["mes"]));
  // período que não existe vale a semana, com o aviso do link (Periodo factories-desempenho, B-7)
  const outra = await abre(browser, app, { caminho: "/factories?periodo=ano" });
  await expect(outra.page.getByTestId("periodo-semana")).toHaveAttribute("aria-pressed", "true");
  await expect(outra.page.getByText("Período do link inválido; mostrando Semana.")).toBeVisible();
});

test("FT-6: a página da factory diz o que ela faz agora, os números e as tarefas, dez à vista, cada uma com o seu link", async ({ browser, start }) => {
  const { page } = await abre(browser, await start(), { caminho: "/factories/horta" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Factory Horta do Bairro");
  await expect(page.getByTestId("factory-estado")).toHaveText("●Trabalhando agora");
  await expect(page.getByRole("region", { name: "Agora" })).toContainText("3 agentes em Canteiro novo");
  expect(await page.getByTestId("factory-faixa").evaluate((e) => [...e.querySelectorAll("dd")].map((d) => d.textContent))).toEqual(["3 agora", "1 agora", "11 nesta semana", "1.188", "≈ US$ 663,49"]);
  const linhas = page.getByTestId("factory-tarefa");
  await expect(linhas).toHaveCount(10);
  await expect(linhas.nth(0)).toContainText("Canteiro novo");
  await expect(linhas.nth(1)).toContainText("Rega por horário");
  await expect(linhas.nth(2)).toContainText("Escolher as mudas");
  await expect(linhas.nth(3)).toContainText("Sem ninguém agora");
  await expect(page.getByTestId("factory-tarefa-estado").nth(0)).toHaveText("●Trabalhando agora");
  await expect(page.getByTestId("factory-tarefa-estado").nth(2)).toHaveText("◐Esperando você");
  await expect(linhas.nth(1).getByRole("link")).toHaveAttribute("href", "/tarefas/21");
  await page.getByRole("button", { name: "Ver as 15 tarefas" }).click();
  await expect(linhas).toHaveCount(15);
  await expect(page.getByTestId("factory-todas")).toHaveCount(0);
});

test("FT-7: a página de Sem factory tem o estado, o agora e de onde vem; factory desconhecida e factory sem tarefa dizem isso", async ({ browser, start }) => {
  const app = await start();
  const sem = (await abre(browser, app, { caminho: "/factories/sem-factory" })).page;
  await expect(sem.getByTestId("factory-partes").getByRole("listitem")).toHaveText(["Conversas com os bots5 agentes≈ US$ 1,50", "Outras pastas2 agentes≈ US$ 0,50"]);
  await expect(sem.getByTestId("factory-estado").first()).toHaveText("○Parada há 5 h");
  await expect(sem.getByRole("region", { name: "Agora" })).toHaveText(/^Última atividade em \d\d\/\d\d \d\d:\d\d$/);
  await expect(sem.getByTestId("factory-tarefa")).toHaveCount(1);
  await expect(sem.getByTestId("factory-tarefa")).not.toContainText("0 agentes");
  const outra = (await abre(browser, app, { caminho: "/factories/nao-existe" })).page;
  await expect(outra.locator("main")).toContainText("Esta factory não está no arquivo factories.yaml.");
  await expect(outra.getByRole("link", { name: "Ver todas as factories" })).toHaveAttribute("href", "/factories");
  const vazia = (await abre(browser, app, { caminho: "/factories/principal" })).page;
  await expect(vazia.locator("main")).toContainText("Nenhuma tarefa dela neste período.");
});

test("FT-8: carregando, erro com nova tentativa, nenhuma factory declarada e aviso do arquivo", async ({ browser, start }) => {
  const app = await start();
  let falha = true;
  const page: Page = await (await browser.newContext({ viewport: { width: 1248, height: 790 } })).newPage();
  let solta = () => {};
  const espera = new Promise<void>((r) => (solta = r));
  await page.route("**/api/factories*", async (r) => {
    await espera;
    return falha ? r.fulfill({ status: 500, json: { erro: "falha interna" } }) : r.fulfill({ json: CORPO });
  });
  await page.goto(app.url("/factories"));
  await expect(page.locator('main [data-testid="estado"][data-tipo="carregando"]')).toBeVisible();
  solta();
  const erro = page.locator('main [data-testid="estado"][data-tipo="erro"]');
  await expect(erro).toBeVisible();
  falha = false;
  await erro.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(cartoes(page)).toHaveCount(5);
  const vazio = (await abre(browser, app, { corpo: { ...CORPO, factories: [], avisos: ["Não encontrei o arquivo factories.yaml."] } })).page;
  await expect(vazio.locator("main")).toContainText("Nenhuma factory declarada ainda. Uma factory se declara no arquivo factories.yaml, na ferramenta da Factory.");
  await expect(vazio.getByTestId("factory-link"), "o que não é de nenhuma continua à vista").toHaveText(["Sem factory"]);
  await expect(vazio.getByTestId("factory-avisos")).toHaveAttribute("role", "alert");
  await expect(vazio.getByTestId("factory-avisos")).toHaveText("Não encontrei o arquivo factories.yaml.");
});

test("FT-9: na janela do dono e nas outras larguras, colunas certas, cartões da mesma altura por linha, sem rolagem lateral, sem falha de acessibilidade", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, altura, colunas, tema] of [[1440, 900, 3, "light"], [1248, 790, 3, "dark"], [984, 662, 2, "light"], [390, 844, 1, "dark"]] as const) {
    for (const caminho of ["/factories", "/factories/horta"]) {
      const { page } = await abre(browser, app, { caminho, largura, altura, tema });
      await expect(page.getByTestId("factory-faixa")).toBeVisible();
      const m = await page.evaluate(() => {
        const caixas = [...document.querySelectorAll('[data-testid="factory-cartao"]')].map((c) => c.getBoundingClientRect());
        const porLinha = new Map<number, DOMRect[]>();
        for (const c of caixas) porLinha.set(Math.round(c.top), [...(porLinha.get(Math.round(c.top)) ?? []), c]);
        return {
          rola: document.documentElement.scrollWidth > innerWidth,
          colunas: Math.max(0, ...[...porLinha.values()].map((l) => l.length)),
          tortas: [...porLinha.values()].filter((l) => Math.max(...l.map((c) => c.height)) - Math.min(...l.map((c) => c.height)) > 1).length,
          letra: Math.min(...[...document.querySelectorAll("main *")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize))),
        };
      });
      expect(m, `${caminho} ${largura} ${tema}`).toEqual({ rola: false, colunas: caminho === "/factories" ? colunas : 0, tortas: 0, letra: 12 });
      const { violations } = await new AxeBuilder({ page }).include("main").analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`), `${caminho} ${largura} ${tema}`).toEqual([]);
    }
  }
  // quem trabalha e quem espera têm a borda da cor do estado; as outras, não
  const { page } = await abre(browser, app);
  await expect(cartoes(page)).toHaveCount(5);
  expect(await cartoes(page).evaluateAll((cs) => cs.map((c) => getComputedStyle(c).borderLeftWidth))).toEqual(["4px", "4px", "1px", "1px", "1px"]);
});

test("FT-10: uma rajada de avisos ao vivo vira um pedido só a cada 15 s", async ({ browser, start }) => {
  const { page, pedidos } = await abre(browser, await start(), {
    antesDeAbrir: async (p) => {
      await p.clock.install();
      await p.addInitScript(() => {
        const w = window as any;
        w.__fontes = [];
        w.EventSource = class extends EventTarget { constructor() { super(); w.__fontes.push(this); } close() {} };
      });
    },
  });
  await expect(cartoes(page)).toHaveCount(5);
  const avisa = (n: number) => page.evaluate((k) => { for (const f of (window as any).__fontes) for (let i = 0; i < k; i++) f.dispatchEvent(new MessageEvent("change", { data: JSON.stringify({ ts: `${performance.now()}-${i}`, runIds: [i + 1] }) })); }, n);
  await expect.poll(() => page.evaluate(() => (window as any).__fontes.length)).toBeGreaterThan(0);
  const base = pedidos.length;
  await avisa(5);
  await page.clock.runFor(100);
  await expect.poll(() => pedidos.length).toBe(base + 1);
  await avisa(5);
  await page.clock.runFor(10_000);
  expect(pedidos.length, "dentro dos 15 s não pede de novo").toBe(base + 1);
  await page.clock.runFor(6_000);
  await expect.poll(() => pedidos.length, "o último aviso nunca se perde").toBe(base + 2);
});
