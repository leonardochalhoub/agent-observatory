// Datas dos passos (folha datas-dos-passos): o cartão do quadro, a lista de Tarefas, a página de uma factory, a linha do tempo da tarefa e
// o projeto das Execuções. Dados INVENTADOS ("Loja Aurora"), por rotas mockadas; a factory e as Execuções usam o servidor com as fixtures.
// Contas de Brasília (UTC−3, sem horário de verão): cada hora esperada traz a conta em comentário.
import type { Page } from "@playwright/test";
import { expect, respostaDeLista, test } from "./app";
import { avisosFalsos, cartao, cena, colunas, quadroFalso } from "./dashboard-cena";

const HORA = 3_600_000;
const iso = (ms: number) => new Date(ms).toISOString();
// relógios de teste: 22/12/2026 às 19:00 de Brasília (2026), e 2 de janeiro de 2027 às 12:00 de Brasília (2027)
const AGORA_2026 = Date.parse("2026-12-22T22:00:00Z");
const AGORA_2027 = Date.parse("2027-01-02T15:00:00Z");
const um = (page: Page, numero: number) => page.locator(`[data-testid="quadro-cartao"][data-numero="${numero}"]`);
const marcos = (over: Record<string, string | null> = {}) => ({ pedida: null, comecou: null, esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: null, cancelada: null, ...over });
// a métrica de uma tarefa sem execução (o formato de `Metric` do servidor)
const semTotal = { tokens: { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 0 }, nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 };

test("DP-E1 o cartão do quadro diz o passo e o dia de Brasília junto do 'há'; a hora e o fuso vão para a dica; com o relógio em 2027, o dia de dezembro traz o ano", async ({ page, start }) => {
  // 21:57Z − 3 h = 18:57 de 22/12/2026 (a data de Começou do cartão)
  const andamento = [cartao(511, "Corrigir o filtro de período da lista", "andamento", "Em andamento", 3, { workers: 3, marco: { passo: "comecou", em: "2026-12-22T21:57:00Z" } })];
  await page.clock.setFixedTime(new Date(AGORA_2026));
  await avisosFalsos(page);
  await cena(page, { quadro: (p) => quadroFalso(p, colunas({ andamento })) });
  const app = await start();
  await page.goto(app.url("/"));
  const c = um(page, 511);
  // a linha do cartão: o passo, o dia e o "há" (21:57Z são 3 min antes de 22:00Z); a hora fica na dica
  await expect(c.getByTestId("quadro-marco")).toHaveText("Começou 22/12");
  await expect(c.getByTestId("quadro-meta")).toContainText("Começou 22/12 · há 3 min");
  await expect(c.getByTestId("quadro-marco")).toHaveAttribute("title", /^Começou 22\/12\/2026 18:57:\d\d, UTC−3$/);
  // relógio em 2 de janeiro de 2027: a mesma tarefa traz o ano de 2026
  await page.clock.setFixedTime(new Date(AGORA_2027));
  await page.reload();
  await expect(um(page, 511).getByTestId("quadro-marco")).toHaveText("Começou 22/12/2026");
});

