// Folha 197 arquitetura-idioma (parte 5): o desenho, o balão e a página da tarefa em espanhol e inglês.
// Dados inventados (árvore e tarefa "Canteiro novo" das fixturas); a tela decide a língua por cookie.
import { node, test, expect } from "./app";
import { abreTarefa, arvore, grupo } from "./imagem";
import { abreTelaEm, confereTela } from "./idioma-tela";

const execucao = (app: { url: (p: string) => string; runId: (r: string) => number }) => app.url(`/?run=${app.runId("tree-main")}`);

/** A aba Arquitetura abre e a barra de zoom aparece (em 390 px o grafo vira lista, então não se espera o nó). */
const abreArquitetura = async (page: import("@playwright/test").Page) => {
  await page.getByTestId("tab-arquitetura").click({ timeout: 20_000 });
  await expect(page.locator(".graph-bar").first()).toBeAttached();
};

// AI-1: o + e o − são `barra-zoom` (a regra de 44 px no celular procura a classe, não o texto "Aproximar") e têm 44 px a 390 px.
for (const i of ["es", "en"] as const)
  test(`AI-1 (${i}): + e − são barra-zoom e têm 44 px a 390 px`, async ({ browser, start }) => {
    const app = await start();
    const page = await abreTelaEm(browser, execucao(app), i, { prepara: (p) => arvore(p, 8), pronta: abreArquitetura }, [390, 780]);
    await page.getByRole("button", { name: /abrir o grafo|abrir el grafo|open the graph/i }).click(); // abaixo de 900 px o grafo nasce fechado
    const zoom = page.locator(".graph-bar .barra-zoom");
    await expect(zoom).toHaveCount(2);
    for (const b of await zoom.all()) {
      const r = await b.boundingBox();
      expect(r, "botão de zoom na tela").not.toBeNull();
      expect(r!.width, "largura").toBeGreaterThanOrEqual(44);
      expect(r!.height, "altura").toBeGreaterThanOrEqual(44);
    }
  });

// AI-2: com o painel do agente aberto a 1272 px, a barra segue numa linha: os botões estão na mesma altura e a barra não cresce.
for (const i of ["pt", "es", "en"] as const)
  test(`AI-2 (${i}): com o painel aberto a 1272 px, a barra de zoom fica em uma linha`, async ({ browser, start }) => {
    const app = await start();
    const page = await abreTelaEm(browser, execucao(app), i, { prepara: (p) => arvore(p, 8), pronta: abreArquitetura }, [1272, 790]);
    await node(page, "w0").click();
    // só os botões à vista: o resto da barra fica atrás de "Mais" (168)
    const visiveis = page.locator(".graph-bar button:visible");
    await expect(visiveis).not.toHaveCount(0);
    const caixas = (await visiveis.all()).map((b) => b.boundingBox());
    const medidas = await Promise.all(caixas);
    expect(medidas.every((c) => c !== null), "botões à vista com caixa").toBe(true);
    const topos = new Set(medidas.map((c) => Math.round(c!.y)));
    expect(topos.size, "botões na mesma linha").toBe(1);
    const barra = await page.locator(".graph-bar").boundingBox();
    expect(barra!.height, "a barra não ganha linha").toBeLessThanOrEqual(medidas[0]!.height + 16);
    // B-6 da 5: a partir de 900 px, 5 px de cada lado nos botões e 8 px entre eles (sem isso a barra não cabe em português)
    const estilo = await page.locator(".graph-bar").evaluate((b) => ({ gap: getComputedStyle(b).columnGap, pad: getComputedStyle(b.querySelector("button")!).paddingLeft }));
    expect(estilo, "espaçamento largo da barra").toEqual({ gap: "8px", pad: "5px" });
  });

// AI-3: a página da tarefa muda por inteiro em espanhol e inglês; o título de tarefa, que é dado, sai igual nos três.
test("AI-3: a página da tarefa muda em espanhol e inglês e o título da tarefa sai igual", async ({ browser, start }) => {
  const app = await start();
  await confereTela(browser, app.url("/tarefas/77"), {
    prepara: (page) => abreTarefa(page, app, [grupo(1, app.runId("tree-main"), { estado: "working" })]),
    pronta: async (page) => expect(page.getByRole("heading", { level: 1 })).toBeVisible(),
    escopo: "main",
    // o título da tarefa é dado: sai igual nos três
    operacao: "h1",
    inteiros: '[role="tab"]',
    // nomes, modelos e a biblioteca do desenho: dado ou nome próprio, iguais nos três
    iguais: /^(bot-a|tree-main|worker tree-\w+|claude-[a-z]+-[\d-]+|(Opus|Sonnet|Haiku) [\d.]+|React Flow( attribution)?)$/,
  });
});

// AI-4: a dica da aba Arquitetura, numa tarefa sem SUPERVISOR chamado, diz SUPERVISOR em maiúsculas nos três idiomas (B-8).
for (const i of ["pt", "es", "en"] as const)
  test(`AI-4 (${i}): a dica da aba Arquitetura diz SUPERVISOR em maiúsculas`, async ({ browser, start }) => {
    const app = await start();
    const page = await abreTelaEm(browser, app.url("/tarefas/77"), i, {
      prepara: (p) => abreTarefa(p, app, [], { estado: "planned" }),
      pronta: (p) => expect(p.getByRole("heading", { level: 1 })).toBeVisible(),
    }, [1248, 790]);
    const dica = await page.getByTestId("tarefa-trilho").getByRole("tab", { name: /arquitetura|arquitectura|architecture/i }).getAttribute("title");
    expect(dica, "a dica da aba").toMatch(/SUPERVISOR/);
    expect(dica, "sem supervisor em minúsculas").not.toMatch(/supervisor/);
  });
