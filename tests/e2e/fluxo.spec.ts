// r1-fluxo (tarefa 329): o que só o navegador prova. A resposta de /api/factories/fluxo é inventada (Loja Aurora).
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const IDS = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release", "retorno"];
const SEM_FONTE = ["spec", "aprova", "plano"];
const item = (n: number, over: Record<string, unknown> = {}) => ({ texto: `Loja Aurora ${n}`, href: `/tarefas/${n}`, worker: null, especialista: null, desde: null, ...over });
const etapas = (n: Record<string, unknown[]>, parciais: string[] = []) => Object.fromEntries([...IDS, "supervisor"].map((id) => [id, SEM_FONTE.includes(id) ? { n: null, parcial: false, itens: [] } : { n: (n[id] ?? []).length, parcial: parciais.includes(id), itens: n[id] ?? [] }]));
const corpo = (n: Record<string, unknown[]>, parciais: string[] = []) => ({ periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" }, registro: parciais.length ? "parcial" : "lido", etapas: etapas(n, parciais) });
const TODAS = corpo({ pedido: [item(1), item(2)], implementa: [item(7, { worker: "Nina", especialista: "especialista-telas", desde: "2026-12-24T14:00:00Z" })], evidencia: [item(7)] }, ["evidencia"]);
const AURORA = corpo({ pedido: [item(1)] });
const factory = (id: string) => ({ id, nome: `Factory ${id}`, resumo: "Loja.", repos: [id], estado: "parada", agentesAgora: 0, ultimaAtividade: null, tarefas: [], concluidas: 0, execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 } });
const LISTA = { periodo: TODAS.periodo, avisos: [], factories: [factory("aurora")], sem: factory("sem-factory") };

async function abre(browser: any, app: any, caminho = "/factories", { largura = 1248, altura = 790, resposta, idioma }: { largura?: number; altura?: number; resposta?: number; idioma?: "es" | "en" } = {}) {
  const contexto = await browser.newContext({ viewport: { width: largura, height: altura } });
  if (idioma) await contexto.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
  const page: Page = await contexto.newPage();
  const pedidos: string[] = [];
  await page.route(/\/api\/factories\?/, (r) => r.fulfill({ json: LISTA }));
  await page.route("**/api/factories/fluxo*", (r) => {
    const q = new URL(r.request().url()).searchParams;
    pedidos.push(`${q.get("periodo")}|${q.get("factory") ?? ""}`);
    return resposta ? r.fulfill({ status: resposta, json: {} }) : r.fulfill({ json: q.get("factory") === "aurora" ? AURORA : TODAS });
  });
  await page.goto(app.url(caminho));
  return { page, pedidos };
}
const etapa = (p: Page, id: string) => p.getByTestId(`fluxo-etapa-${id}`);
const numero = (p: Page, id: string) => etapa(p, id).getByTestId("fluxo-numero");

test("FL-1 o fluxo vem acima dos cartões, com as peças e os textos da imagem", async ({ browser, start }) => {
  const app = await start();
  const { page } = await abre(browser, app);
  const fluxo = page.getByTestId("fluxo");
  await expect(fluxo).toBeVisible();
  for (const texto of [
    "Humano nas pontas. Agentes no meio.", "nas pontas", "no meio", "antes do merge", "setup compartilhado", "Gate humano 1", "Gate humano 2",
    "o quê e por quê", "rascunha e pergunta", "humano decide", "em passos", "com o acesso dado", "ponta a ponta", "testes · juiz · risco do PR", "decide com a evidência", "fim do cycle time",
    "risco: sem dado", "Roda em", "nuvem ou compute próprio", "secrets · MCPs · skills", "as etapas, em código", "custo e nota",
    "O que falhou e o que custou volta como ajuste de skill e de pipeline",
  ]) await expect(fluxo, texto).toContainText(texto, { ignoreCase: true });
  for (const id of IDS) await expect(etapa(page, id)).toHaveAttribute("aria-expanded", "false");
  const [caixa, cartoes] = [await fluxo.boundingBox(), await page.getByTestId("factory-lista").boundingBox()];
  expect(caixa!.y + caixa!.height).toBeLessThanOrEqual(cartoes!.y);
});

test("FL-2 cada etapa mostra o número; sem fonte, sem dado; leitura incompleta diz parcial", async ({ browser, start }) => {
  const app = await start();
  const { page } = await abre(browser, app);
  await expect(numero(page, "pedido")).toHaveText("2");
  await expect(etapa(page, "pedido")).toContainText("planejadas");
  await expect(numero(page, "implementa")).toHaveText("1");
  await expect(numero(page, "verifica")).toHaveText("0");
  await expect(etapa(page, "evidencia")).toContainText("parcial");
  for (const id of SEM_FONTE) await expect(numero(page, id)).toHaveText("sem dado");
});

test("FL-3 a lista abre abaixo do gráfico, pelo clique e pelo teclado; Esc e Fechar a fecham", async ({ browser, start }) => {
  const app = await start();
  const { page } = await abre(browser, app);
  const lista = page.getByTestId("fluxo-lista");
  await etapa(page, "implementa").click();
  await expect(etapa(page, "implementa")).toHaveAttribute("aria-expanded", "true");
  await expect(lista.getByRole("link", { name: "Loja Aurora 7" })).toHaveAttribute("href", "/tarefas/7");
  await expect(lista).toContainText("Nina");
  const topo = (await lista.boundingBox())!.y;
  for (const id of IDS) {
    const b = (await etapa(page, id).boundingBox())!;
    expect(b.y + b.height, id).toBeLessThanOrEqual(topo);
  }
  await page.keyboard.press("Escape");
  await expect(lista).toBeHidden();
  await expect(etapa(page, "implementa")).toBeFocused();
  await etapa(page, "pedido").focus();
  await page.keyboard.press("Enter");
  await expect(lista.getByRole("link")).toHaveCount(2);
  await lista.getByRole("button", { name: "Fechar" }).click();
  await expect(lista).toBeHidden();
  await etapa(page, "spec").click();
  await expect(lista).toContainText("sem dado");
  await etapa(page, "verifica").click();
  await expect(lista).toContainText("Nenhum item agora.");
});

test("FL-4 a página de uma factory pede e mostra só o dela", async ({ browser, start }) => {
  const app = await start();
  const { page, pedidos } = await abre(browser, app, "/factories/aurora");
  await expect(numero(page, "pedido")).toHaveText("1");
  expect(pedidos).toContain("semana|aurora");
});

test("FL-5 falha na resposta: erro com tentar de novo, e os cartões seguem", async ({ browser, start }) => {
  const app = await start();
  const { page } = await abre(browser, app, "/factories", { resposta: 500 });
  await expect(page.getByTestId("fluxo").getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  await expect(page.getByTestId("factory-cartao")).toHaveCount(1);
});

test("FL-6 a 1248x790 e 984x662, nos três idiomas, nenhuma ficha cortada e sem rolagem lateral", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, altura] of [[1248, 790], [984, 662]] as const)
    for (const idioma of [undefined, "es", "en"] as const) {
      const { page } = await abre(browser, app, "/factories", { largura, altura, idioma });
      await expect(etapa(page, "release")).toBeVisible();
      const ruins = await page.getByTestId("fluxo").evaluate((raiz) => {
        const fichas = [...raiz.querySelectorAll<HTMLElement>('button[data-testid^="fluxo-etapa-"]')];
        const cortadas = [...fichas, ...raiz.querySelectorAll<HTMLElement>('[data-testid="fluxo-roda"] > div')].filter((f) => f.scrollWidth > f.clientWidth + 1 || f.scrollHeight > f.clientHeight + 1).map((f) => f.dataset.testid);
        const caixas = fichas.map((f) => [f.dataset.testid, f.getBoundingClientRect()] as const);
        const porCima = caixas.flatMap(([a, x], i) => caixas.slice(i + 1).filter(([, y]) => x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1).map(([b]) => `${a}+${b}`));
        return { cortadas, porCima, rola: document.documentElement.scrollWidth > innerWidth || raiz.scrollWidth > raiz.clientWidth + 1 };
      });
      expect(ruins, `${largura} ${idioma ?? "pt"}`).toEqual({ cortadas: [], porCima: [], rola: false });
      await page.context().close();
    }
});

