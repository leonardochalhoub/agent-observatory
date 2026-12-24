// F62 agora-na-tela: a frase na página da tarefa, o nó "Na fila" no grafo, a linha do cartão e os três idiomas. Cena inventada ("Loja Aurora", "Nina", "Caio").
import type { Page, Route } from "@playwright/test";
import { expect, node, openRun, test } from "./app";
import { AGORA, cartao, cena, colunas, quadroFalso } from "./dashboard-cena";
import { abreTelaEm } from "./idioma-tela";

const MIN = 60_000;
const iso = (min: number) => new Date(Date.parse(AGORA) - min * MIN).toISOString(); // conta: AGORA − min × 60 000 ms
const passo = (etapa: string, min: number, over: Record<string, unknown> = {}) => ({
  etapa, desde: iso(min), worker: "Nina", especialista: "especialista-telas", naFrente: null, folha: "T-20261222-tela-exemplo", titulo: "Loja Aurora: página da tarefa", ...over,
});
// título de 150 letras: 150 × 11 px ≈ 1650 px, mais que 1208 px de largura útil a 1272 px (1272 − 2 × 32 de margem): duas linhas
const TITULO_LONGO = "Loja Aurora: relatório de vendas por região com o total do mês à vista, a média de cada loja e o texto de cada gráfico em linguagem simples para a diretoria";
const metrica = (nanoUsd: number, min: number) => ({ tokens: { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 2 }, nanoUsd, missing: 0, calls: 9, startedAt: null, endedAt: null, durationMs: min * MIN, agents: 9 });
const METRICA = { tokens: { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 2 }, nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 };
const corpo = (agora: unknown, estado = "in_progress") => ({
  tarefa: { numero: 257, titulo: TITULO_LONGO, resumo: null, estado, bot: "bot-aurora", criadaEm: iso(600), atualizadaEm: iso(0), despachos: [], execucoes: [], total: METRICA, revisao: null },
  despachos: [],
  agora,
});
/** A página da tarefa 257 com o passo dado; o relógio do navegador fixo em AGORA. */
async function abrePagina(page: Page, app: { url: (p: string) => string }, agora: unknown, estado = "in_progress") {
  await page.clock.setFixedTime(new Date(AGORA));
  await page.route("**/api/tarefas/257", (r) => r.fulfill({ json: corpo(agora, estado) }));
  await page.goto(app.url("/tarefas/257"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(TITULO_LONGO);
}
/** A árvore da cena, com `agora` acrescentado e a raiz no estado pedido. */
const comAgora = (passos: unknown[] | null, raiz = "running") => async (route: Route) => {
  const tree = await (await route.fetch()).json();
  tree.agora = passos;
  for (const n of tree.nodes) if (n.id === tree.root) n.status = raiz;
  await route.fulfill({ json: tree });
};

test.describe("página da tarefa", () => {
  test("AG-1 (B-1, B-2): a frase aparece logo abaixo do título, nos cinco passos, com o gênero do nome; sem nome, \"A folha\" ou \"O código\"", async ({ page, start }) => {
    const app = await start();
    const casos: [string, unknown, string][] = [
      ["escrevendo", [passo("escrevendo", 3)], "A WORKER Nina está escrevendo o código há 3 min."],
      ["escrevendo masculino", [passo("escrevendo", 3, { worker: "Caio" })], "O WORKER Caio está escrevendo o código há 3 min."],
      ["testando", [passo("testando", 3)], "O código da WORKER Nina está em teste há 3 min."],
      ["conferindo", [passo("conferindo", 3)], "O código da WORKER Nina está sendo conferido em cópia limpa há 3 min."],
      ["entregando", [passo("entregando", 1)], "A WORKER Nina está entregando o código há 1 min."],
      ["fila", [passo("fila", 12, { naFrente: 2 })], "A WORKER Nina espera vaga da máquina há 12 min, 2 na frente."],
      ["escrevendo sem nome", [passo("escrevendo", 3, { worker: null })], "A folha está escrevendo o código há 3 min."],
    ];
    for (const [nome, agora, esperado] of casos) {
      await abrePagina(page, app, agora);
      const frase = page.getByTestId("agora-frase");
      await expect(frase, nome).toHaveText(esperado);
      await expect(frase, nome).toHaveAttribute("aria-live", "polite");
      // conta: a frase fica abaixo do h1 (o y do h1 + a altura dele ≤ o y da frase)
      const [titulo, linha] = await Promise.all([page.getByRole("heading", { level: 1 }).boundingBox(), frase.boundingBox()]);
      expect(linha!.y, nome).toBeGreaterThanOrEqual(titulo!.y + titulo!.height);
    }
  });

  test("AG-2 (A-2): a 1272 × 649, com título de duas linhas, a frase tem uma linha de 28 px e a página não rola", async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: 1272, height: 649 });
    await abrePagina(page, app, [passo("escrevendo", 3)]);
    const frase = (await page.getByTestId("agora-frase").boundingBox())!;
    // conta: 28 px de linha; 1 px de folga para o arredondamento do navegador
    expect(frase.height, "altura da frase").toBeLessThanOrEqual(29);
    expect((await page.getByRole("heading", { level: 1 }).boundingBox())!.height, "título em duas linhas").toBeGreaterThan(28);
    // conta: 649 px da janela; a página inteira cabe, sem rolagem vertical
    expect(await page.evaluate(() => document.documentElement.scrollHeight), "altura da página").toBeLessThanOrEqual(649);
  });

  test("AG-7 (B-1, legado): sem passo, ou com a lista vazia, a página não tem a frase e não ganha altura entre o título e a faixa de números", async ({ page, start }) => {
    const app = await start();
    // vão entre o fim do título e a faixa: não depende do que carrega acima dele
    const vao = async () => {
      const [titulo, faixa] = await Promise.all([page.getByRole("heading", { level: 1 }).boundingBox(), page.getByTestId("tarefa-faixa").boundingBox()]);
      return Math.round(faixa!.y - (titulo!.y + titulo!.height));
    };
    const alturas: number[] = [];
    for (const agora of [null, []]) {
      await abrePagina(page, app, agora);
      await expect(page.getByTestId("agora-frase")).toHaveCount(0);
      await expect(page.getByTestId("agora-fila")).toHaveCount(0);
      // conta: menos que os 28 px da linha da frase
      await expect.poll(vao).toBeLessThan(28);
      alturas.push(await vao());
    }
    expect(alturas[1], "vão com a lista vazia igual ao de sem o campo").toBe(alturas[0]);
  });

  test("AG-8 (colisao, D3): dois passos da mesma tarefa: a frase é o mais antigo (o WORKER Caio), e o outro vai para a dica (da WORKER Nina)", async ({ page, start }) => {
    const app = await start();
    await abrePagina(page, app, [passo("testando", 3), passo("escrevendo", 9, { worker: "Caio" })]);
    const frase = page.getByTestId("agora-frase");
    await expect(frase).toHaveText("O WORKER Caio está escrevendo o código há 9 min.");
    await expect(frase).toHaveAttribute("title", /O código da WORKER Nina está em teste há 3 min\./);
  });
});

