// Tarefa 405, fecho das telas: nomes no idioma escolhido e quatro cortes de layout. Dados inventados.
import type { Page } from "@playwright/test";
import { type App, expect, test } from "./app";
import { fabricasDe, DADOS_TRES } from "./tokenomics-dados";
import { trace } from "./trace-na-ordem-cena";
import { rotaTokenomics } from "./tokenomics-leitura";

const IDIOMAS = ["pt", "es", "en"] as const;
type Idioma = (typeof IDIOMAS)[number];

async function no(page: Page, app: App, idioma: Idioma, largura: number, altura: number) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
  await page.setViewportSize({ width: largura, height: altura });
}
const passos = (page: Page, lista: unknown[]) => page.route("**/api/caminho?*", (r) => r.fulfill({ json: { passos: lista, abas: null } }));
const passo = (tipo: string, nome: string, href: string) => ({ tipo, nome, href });

test("F-1: o nome montado pelo servidor sai no idioma no caminho do topo e nos níveis da Tokenomics; título de tarefa sai como veio", async ({ page, start }) => {
  const app = await start();
  const TITULO = "Arrumar a tarefa não identificada";
  await passos(page, [passo("tarefa", TITULO, "/tarefas/1"), passo("trace", "Agente · tarefa não identificada", "/traces/9"), passo("trace", "JUIZ de código e SQL · tarefa não identificada", "/traces/8")]);
  const soma = { chamadas: 1, ferramentas: 0, nova: 1000, gravada: 0, relida: 0, sai: 100, raciocinio: 0, nanoUsd: 1, semPreco: 0 };
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS_TRES }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe("semana") }));
  await page.route(/\/api\/tokenomics\/camadas(\?.*)?$/, (r) => r.fulfill({ json: {
    nivel: "tarefa", caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }, { nivel: "tarefa", id: 102, nome: TITULO }], total: soma, quantas: 1, pagina: null, paginas: null, noTempo: [],
    linhas: [{ ...soma, id: 3, nome: "Agente · tarefa não identificada", papel: "worker", especialista: "especialista-telas", modelos: [], trace: "/traces/3" }],
  } }));
  for (const [idioma, agente, juiz] of [["es", "Agente · tarea sin identificar", "tarea sin identificar"], ["en", "Agent · task not identified", "Code and SQL JUDGE · task not identified"]] as const) {
    await no(page, app, idioma, 1272, 649);
    await page.goto(app.url("/traces?tarefa=1"));
    const caminho = page.getByTestId("caminho");
    await expect(caminho).toContainText(agente);
    await expect(caminho).toContainText(juiz);
    await expect(caminho).toContainText(TITULO);
    await page.goto(app.url("/tokenomics?periodo=semana&camada=t102"));
    const camadas = page.locator("#camadas");
    await expect(camadas.locator('[data-linha="3"]')).toContainText(agente);
    await expect(camadas.locator("nav")).toContainText(TITULO);
  }
});

test("F-2: Sem factory no caminho do topo sai traduzido com o mesmo link; factory declarada sai como veio", async ({ page, start }) => {
  const app = await start();
  await passos(page, [passo("factory", "Sem factory", "/factories/sem-factory"), passo("factory", "Loja Aurora", "/factories/loja-aurora"), passo("tarefa", "Vitrine Aurora", "/tarefas/1")]);
  for (const [idioma, sem] of [["es", "Sin factory"], ["en", "No factory"]] as const) {
    await no(page, app, idioma, 1272, 649);
    await page.goto(app.url("/traces?tarefa=1"));
    const caminho = page.getByTestId("caminho");
    await expect(caminho.getByRole("link", { name: sem, exact: true })).toHaveAttribute("href", "/factories/sem-factory");
    await expect(caminho.getByRole("link", { name: "Loja Aurora", exact: true })).toBeVisible();
  }
});

test("F-3: a 390 o rótulo Tarefa do cartão de Agentes não cola no valor", async ({ page, start }) => {
  const app = await start();
  const linha = { sessaoId: "s1", nome: "Ari da Loja Aurora", papel: "worker", especialidade: null, modelos: [], esforcos: [], nanoUsd: null, tarefas: [] };
  await page.route("**/api/agentes**", (r) => r.fulfill({ json: { rows: [linha, { ...linha, sessaoId: "s2", tarefas: [{ numero: 7, titulo: "Vitrine Aurora" }] }], catalogoLido: true } }));
  for (const idioma of IDIOMAS) {
    await no(page, app, idioma, 390, 844);
    await page.goto(app.url("/agentes"));
    await expect(page.locator(".cartao-agente")).toHaveCount(2);
    const vaos = await page.locator(".cartao-agente .sessao-rotulo").evaluateAll((rotulos) =>
      rotulos.map((rotulo) => {
        const a = rotulo.getBoundingClientRect();
        const depois = rotulo.nextElementSibling!.getBoundingClientRect();
        return depois.top >= a.bottom - 1 ? 99 : depois.left - a.right;
      }));
    expect(Math.min(...vaos), `${idioma} ${vaos}`).toBeGreaterThanOrEqual(3.9);
  }
});

