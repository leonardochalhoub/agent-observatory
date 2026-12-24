// F58 desempenho-tela: a página /desempenho (números, filtros, visão Tarefas), com a resposta da rota inventada.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { ORDEM, RESPOSTA, SEM_CAUSA } from "./desempenho-tela-cena";

test.describe.configure({ timeout: 40_000 });
expect.configure({ timeout: 15_000 });

/** Serve a resposta inventada e guarda os pedidos. */
async function abre(page: Page, url: string, resposta: unknown = RESPOSTA) {
  const pedidos: URLSearchParams[] = [];
  await page.route("**/api/desempenho?*", (rota) => {
    pedidos.push(new URL(rota.request().url()).searchParams);
    return resposta === null ? rota.fulfill({ status: 500, body: "{}" }) : rota.fulfill({ json: resposta });
  });
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(url);
  return pedidos;
}
const linhas = (page: Page) => page.locator("tr[data-tarefa]");
const linha = (page: Page, n: number) => page.locator(`tr[data-tarefa="${n}"]`);
const numeros = (page: Page) => linhas(page).evaluateAll((trs) => trs.map((tr) => Number(tr.getAttribute("data-tarefa"))));
const caixa = async (page: Page, sel: string) => (await page.locator(sel).first().boundingBox())!;

test("DT-1: aba depois de Factories, título, e a rota recebe período e factory", async ({ page, start }) => {
  const app = await start();
  const pedidos = await abre(page, app.url("/desempenho"));
  await expect(page.locator("header.top nav a")).toHaveText(["Dashboard", "Factories", "Desempenho", "Tarefas", "Execuções", "Traces", "FinOps", "Ingestão"]);
  await expect(page.locator("header.top nav a[aria-current=page]")).toHaveText("Desempenho");
  await expect(page).toHaveTitle("Desempenho · Agent Observatory");
  await expect(page.locator("main h1")).toHaveText("Desempenho");
  await expect(page.getByTestId("periodo-mes")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => pedidos.at(-1)?.toString()).toBe("periodo=mes");
  await page.getByTestId("periodo-semana").click();
  await expect.poll(() => pedidos.at(-1)?.toString()).toBe("periodo=semana");
  await expect(page).toHaveURL(/periodo=semana/);
  await page.goto(app.url("/desempenho?periodo=dia&factory=horta"));
  await expect.poll(() => pedidos.at(-1)?.toString()).toBe("periodo=dia&factory=horta");
  await expect(page.getByTestId("recorte")).toBeVisible();
  await expect(linhas(page).first().locator(".fac")).toHaveCount(0);
});

test("DT-2: os quatro números", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho"));
  const cartao = (id: string) => page.getByTestId(`desempenho-${id}`);
  await expect(cartao("comparadas").locator("strong")).toHaveText("11");
  await expect(cartao("comparadas").locator("p")).toHaveText("de 13 concluídas · 1 sem estimativa · 1 estimada depois · 1 em andamento");
  await expect(cartao("dentro").locator("strong")).toHaveText("64%");
  await expect(cartao("dentro").locator(".contas span")).toHaveText(["1 abaixo", "1 passou", "6 dentro", "3 muito acima"]);
  await expect(cartao("acima").locator("strong")).toHaveText(/^8\s*h\s*5\s*min$/);
  await expect(cartao("acima").locator("p")).toHaveText("em 4 tarefas · mediana de 2 h 20 min");
  await expect(cartao("causa").locator("strong")).toHaveText("Esperou vaga ou memória");
  await expect(cartao("causa").locator("p")).toHaveText(["2 h 7 min · 26% das horas perdidas", "1 tarefa ainda sem lição"]);
  await expect(cartao("causa").locator("button, a")).toHaveCount(1);
  await expect(page.getByTestId("desempenho-frase")).toContainText("prevê o tempo");
});