// os textos da imagem (es e en: amostra do Designer)
const TEXTOS = {
  pt: {
    olho: "A fábrica · o fluxo, em alto nível",
    pr: "Pull request",
    frase: "Sem o retorno, é só um pipeline. Com ele, é uma fábrica.",
    fluxo: "O fluxo · spec → plano → execução → gate → evidência",
    par: "Vários pedidos rodam em paralelo. Nenhum chega no merge sem evidência.",
  },
  es: {
    olho: "La fábrica · el flujo, a alto nivel",
    pr: "Pull request",
    frase: "Sin el retorno, es solo un pipeline. Con él, es una fábrica.",
    fluxo: "El flujo · spec → plan → ejecución → gate → evidencia",
    par: "Varios pedidos corren en paralelo. Ninguno llega al merge sin evidencia.",
  },
  en: {
    olho: "The factory · the flow, high level",
    pr: "Pull request",
    frase: "Without the loop, it is just a pipeline. With it, it is a factory.",
    fluxo: "The flow · spec → plan → execution → gate → evidence",
    par: "Many requests run in parallel. None reaches merge without evidence.",
  },
};

test("FL-8 olho, ficha Pull request e o pé em duas colunas, nos três idiomas, sem corte e com 12 px no mínimo", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, altura] of [[1248, 790], [984, 662]] as const)
    for (const idioma of ["pt", "es", "en"] as const) {
      const { page } = await abre(browser, app, "/factories", { largura, altura, idioma: idioma === "pt" ? undefined : idioma });
      const onde = `${largura} ${idioma}`;
      const t = TEXTOS[idioma];
      await expect(page.getByTestId("fluxo-olho"), onde).toHaveText(t.olho);
      await expect(etapa(page, "pr").locator("strong"), onde).toHaveText(t.pr);
      await expect(page.getByTestId("fluxo-frase"), onde).toHaveText(t.frase);
      await expect(page.getByTestId("fluxo-resumo").locator("small"), onde).toHaveText(t.fluxo);
      await expect(page.getByTestId("fluxo-resumo").locator("span"), onde).toHaveText(t.par);
      const olho = (await page.getByTestId("fluxo-olho").boundingBox())!;
      const titulo = (await page.getByTestId("fluxo").locator("h2").boundingBox())!;
      expect(olho.y + olho.height, `${onde}: o olho vem acima do título`).toBeLessThanOrEqual(titulo.y + 1);
      const frase = (await page.getByTestId("fluxo-frase").boundingBox())!;
      const resumo = (await page.getByTestId("fluxo-resumo").boundingBox())!;
      expect(frase.x + frase.width, `${onde}: duas colunas`).toBeLessThanOrEqual(resumo.x + 1);
      const m = await page.getByTestId("fluxo").evaluate((raiz) => ({
        cortados: [...raiz.querySelectorAll<HTMLElement>('[data-testid="fluxo-olho"], [data-testid="fluxo-frase"], [data-testid="fluxo-resumo"], [data-testid="fluxo-etapa-pr"]')]
          .filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => e.dataset.testid),
        letra: Math.min(...[...raiz.querySelectorAll("*")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize))),
        rola: document.documentElement.scrollWidth > innerWidth || raiz.scrollWidth > raiz.clientWidth + 1,
      }));
      expect(m, onde).toEqual({ cortados: [], letra: 12, rola: false });
      await page.context().close();
    }
});

test("FL-7 Recolher fluxo esconde o desenho e a escolha continua depois de recarregar", async ({ browser, start }) => {
  const app = await start();
  const { page } = await abre(browser, app);
  await page.getByTestId("fluxo").getByRole("button", { name: "Recolher fluxo" }).click();
  await expect(etapa(page, "pedido")).toBeHidden();
  await page.reload();
  await expect(page.getByTestId("factory-cartao")).toHaveCount(1);
  await expect(page.getByTestId("fluxo").getByRole("button", { name: "Mostrar fluxo" })).toBeVisible();
  await expect(etapa(page, "pedido")).toBeHidden();
  await page.getByTestId("fluxo").getByRole("button", { name: "Mostrar fluxo" }).click();
  await expect(etapa(page, "pedido")).toBeVisible();
});