test("F-4: a 390 o campo Buscar de Traces não cruza o botão de filtros, o primeiro cartão começa até 500 e o indicador tem 14 px", async ({ page, start }) => {
  const app = await start();
  await passos(page, [passo("tarefa", "Vitrine Aurora", "/tarefas/1")]);
  await page.route("**/api/traces?*", (r) => r.fulfill({ json: { total: 1, count: 1, rows: [trace], stats: { traces: 1, spans: 30, tokens: 600, nanoUsd: 0, durationMs: 6000, tools: 6, errors: 0 }, opcoes: { tarefas: [trace.tarefa], projetos: [trace.project], modelos: [trace.model] } } }));
  for (const idioma of IDIOMAS) {
    for (const rota of ["/traces", "/traces?tarefa=1"]) {
      await no(page, app, idioma, 390, 844);
      await page.goto(app.url(rota));
      const cartao = page.getByTestId("trace-cartao").first();
      const busca = page.locator('input[type="search"]');
      const filtros = page.getByRole("button", { name: /^(Filtros|Filters)/ });
      await expect(busca).toBeVisible();
      await expect(filtros).toBeVisible();
      const [a, b] = [(await busca.boundingBox())!, (await filtros.boundingBox())!];
      expect(a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height, `${idioma} ${rota}`).toBe(false);
      const valores = await page.locator(".trace-stat-valor").evaluateAll((es) => es.map((e) => getComputedStyle(e).fontSize));
      expect(new Set(valores), `${idioma} ${rota}`).toEqual(new Set(["14px"]));
      expect((await cartao.boundingBox())!.y, idioma).toBeLessThanOrEqual(500);
    }
  }
});

test("F-5: a 390 o quadro da Agile mostra o nome da pílula inteiro, na linha do Ao vivo", async ({ page, start }) => {
  const app = await start();
  for (const idioma of IDIOMAS) {
    await no(page, app, idioma, 390, 844);
    await page.goto(app.url("/agile?visao=quadro"));
    await expect(page.locator(".qe").first()).toBeVisible();
    const nome = page.locator(".faixa-nome span").first();
    await expect(nome).toBeVisible();
    const corte = await nome.evaluate((e) => ({ x: e.scrollWidth - e.clientWidth, y: e.scrollHeight - e.clientHeight, linhas: e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight), texto: e.textContent }));
    expect(corte.x, `${idioma} ${JSON.stringify(corte)}`).toBeLessThanOrEqual(0);
    expect(corte.y, `${idioma} ${JSON.stringify(corte)}`).toBeLessThanOrEqual(0);
    expect(corte.linhas, idioma).toBeLessThanOrEqual(2.1);
    const [pilula, aoVivo] = [(await page.locator(".faixa-pilula").boundingBox())!, (await page.locator(".faixa > .ao-vivo > button").boundingBox())!];
    expect(Math.abs(pilula.y + pilula.height / 2 - (aoVivo.y + aoVivo.height / 2)), idioma).toBeLessThan(2);
  }
});

test("F-6: a 1272 há pelo menos 8 px entre a palavra Tarefa e a caixa de busca da Tokenomics", async ({ page, start }) => {
  const app = await start();
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS_TRES }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe("semana") }));
  for (const idioma of IDIOMAS) {
    await no(page, app, idioma, 1272, 649);
    await page.goto(app.url("/tokenomics?periodo=semana"));
    const rotulo = page.locator(".busca-tarefa");
    await expect(rotulo).toBeVisible();
    const vao = await rotulo.evaluate((label) => {
      const faixa = document.createRange();
      faixa.selectNodeContents(label.firstChild!);
      return label.querySelector("input")!.getBoundingClientRect().left - faixa.getBoundingClientRect().right;
    });
    expect(vao, idioma).toBeGreaterThanOrEqual(8);
  }
});

test("F-7: em inglês, Latest operations mostra data com mês antes e AM ou PM; em pt e es o nome não muda", async ({ page, start }) => {
  const app = await start();
  const op = (id: number, titulo: string) => ({ id, agente: `agente-${id}`, titulo, quando: new Date(Date.UTC(2026, 11, 10, 15, 0) - id * 60_000).toISOString(), projeto: "loja", papel: "worker", modelos: ["claude-haiku-5-5"], cobranca: "subscription", tokens: 1000, nanoUsd: 1e9, missing: 0, calls: 1 });
  const rows = [op(1, "Loja Aurora · 10/12/2026 00:05:00"), op(2, "Loja Aurora · 10/12/2026 12:00:00"), op(3, "Loja Aurora sem data")];
  await page.route(/\/api\/finops\?.*more=operacoes/, (r) => r.fulfill({ json: { rows } }));
  const EN = ["Loja Aurora · 12/10/2026 12:05:00 AM", "Loja Aurora · 12/10/2026 12:00:00 PM", "Loja Aurora sem data"];
  for (const idioma of IDIOMAS) {
    await no(page, app, idioma, 1272, 649);
    await page.goto(app.url("/finops"));
    const nomes = page.getByTestId("finops-operacoes").locator("tbody th a");
    const esperado = idioma === "en" ? EN : rows.map((o) => o.titulo);
    await expect(nomes).toHaveText(esperado);
    for (const [i, texto] of esperado.entries()) await expect(nomes.nth(i)).toHaveAttribute("title", texto);
  }
});