test("DT-3: a tabela vem ordenada, mostra 12, ordena e filtra o que passou", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho"));
  await expect.poll(() => numeros(page)).toEqual(ORDEM.slice(0, 12));
  await expect(linha(page, 305).locator(".c-s")).toContainText("Muito acima");
  await expect(linha(page, 305).locator(".c-l")).toHaveText("falta");
  await expect(linha(page, 305).locator(".c-c")).toContainText("Refeita por preparo");
  await expect(linha(page, 309).locator(".c-s")).toContainText("Passou");
  await expect(linha(page, 312).locator(".c-l")).toHaveText("escrita");
  await expect(linha(page, 312).locator(".desempenho-razao")).toHaveText("25×");
  await expect(linha(page, 312).locator(".c-te")).toHaveText("+3");
  await expect(linha(page, 307).locator(".c-s")).toContainText("Dentro do previsto");
  await expect(linha(page, 307).locator(".c-l")).toHaveText("não precisa");
  await expect(linha(page, 316).locator(".c-s")).toContainText("Em andamento");
  await expect(linha(page, 316).locator(".c-s")).toContainText("já em 2,3× o previsto");

  await page.getByRole("button", { name: "Ver todas (14)" }).click();
  await expect.poll(() => numeros(page)).toEqual(ORDEM);
  await expect(linha(page, 270).locator(".c-s")).toContainText("Não comparável");
  await expect(linha(page, 270).locator(".c-p")).toHaveText("sem estimativa");
  await expect(linha(page, 280).locator(".c-s")).toContainText("Abaixo do previsto");
  await page.getByRole("button", { name: "Ver só 12" }).click();
  await expect(linhas(page)).toHaveCount(12);

  const real = page.getByRole("button", { name: "Tempo real" });
  await real.click();
  await expect(linhas(page).first()).toHaveAttribute("data-tarefa", "298");
  await expect(page.locator("th[aria-sort=descending]")).toContainText("Tempo real");
  await real.click();
  await expect(linhas(page).first()).toHaveAttribute("data-tarefa", "311");
  await page.getByRole("button", { name: "Resultado" }).click();
  await expect.poll(() => numeros(page)).toEqual(ORDEM.slice(0, 12));

  const so = page.getByRole("switch", { name: "Ver só o que passou" });
  await so.click();
  await expect(so).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => numeros(page)).toEqual([305, 298, 312, 316, 301, 309]);
});

test("DT-4: a linha abre com tempo, causas e ficha; Enter leva o foco e Esc o devolve", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho"));
  const det = page.locator("tr.desempenho-det");
  await linha(page, 312).locator(".c-t").click();
  await expect(det).toHaveCount(1);
  await expect(det.locator(".desempenho-parte")).toHaveText([/Conferindo\s*18 min/, /Escrevendo\s*4 min/, /Preparando\s*9 min/, /Esperando o dono\s*0/, /Parada\s*1 h 33\s*75%/]);
  await expect(det.locator(".desempenho-causas li b")).toHaveText(["Esperou vaga ou memória", "Ficou parada", "Testes demais", "JUIZ desnecessário", "Ferramenta quebrada", "Sem explicação"]);
  await expect(det).toContainText("Repetidos sem nada mudar, ou longos demais para o pedido.");
  await expect(det).toContainText("1 h 59 min acima do previsto");
  await expect(det).toContainText("um texto, um arquivo");
  await expect(det).toContainText("teto 10 min");
  await expect(det).toContainText("268 · 1 ponto");
  await expect(det).toContainText("Escrita em factory");
  await expect(det.locator(".desempenho-ficha dt")).toContainText(["JUÍZES"]);
  await expect(page.locator("th.c-j")).toHaveText("JUÍZES");
  await linha(page, 312).locator(".c-t").click();
  await expect(det).toHaveCount(0);

  const seta = linha(page, 298).getByRole("button", { name: "Abrir detalhes da tarefa 298" });
  await seta.press("Enter");
  await expect(det.getByRole("heading", { name: "Para onde foi o tempo" })).toBeFocused();
  await expect(det).toContainText("anotada");
  await page.keyboard.press("Escape");
  await expect(det).toHaveCount(0);
  await expect(linha(page, 298).locator(".desempenho-abre")).toBeFocused();
});