test("DP-E2 em andamento sem ninguém trabalhando diz 'Ociosa desde' com a hora do último sinal; o nome do bot aparece inteiro", async ({ page, start }) => {
  // 20:30Z − 3 h = 17:30 de 22/12/2026 (último sinal)
  const ociosa = [cartao(512, "Revisar o texto da vitrine", "sem-sinal", "Sem ninguém agora", 0, { bot: "Bot de engenharia de produto", marco: { passo: "ociosa", em: "2026-12-22T20:30:00Z" } })];
  await page.clock.setFixedTime(new Date(AGORA_2026));
  await avisosFalsos(page);
  await cena(page, { quadro: (p) => quadroFalso(p, colunas({ andamento: ociosa })) });
  const app = await start();
  await page.goto(app.url("/"));
  const c = um(page, 512);
  // o dia na linha, junto do "há"; a hora de Brasília (17:30 de 22/12) na dica
  await expect(c.getByTestId("quadro-marco")).toHaveText("Ociosa desde 22/12");
  await expect(c.getByTestId("quadro-marco")).toHaveAttribute("title", "Ociosa desde 22/12/2026 17:30:00, UTC−3");
  await expect(c.getByTestId("quadro-bot")).toHaveText("Bot de engenharia de produto");
  // o nome não corta: a largura do texto cabe no que sobra do cartão
  expect(await c.getByTestId("quadro-bot").evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
});

// BASE_INTEIROS: quantos cartões inteiros cada coluna mostra a 1272 × 649, medidos no base atual (HEAD = painel-v1 + testes desta folha, 25/12).
// A medida de 24/12 (2, 2, 2, 0, 3) era de antes da pausa de painel-v1: o número que vale é o de hoje.
const BASE_INTEIROS: number[] = [1, 2, 1, 0, 2];
test("DP-E3 a 1272 × 649 o Dashboard não rola, cada coluna mostra os mesmos cartões inteiros de antes, e cada data fica na linha ou só na dica (o cartão não cresce)", async ({ page, start }) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.clock.setFixedTime(new Date(AGORA_2026));
  await avisosFalsos(page);
  await cena(page);
  const app = await start();
  await page.goto(app.url("/"));
  await expect(page.getByTestId("quadro-cartao").first()).toBeVisible();
  const inteiros = await page.locator('section[data-testid^="coluna-"]').evaluateAll((cols) =>
    cols.map((col) => {
      const fim = col.getBoundingClientRect().bottom;
      return [...col.querySelectorAll<HTMLElement>('[data-testid="quadro-cartao"]')].filter((c) => c.getBoundingClientRect().bottom <= fim).length;
    }),
  );
  expect(inteiros).toEqual(BASE_INTEIROS);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);
  // a regra do Designer (25/12): a data vai na última linha; se não cabe sem o cartão crescer, sai da linha e fica na dica (title do cartão)
  const regra = await page.getByTestId("quadro-cartao").evaluateAll((cards) =>
    cards.map((c) => {
      const marco = c.querySelector<HTMLElement>('[data-parte="marco"]');
      if (!marco) return "sem marco";
      if (!marco.hidden) return "na linha";
      return (c.getAttribute("title") ?? "").includes("UTC−3") ? "na dica" : "sumiu";
    }),
  );
  expect(regra.filter((r) => r === "sumiu"), "data que não está nem na linha nem na dica").toEqual([]);
});

test("DP-E4 a lista de Tarefas tem as colunas Pedida, Começou e Concluída, com dia em cima e hora embaixo; traço no que não aconteceu", async ({ page, start }) => {
  // contas (UTC−3): 17:07Z → 14:07; 17:20Z → 14:20; 18:10Z → 15:10; 13:00Z → 10:00; 10:00Z → 07:00; 12:00Z → 09:00.
  // as datas de 21/12 ficam na semana do período padrão (21/12 a 27/12), com o relógio em 22/12
  const tarefas = [
    { numero: 101, titulo: "Vitrine da Loja Aurora", resumo: null, estado: "done", bot: "bot-a", criadaEm: "2026-12-23T17:07:00Z", atualizadaEm: "2026-12-23T18:10:00Z", despachos: [], execucoes: [], total: semTotal, marcos: marcos({ pedida: "2026-12-23T17:07:00Z", comecou: "2026-12-23T17:20:00Z", concluida: "2026-12-23T18:10:00Z" }) },
    { numero: 102, titulo: "Tabela de preços inventada", resumo: null, estado: "planned", bot: "bot-a", criadaEm: "2026-12-21T13:00:00Z", atualizadaEm: "2026-12-21T13:00:00Z", despachos: [], execucoes: [], total: semTotal, marcos: marcos({ pedida: "2026-12-21T13:00:00Z" }) },
    { numero: 103, titulo: "Carrinho sem passo", resumo: null, estado: "done", bot: "bot-a", criadaEm: "2026-12-21T10:00:00Z", atualizadaEm: "2026-12-21T12:00:00Z", despachos: [], execucoes: [], total: semTotal, marcos: marcos({ pedida: "2026-12-21T10:00:00Z", concluida: "2026-12-21T12:00:00Z" }) },
  ];
  await page.clock.setFixedTime(new Date(AGORA_2026));
  await page.route("**/api/tarefas", (route) => route.fulfill({ json: { tarefas } }));
  const app = await start();
  await page.goto(app.url("/tarefas"));
  const primeira = page.getByTestId("tarefa-cartao").filter({ hasText: "Vitrine da Loja Aurora" });
  await expect(primeira.getByTestId("tarefa-pedida")).toHaveText("23/12 14:07");
  await expect(primeira.getByTestId("tarefa-comecou")).toHaveText("23/12 14:20");
  await expect(primeira.getByTestId("tarefa-concluida")).toHaveText("23/12 15:10");
  const planejada = page.getByTestId("tarefa-cartao").filter({ hasText: "Tabela de preços inventada" });
  await expect(planejada.getByTestId("tarefa-comecou")).toHaveText("–");
  await expect(planejada.getByTestId("tarefa-concluida")).toHaveText("–");
  const semPasso = page.getByTestId("tarefa-cartao").filter({ hasText: "Carrinho sem passo" });
  await expect(semPasso.getByTestId("tarefa-comecou")).toHaveText("–");
  await expect(semPasso.getByTestId("tarefa-concluida")).toHaveText("21/12 09:00");
  // com o relógio em 2027, as datas de 2026 trazem o ano, em duas linhas; o período de 6 meses cobre dezembro de 2026
  await page.clock.setFixedTime(new Date(AGORA_2027));
  await page.goto(app.url("/tarefas?periodo=6meses"));
  await expect(page.getByTestId("tarefa-cartao").filter({ hasText: "Vitrine da Loja Aurora" }).getByTestId("tarefa-pedida")).toHaveText("23/12/2026 14:07");
});