test.describe("grafo e idiomas", () => {
  test("AG-5 (B-9): a frase sai certa em português, espanhol e inglês", async ({ browser, start }) => {
    const app = await start();
    const esperado = { pt: "A WORKER Nina está escrevendo o código há 3 min.", es: "La WORKER Nina está escribiendo el código desde hace 3 min.", en: "WORKER Nina has been writing the code for 3 min." } as const;
    for (const idioma of ["pt", "es", "en"] as const) {
      const page = await abreTelaEm(browser, app.url("/tarefas/257"), idioma, {
        prepara: async (p) => {
          await p.clock.setFixedTime(new Date(AGORA));
          await p.route("**/api/tarefas/257", (r) => r.fulfill({ json: corpo([passo("escrevendo", 3)]) }));
        },
        pronta: (p) => expect(p.getByTestId("agora-frase")).toBeVisible(),
      });
      await expect(page.getByTestId("agora-frase"), idioma).toHaveText(esperado[idioma]);
      await page.context().close();
    }
  });

  test("AG-3 (B-8): pausar a atualização congela os minutos do nó \"Na fila\"", async ({ page, start }) => {
    const app = await start();
    const raiz = app.runId("tree-main");
    await page.setViewportSize({ width: 1272, height: 790 });
    await page.clock.install({ time: new Date(AGORA) });
    await page.route(`**/api/runs/${raiz}/tree`, comAgora([passo("fila", 12, { naFrente: 2 })]));
    await openRun(page, app, "tree-main");
    await page.getByTestId("tab-arquitetura").click();
    const caixa = page.getByTestId("agora-fila");
    await expect(caixa).toContainText("há 12 min");
    // o botão de pausa mora no painel que a pílula "ao vivo" abre (só a execução e as listas têm pílula)
    await page.locator(".ao-vivo button").first().click();
    await page.getByRole("button", { name: "Pausar atualização" }).click();
    // conta: 4 min = 240 000 ms de relógio correndo com a pausa ligada; o nó continua em 12 min
    await page.clock.runFor(4 * MIN);
    await expect(caixa).toContainText("há 12 min");
    // a releitura ao vivo pode estar em voo quando o servidor do teste fecha: o erro dela não é do caso
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });

  test("AG-6 (R-3, B-4): a WORKER na fila é um nó do grafo, ligado à raiz por \"delegou\"; a raiz que terminou não mostra o nó; data-workers e o número de caixas não mudam", async ({ page, start }) => {
    const app = await start();
    const raiz = app.runId("tree-main");
    await page.setViewportSize({ width: 1272, height: 790 });
    await page.clock.setFixedTime(new Date(AGORA));
    // sem `agora`: a conta de referência, com a raiz rodando
    await page.route(`**/api/runs/${raiz}/tree`, comAgora(null));
    await openRun(page, app, "tree-main");
    const workers = await page.getByTestId("graph").getAttribute("data-workers");
    const caixas = await page.locator('[data-testid="node"]').count();
    // com a fila: o nó "Na fila" ao lado dos outros, com a aresta da raiz
    await page.unroute(`**/api/runs/${raiz}/tree`);
    await page.route(`**/api/runs/${raiz}/tree`, comAgora([passo("fila", 12, { naFrente: 2 })]));
    await page.reload();
    await page.getByTestId("tab-arquitetura").click();
    const caixa = page.getByTestId("agora-fila");
    await expect(caixa).toHaveCount(1);
    await expect(caixa).toContainText("Na fila");
    await expect(caixa).toContainText("WORKER Nina");
    await expect(caixa).toContainText("especialista-telas");
    await expect(caixa).toContainText("há 12 min · 2 na frente");
    await expect(caixa).toContainText("ainda sem custo");
    await expect(caixa).not.toContainText("Sem resultado");
    // conta: a aresta sai da raiz (data-from) e chega ao nó da fila (data-to), do tipo "delegou" (spawn)
    await expect(page.locator('[data-testid="edge"][data-to="agora-fila-0"]')).toHaveAttribute("data-from", "tree-main");
    await expect(page.locator('[data-testid="edge"][data-to="agora-fila-0"]')).toHaveAttribute("data-kind", "spawn");
    // a conta não muda: a equipe e as caixas são as de antes
    await expect(page.getByTestId("graph")).toHaveAttribute("data-workers", workers!);
    await expect(page.locator('[data-testid="node"]')).toHaveCount(caixas);
    // sem painel no clique
    await caixa.click();
    await expect(page.getByTestId("detail")).toHaveCount(0);
    // a raiz que terminou não mostra o nó
    await page.unroute(`**/api/runs/${raiz}/tree`);
    await page.route(`**/api/runs/${raiz}/tree`, comAgora([passo("fila", 12, { naFrente: 2 })], "done"));
    await page.reload();
    await page.getByTestId("tab-arquitetura").click();
    await expect(page.getByTestId("agora-fila")).toHaveCount(0);
    // a releitura ao vivo pode estar em voo quando o servidor do teste fecha: o erro dela não é do caso
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });
});