test("DT-5: ?tarefa= abre a linha e a põe à vista, mesmo fora das 12; sem registro não vira zero", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho?tarefa=270"));
  await expect(linha(page, 270).locator(".desempenho-abre")).toHaveAttribute("aria-expanded", "true");
  await expect(linha(page, 270)).toBeInViewport();
  const det = page.locator("tr.desempenho-det");
  await expect(det.locator(".desempenho-parte[data-parte=esperando]")).toHaveText(/não registrado/);
  await expect(det).toContainText("Sem estimativa não dá para aprender com o tempo.");
});

test("DT-6: medidas da amostra a 1248, 984 e 390", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho"));
  await expect(linhas(page)).toHaveCount(12);
  const cartoes = page.locator(".desempenho-cartao");
  const topos = () => cartoes.evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().y)));
  const estilo = (sel: string, p: string) => page.locator(sel).first().evaluate((e, k) => getComputedStyle(e).getPropertyValue(k), p);
  const colunas = () => page.locator(".desempenho-tabela thead th").evaluateAll((es) => es.filter((e) => getComputedStyle(e).display !== "none").length);

  expect(new Set(await topos()).size).toBe(1);
  const [a, b] = [await caixa(page, ".desempenho-cartao >> nth=0"), await caixa(page, ".desempenho-cartao >> nth=1")];
  expect(Math.round(b.x - a.x - a.width)).toBe(12);
  expect(await estilo(".desempenho-cartao", "border-radius")).toBe("12px");
  expect(await estilo(".desempenho-cartao strong", "font-size")).toBe("32px");
  expect(await estilo(".desempenho-cartao.maior strong", "font-size")).toBe("40px");
  expect(await colunas()).toBe(12);
  expect((await linha(page, 307).boundingBox())!.height).toBeGreaterThanOrEqual(64);
  expect((await caixa(page, ".desempenho-abre")).width).toBe(32);
  const chave = await caixa(page, ".desempenho-so i");
  expect([chave.width, chave.height]).toEqual([36, 20]);
  const selo = 'tr[data-tarefa="305"] .desempenho-selo';
  expect((await caixa(page, selo)).height).toBe(24);
  expect(await estilo(selo, "background-color")).toBe("rgb(122, 15, 102)");
  // coluna estreita: tempo sem o "min" final, numa linha só; o "depois" tem respiro dentro do contorno
  await expect(linha(page, 312).locator("td.c-rr")).toHaveText("2 h 04");
  await expect(linha(page, 312).locator("td.c-o")).toHaveText("1 h 33");
  const respiro = await linha(page, 301).locator(".c-p").getByText("depois", { exact: true }).evaluate((e) => {
    const texto = document.createRange();
    texto.selectNodeContents(e);
    return Math.round(texto.getBoundingClientRect().x - e.getBoundingClientRect().x);
  });
  expect(respiro).toBeGreaterThanOrEqual(6);
  const barra = await caixa(page, 'tr[data-tarefa="312"] .desempenho-pr');
  const traco = await caixa(page, 'tr[data-tarefa="312"] .desempenho-pr .traco');
  expect(Math.abs(traco.x + 1 - barra.x - barra.width * 0.4)).toBeLessThan(1);
  expect([traco.width, traco.height]).toEqual([2, 18]);
  expect((await caixa(page, 'tr[data-tarefa="312"] .desempenho-pr .r1')).x).toBeCloseTo(barra.x, 0);
  await expect(linha(page, 312).locator(".desempenho-pr .fim")).toHaveCount(1);
  await expect(linha(page, 309).locator(".desempenho-pr .fim")).toHaveCount(0);

  await page.setViewportSize({ width: 984, height: 662 });
  await expect.poll(colunas).toBe(6);
  expect(new Set(await topos()).size).toBe(2);
  expect((await caixa(page, ".desempenho-abre")).width).toBe(44);
  await expect(linha(page, 312).locator(".c-b .junto")).toHaveText("5 min → 2 h 04");

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await caixa(page, ".desempenho-tabela thead")).width).toBe(1);
  expect(new Set(await topos()).size).toBe(2);
  expect(await estilo(".desempenho-cartao strong", "font-size")).toBe("26px");
  expect((await caixa(page, ".desempenho-abre")).width).toBe(44);
  const titulo = await caixa(page, 'tr[data-tarefa="312"] .c-t');
  const res = await caixa(page, 'tr[data-tarefa="312"] .c-s');
  const larga = await caixa(page, 'tr[data-tarefa="312"] .desempenho-pr');
  expect(res.y).toBeGreaterThan(titulo.y + titulo.height - 1);
  expect(larga.y).toBeGreaterThan(res.y + res.height - 1);
  expect(larga.width).toBeGreaterThan(280);
  await page.getByRole("button", { name: "Ver todas (14)" }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test("DT-7: avisos, estimativa feita depois, vazio, falha e inglês", async ({ page, start }) => {
  const app = await start();
  const vazio = {
    numeros: { comparadas: 0, dentro: 0, minutosAcima: 0, causa: null, base: "depois" }, tarefas: [], causas: [], licoes: [],
    avisos: [{ tipo: "sem-arquivo" }, { tipo: "linha-ilegivel", n: 2 }, { tipo: "espera-nao-registrada", n: 3 }],
  };
  await abre(page, app.url("/desempenho"), vazio);
  await expect(page.getByTestId("desempenho-frase")).toContainText("estimativas feitas depois das tarefas prontas");
  await expect(page.getByTestId("desempenho-avisos").locator("li")).toHaveText([/Não há registro de estimativas/, /não puderam ser lidas: 2\./, /espera pelo dono: 3\./]);
  await expect(page.locator(".desempenho-cartao strong")).toHaveText(["–", "–", "–", "–"]);
  await expect(page.getByTestId("desempenho-causa").locator("p")).toHaveText(["sem horas perdidas"]);
  await expect(page.locator(".desempenho-vazio")).toContainText("Nenhuma tarefa neste período.");

  await page.unrouteAll();
  await abre(page, app.url("/desempenho"), null);
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();

  await page.unrouteAll();
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "en", url: app.url("/") }]);
  await abre(page, app.url("/desempenho"));
  await expect(page).toHaveTitle("Performance · Agent Observatory");
  await expect(page.getByTestId("desempenho-causa").locator("strong")).toHaveText("Waited for a slot or memory");
  await expect(linha(page, 305).locator(".c-s")).toContainText("Far over");
});

test("DT-8: horas sem causa, nenhuma lição exigida, estimativa sem antes nem depois; a 390 o Tab pula o cabeçalho", async ({ page, start }) => {
  const app = await start();
  await abre(page, app.url("/desempenho"), SEM_CAUSA);
  await expect(page.getByTestId("desempenho-causa").locator("p")).toHaveText(["Sem explicação"]);
  await expect(linha(page, 309).locator(".c-p")).toHaveText("45 min");
  await linha(page, 309).locator(".c-t").click();
  await expect(page.locator(".desempenho-ficha")).toContainText("45 min");
  await expect(page.locator(".desempenho-ficha")).not.toContainText(/feita (antes|depois)/);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("switch", { name: "Ver só o que passou" }).focus();
  await page.keyboard.press("Tab");
  await expect(linha(page, 309).locator(".desempenho-abre")).toBeFocused();
  await expect(page.getByRole("columnheader", { name: "Resultado" })).toHaveCount(1);
});