test("DP-E5 a página de uma factory tem as colunas Pedida, Começou e Concluída, no mesmo formato, e o traço no que não aconteceu (resposta inventada, com a forma do servidor)", async ({ page, start }) => {
  const base = { resumo: "Resumo inventado.", repos: ["loja-aurora"], estado: "trabalhando", agentesAgora: 0, ultimaAtividade: null, concluidas: 1, execucoes: 1, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 } };
  const linha = (numero: number, titulo: string, estado: string, m: Record<string, string | null>) => ({ numero, titulo, estado, atualizadaEm: m.concluida ?? m.comecou ?? m.pedida, execucoes: 1, agora: false, marcos: marcos(m) });
  const loja = { id: "loja-aurora", nome: "Loja Aurora", ...base, tarefas: [
    linha(101, "Vitrine da Loja Aurora", "done", { pedida: "2026-12-23T17:07:00Z", comecou: "2026-12-23T17:20:00Z", concluida: "2026-12-23T18:10:00Z" }),
    linha(102, "Tabela de preços inventada", "planned", { pedida: "2026-12-21T13:00:00Z" }),
  ] };
  const sem = { id: "sem-factory", nome: "Sem factory", ...base, tarefas: [] };
  await page.clock.setFixedTime(new Date(AGORA_2026));
  await page.route("**/api/factories*", (route) => route.fulfill({ json: { periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" }, avisos: [], factories: [loja], sem } }));
  const app = await start();
  await page.goto(app.url("/factories/loja-aurora"));
  const linhas = page.getByTestId("factory-tarefa");
  await expect(linhas.first()).toBeVisible();
  const formato = /^(\d\d\/\d\d( \d\d:\d\d)?|\d\d\/\d\d\/\d{4} \d\d:\d\d|–)$/;
  for (const coluna of ["factory-tarefa-pedida", "factory-tarefa-comecou", "factory-tarefa-concluida"]) {
    const textos = await linhas.first().getByTestId(coluna).allTextContents();
    expect(textos.length, coluna).toBe(1);
    expect(textos[0], coluna).toMatch(formato);
  }
  // a conta: 17:07Z → 14:07; 17:20Z → 14:20; 18:10Z → 15:10 (23/12); a planejada só tem Pedida
  await expect(linhas.first().getByTestId("factory-tarefa-pedida")).toHaveText("23/12 14:07");
  await expect(linhas.first().getByTestId("factory-tarefa-concluida")).toHaveText("23/12 15:10");
  await expect(linhas.nth(1).getByTestId("factory-tarefa-comecou")).toHaveText("–");
  await expect(linhas.nth(1).getByTestId("factory-tarefa-concluida")).toHaveText("–");
});

test("DP-E6 a linha do tempo da tarefa lista os passos que aconteceram, em ordem de hora, com a data de Brasília e o intervalo em horas", async ({ page, start }) => {
  // Pedida 12:00Z = 09:00; Começou 12:05Z = 09:05; Último sinal 13:00Z = 10:00; Concluída 15:00Z = 12:00 (de 22/12); Esperando você 14:00Z = 11:00
  const historia = {
    numero: 77, titulo: "Vitrine da Loja Aurora", descricao: null, prontoQuando: null, estado: "done", bot: "Bot Inventado A",
    criadaEm: "2026-12-22T12:00:00Z", comecouEm: "2026-12-22T12:05:00Z", atualizadaEm: "2026-12-22T15:00:00Z", terminadaEm: "2026-12-22T15:00:00Z", notaFinal: null,
    pergunta: null, espera: null, prs: [],
    marcos: marcos({ pedida: "2026-12-22T12:00:00Z", comecou: "2026-12-22T12:05:00Z", esperandoVoce: "2026-12-22T14:00:00Z", ultimoSinal: "2026-12-22T13:00:00Z", concluida: "2026-12-22T15:00:00Z" }),
    conversa: { completa: true, comentarios: 0, doDono: 0, acontecimentos: [] },
  };
  const tarefa = { tarefa: { numero: 77, titulo: "Vitrine da Loja Aurora", resumo: "Resumo inventado.", estado: "done", bot: "Bot Inventado A", criadaEm: "2026-12-22T12:00:00Z", atualizadaEm: "2026-12-22T15:00:00Z", despachos: [], execucoes: [], total: { tokens: { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 0 }, nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 } }, despachos: [] };
  await page.clock.setFixedTime(new Date(AGORA_2026));
  await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: tarefa }));
  await page.route("**/api/tarefas/77/spec*", (r) => r.fulfill({ json: { tipo: "nenhuma" } }));
  await page.route("**/api/agile/historias/77", (r) => r.fulfill({ json: historia }));
  const app = await start();
  await page.goto(app.url("/tarefas/77?aba=conversa"));
  const marcosNaLinha = page.getByTestId("datas-marco");
  await expect(marcosNaLinha.locator('[data-passo]')).toHaveText([/^Pedida/, /^Começou/, /^Último sinal/, /^Esperando você desde/, /^Concluída/]);
  // a conta: 12:00Z → 09:00, 12:05Z → 09:05, 13:00Z → 10:00, 14:00Z → 11:00, 15:00Z → 12:00 (todos de 22/12, sem ano)
  await expect(marcosNaLinha.locator('[data-passo="pedida"]')).toContainText("22/12 09:00");
  await expect(marcosNaLinha.locator('[data-passo="concluida"]')).toContainText("22/12 12:00");
  // intervalo entre marcos em horas, com espaço que não quebra antes da unidade (U+00A0)
  await expect(marcosNaLinha.locator('[data-passo="esperando-voce"]')).toContainText("1\u00a0h 0\u00a0min depois");
});