test.describe("cartão do quadro", () => {
  test("AG-4 (B-5): o cartão em andamento tem o passo no lugar do \"há\" e a mesma altura com e sem ele, a 1272, 984 e 390 px, com custo, duração e workers na linha (o que sai vai para a dica: AV-1)", async ({ page, start }) => {
    const app = await start();
    await page.clock.setFixedTime(new Date(AGORA));
    const titulo = "Corrigir o filtro de período da lista";
    const c = await cena(page, { quadro: (p) => quadroFalso(p, colunas({ andamento: [cartao(511, titulo, "andamento", "Em andamento", 3, { workers: 3, total: metrica(1_460_000_000, 43) })] })) });
    const cartaoDe = () => page.locator('[data-numero="511"]');
    for (const largura of [1272, 984, 390]) {
      await page.setViewportSize({ width: largura, height: 790 });
      // sem passo: o trecho "há 3 min" de sempre
      c.quadro = (p) => quadroFalso(p, colunas({ andamento: [cartao(511, titulo, "andamento", "Em andamento", 3, { workers: 3, total: metrica(1_460_000_000, 43) })] }));
      await page.goto(app.url("/"));
      if (largura <= 900) await page.getByRole("button", { name: /Em andamento/ }).click();
      await expect(cartaoDe().getByTestId("quadro-meta")).toContainText("há 3 min");
      const sem = (await cartaoDe().boundingBox())!;
      // com passo: o trecho do passo, na mesma linha de números
      c.quadro = (p) => quadroFalso(p, colunas({ andamento: [cartao(511, titulo, "andamento", "Em andamento", 3, { workers: 3, total: metrica(1_460_000_000, 43), agora: [passo("escrevendo", 3)] })] }));
      await page.goto(app.url("/"));
      if (largura <= 900) await page.getByRole("button", { name: /Em andamento/ }).click();
      await expect(cartaoDe().getByTestId("quadro-meta"), `${largura} px`).toContainText("escrevendo · 3 min");
      const com = (await cartaoDe().boundingBox())!;
      // conta: 0,5 px de folga para o arredondamento do navegador
      expect(Math.abs(com.height - sem.height), `altura a ${largura} px`).toBeLessThanOrEqual(0.5);
    }
  });
});
