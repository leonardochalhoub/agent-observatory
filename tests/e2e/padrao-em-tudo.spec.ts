// padrao-em-tudo (R-13 do SPEC_F79): abre todas as telas em espanhol e inglês e recusa o que sai do padrão.
// Quatro casos negativos: cada erro é posto na página e a checagem tem de acusar. Dados da prévia (inventados).
// A página da tarefa e a Tokenomics leem dado que a prévia não tem: entram com a resposta inventada dos testes delas (PD-1b).
import type { Browser, Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { abreTarefa, arvore, grupo } from "./imagem";
import { LANG, emPortuguesEntre, type Idioma } from "./idiomas";
import { DADOS_PONTOS } from "./tokenomics-dados";

type Estrangeiro = Exclude<Idioma, "pt">;
interface Achados { pt: string[]; numeros: string[]; papeis: string[]; modelos: string[] }

const BARRA = ["/", "/factories", "/agile", "/tarefas", "/execucoes", "/traces", "/finops"];
const MAIS = ["/desempenho", "/ingestao"];
const SEM_ACHADOS: Achados = { pt: [], numeros: [], papeis: [], modelos: [] };

/** Número no formato do português dentro do inglês, e no do inglês dentro do espanhol. Milhar não começa por zero: "0.003" em inglês está certo. */
const NUMERO_ERRADO: Record<Estrangeiro, RegExp> = {
  en: /(?<![\d.])[1-9]\d{0,2}\.\d{3}(?!\d)|\d,\d{1,2}(?!\d)/,
  es: /\d,\d{3}\.\d|\d\.\d{1,2}%/,
};
/** Conteúdo de operação sem marca própria: nome da execução, tarefa, projeto e operação nas listas. Sai igual nos três. */
const DADO = [
  "[data-operacao]", "pre",
  '[data-testid="run-nome"]', '[data-testid="run-tarefa"]', '[data-testid="run-projeto"]',
  ".trace-nome", '[data-testid="trace-tarefa"]', '[data-testid="trace-projeto"]',
  ".operacao > a", ".operacao .encolhe", "td.projeto",
].join(", ");
/** Nas execuções inventadas a especialidade se chama "worker", dois agentes, "worker sup-a" e "worker sup-b", e dois pedidos, "worker a" e "worker b": são nomes, em Traces e no desenho da execução. */
const NOME_INVENTADO = /^((especialista: |specialist: )?worker|worker sup-[ab]|worker · (otro|other)|(Falló: |Failed: )?(Llamó a|Called) worker [ab])$/;
const PAPEL_EM_MINUSCULA = /\b(supervisor|worker|sub-worker|juiz|executor)\b/;

/** Cada texto à vista em `main` e cada nome falado, um por um: vizinhos não se juntam (custo e tokens lado a lado não são um número só). */
const pedacos = (page: Page) => page.locator("main").first().evaluate((raiz, dado) => {
  const saida = new Set<string>();
  const guarda = (s: string | null) => { const limpo = (s ?? "").replace(/\s+/g, " ").trim(); if (limpo) saida.add(limpo); };
  for (const e of [raiz, ...raiz.querySelectorAll("*")]) {
    if (e.closest(dado) || e.matches("script, style") || !(e as HTMLElement).checkVisibility()) continue;
    for (const a of ["aria-label", "title", "placeholder", "alt"]) guarda(e.getAttribute(a));
    for (const n of e.childNodes) if (n.nodeType === Node.TEXT_NODE) guarda(n.textContent);
  }
  return [...saida];
}, DADO);

/** Varre o que está à vista em `main`: texto da tabela em português, número, papel e modelo. */
async function varre(page: Page, i: Estrangeiro, rota: string): Promise<Achados> {
  const lista = await pedacos(page);
  const pt = emPortuguesEntre(i, lista);
  const numeros = lista.filter((s) => NUMERO_ERRADO[i].test(s));
  const papeis = lista.filter((s) => PAPEL_EM_MINUSCULA.test(s) && !(/^\/(traces(\/\d+)?$|\?run=)/.test(rota) && NOME_INVENTADO.test(s)));
  // o modelo tem de estar em negrito (600 ou mais); dentro de <select> o navegador não deixa, e não conta
  const modelos = await page.locator("main").first().evaluate((raiz) => {
    const sem: string[] = [];
    for (const e of raiz.querySelectorAll("*")) {
      if (e.closest("select, option") || !(e as HTMLElement).checkVisibility()) continue;
      const direto = [...e.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? "").join("");
      if (/\b(Sonnet|Opus|Haiku|Fable) \d\.\d\b/.test(direto) && Number(getComputedStyle(e).fontWeight) < 600) sem.push(direto.trim().slice(0, 60));
    }
    return sem;
  });
  return { pt, numeros, papeis, modelos };
}

/** Abre cada rota num idioma, numa janela só, e devolve o que a varredura achou em cada uma. */
async function telas(browser: Browser, app: App, i: Estrangeiro, rotas: string[], prepara?: (page: Page) => Promise<unknown>) {
  const contexto = await browser.newContext({ colorScheme: "dark", viewport: { width: 1248, height: 790 } });
  await contexto.addCookies([{ name: "obs-idioma-escolhido", value: i, url: app.url("/") }]);
  const page = await contexto.newPage();
  await prepara?.(page);
  const saida: Record<string, Achados> = {};
  for (const rota of rotas) {
    await page.goto(app.url(rota));
    await expect(page.locator("html"), `${i} ${rota}: idioma`).toHaveAttribute("lang", LANG[i]);
    await expect(page.locator("main").first(), `${i} ${rota}: a tela abriu`).toBeVisible();
    // sem isto a varredura lê o esqueleto, ou o "Carregando…" do trace, e não acusa nada
    await expect(page.locator("main .carregando"), `${i} ${rota}: saiu o carregamento`).toHaveCount(0, { timeout: 15_000 });
    await expect(page.locator("main").getByText(/^(Cargando|Loading)\b.*…$/), `${i} ${rota}: os dados chegaram`).toHaveCount(0, { timeout: 15_000 });
    await expect(page.locator('main [class*="esqueleto"], main [aria-busy="true"]'), `${i} ${rota}: a tela carregou`).toHaveCount(0, { timeout: 15_000 });
    saida[rota] = await varre(page, i, rota);
  }
  await contexto.close();
  return saida;
}

test("PD-1: todas as telas da barra, do menu Mais, uma execução e um trace saem no padrão em espanhol e em inglês", async ({ browser, start }) => {
  const app = await start();
  const id = app.runId("sup-main");
  const rotas = [...BARRA, ...MAIS, `/?run=${id}`, `/traces/${id}`];
  // os dois idiomas e todas as telas de uma vez: o primeiro defeito não esconde os outros
  const nada = Object.fromEntries(rotas.map((r) => [r, SEM_ACHADOS]));
  expect({ es: await telas(browser, app, "es", rotas), en: await telas(browser, app, "en", rotas) }).toEqual({ es: nada, en: nada });
});

test("PD-1b: a página da tarefa e a Tokenomics, com a resposta inventada delas, saem no padrão nos dois idiomas", async ({ browser, start }) => {
  const app = await start();
  const rotas = ["/tarefas/77", "/tokenomics", "/agile?visao=como"];
  const prepara = async (page: Page) => {
    await page.route(/\/api\/tokenomics(\?.*)?$/, (r) => r.fulfill({ json: DADOS_PONTOS }));
    await arvore(page, 8);
    await abreTarefa(page, app, [grupo(1, app.runId("tree-main"), { estado: "working" })]);
  };
  const nada = Object.fromEntries(rotas.map((r) => [r, SEM_ACHADOS]));
  expect({ es: await telas(browser, app, "es", rotas, prepara), en: await telas(browser, app, "en", rotas, prepara) }).toEqual({ es: nada, en: nada });
});

// Casos negativos: a checagem tem de acusar cada erro posto na página (um por caso).
async function comErro(browser: Browser, app: App, i: Estrangeiro, rota: string, html: string) {
  const contexto = await browser.newContext({ colorScheme: "dark", viewport: { width: 1248, height: 790 } });
  await contexto.addCookies([{ name: "obs-idioma-escolhido", value: i, url: app.url("/") }]);
  const page = await contexto.newPage();
  await page.goto(app.url(rota));
  await expect(page.locator("main").first()).toBeVisible();
  await page.locator("main").first().evaluate((m, h) => m.insertAdjacentHTML("beforeend", h), html);
  const a = await varre(page, i, rota);
  await contexto.close();
  return a;
}

test("PD-2: um texto da tabela em português, num idioma estrangeiro, é acusado", async ({ browser, start }) => {
  const app = await start();
  const a = await comErro(browser, app, "es", "/finops", "<p>Tarefas</p>");
  expect(a.pt, "texto em português acusado").toContain("Tarefas");
});

test("PD-3: um número no formato do português, em inglês, é acusado", async ({ browser, start }) => {
  const app = await start();
  const a = await comErro(browser, app, "en", "/finops", "<p>US$ 3.386,14</p>");
  expect(a.numeros, "número fora do formato acusado").toContain("US$ 3.386,14");
});

test("PD-4: um papel em minúscula é acusado", async ({ browser, start }) => {
  const app = await start();
  const a = await comErro(browser, app, "en", "/finops", "<p>worker</p>");
  expect(a.papeis, "papel em minúscula acusado").toContain("worker");
});

test("PD-5: um modelo com peso menor que 600 é acusado", async ({ browser, start }) => {
  const app = await start();
  const a = await comErro(browser, app, "en", "/finops", '<p><span style="font-weight:400">Sonnet 5.6</span></p>');
  expect(a.modelos, "modelo sem negrito acusado").toEqual(["Sonnet 5.6"]);
});