test("DP-E7 nenhum projeto das Execuções passa da borda do cartão em 390, 984 e 1272; o que corta tem reticências e o texto inteiro no título; 'cópia temporária' não é nome de projeto", async ({ page, start }) => {
  const app = await start();
  const real = await app.json("/api/runs");
  // três execuções viram do caso do dono: repositório "cópia temporária" e um motivo longo, que corta o projeto
  const LONGO = "O comando terminou com erro na etapa de conferência e ninguém está refazendo a tarefa agora";
  const runs = real.runs.map((r: any, i: number) => (i < 3 ? { ...r, repo: "cópia temporária", solto: LONGO } : r));
  await page.route("**/api/runs?*", (route) => route.fulfill({ json: respostaDeLista(route.request().url(), real, runs) }));
  for (const largura of [390, 984, 1272]) {
    await page.setViewportSize({ width: largura, height: 800 });
    await page.goto(app.url("/execucoes"));
    await expect(page.getByTestId("run-item").first()).toBeVisible();
    const cartoes = await page.getByTestId("run-item").evaluateAll((itens) =>
      itens.slice(0, 3).map((item) => {
        const p = item.querySelector<HTMLElement>('[data-testid="run-projeto"]')!;
        const caixa = p.getBoundingClientRect();
        const cortado = p.scrollWidth > p.clientWidth;
        return {
          // a caixa do projeto cabe no cartão (o corte de 21 px era a caixa passando da borda)
          dentro: caixa.right <= item.getBoundingClientRect().right + 0.5,
          cortado,
          reticencias: getComputedStyle(p).textOverflow === "ellipsis",
          titulo: p.getAttribute("title") ?? "",
          texto: p.textContent?.trim() ?? "",
        };
      }),
    );
    for (const c of cartoes) {
      expect(c.dentro, `${largura} px: o projeto passa da borda`).toBe(true);
      expect(c.texto.startsWith("cópia temporária"), `${largura} px: "cópia temporária" como nome de projeto`).toBe(false);
      if (c.cortado) {
        expect(c.reticencias, `${largura} px: corte sem reticências`).toBe(true);
        expect(c.titulo.length, `${largura} px: título sem o texto inteiro`).toBeGreaterThan(c.texto.length - 2);
      }
    }
  }
});
