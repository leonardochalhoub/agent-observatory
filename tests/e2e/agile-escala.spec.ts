// Agile, pontos do dono na escala escolhida e a comparação com o tempo medido (escala-do-dono): AE-1 a AE-3 na coluna de detalhes da tarefa.
// Dados inventados: tarefa 77 "Vitrine da Loja Aurora" (Bot Inventado A), factory Padaria (padaria), épico EP-1 de agile-epicos-cena.ts.
// As gravações são mocks do navegador: quem prova a gravação e a conta é a rota e a função pura (tests/unit). Relógio: 14:30 de São Paulo = 17:30Z de 24/12/2026.
// Textos: src/i18n/agile-muda.json (pt é a chave). Medidas: 90 min = 1 h 30 min (10:00Z a 11:30Z). Nosso 8 na escala atual pede épico (R-6).
import { type Page } from "@playwright/test";
import { expect, test } from "./app";
import { resposta } from "./agile-epicos-cena";
import { grupo } from "./imagem";

test.use({ timezoneId: "America/Sao_Paulo", viewport: { width: 1272, height: 800 } });
test.afterEach(async ({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));
test.describe.configure({ timeout: 180_000 });

const AGORA = new Date("2026-12-24T17:30:00Z");
const AGORA_ISO = "2026-12-24T17:30:00Z";
const zeros = { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 0 };

/** `GET /api/tarefas/77`: a mesma forma de agile-muda.spec.ts. */
const tarefaJson = () => ({
  tarefa: {
    numero: 77, titulo: "Vitrine da Loja Aurora", resumo: "Resumo inventado.", estado: "in_progress", bot: "Bot Inventado A",
    criadaEm: "2026-12-22T12:00:00Z", atualizadaEm: "2026-12-22T15:00:00Z", despachos: [grupo(1, null)], execucoes: [] as number[],
    total: { tokens: zeros, nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 },
  },
  despachos: [grupo(1, null)],
});
/** `GET /api/agile/historias/77`: a conversa vazia, só para abrir a aba. */
const historiaJson = () => ({
  numero: 77, titulo: "Vitrine da Loja Aurora", descricao: null, prontoQuando: null, estado: "in_progress", bot: "Bot Inventado A",
  criadaEm: "2026-12-22T12:00:00Z", comecouEm: "2026-12-22T12:05:00Z", atualizadaEm: AGORA_ISO, terminadaEm: null, notaFinal: null,
  pergunta: null, espera: null, prs: [],
  conversa: { completa: true, comentarios: 0, doDono: 0, acontecimentos: [] },
  // os sete marcos do contrato `Marcos` (src/server/tarefas.ts): a aba Conversa lê `marcos` com Object.keys, então falta quebra a página
  marcos: { pedida: "2026-12-22T12:00:00Z", comecou: "2026-12-22T12:05:00Z", esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: null, cancelada: null },
});

/** A tarefa 77 na árvore do Agile, como o servidor a entrega (R-4: `pontos` é null sem valor do dono). */
interface Tarefa77 {
  coluna: "andamento" | "concluida";
  pontos: { valor: number; escala: "fib" | "cinco" | "fib5"; mudado: { em: string; factory: number }; primeiro: null } | null;
  medidoMin: number | null;
  comparacao: { voce: "abaixo" | "dentro" | "acima"; nos: "abaixo" | "dentro" | "acima"; faixaVoce: { desde: number; ate: number }; faixaNos: { desde: number; ate: number } } | null;
  terminadaEm: string | null;
}
const historia77 = (t: Tarefa77) => ({
  numero: 77, chave: "PAD-77", titulo: "Vitrine da Loja Aurora", epico: "EP-1", factory: "padaria", coluna: t.coluna, esperaVoce: false, bot: "Bot Inventado A",
  pontos: t.pontos, medidoMin: t.medidoMin, comparacao: t.comparacao, comentarios: 0, comecouEm: "2026-12-22T12:05:00Z", mexidaEm: AGORA_ISO,
  terminadaEm: t.terminadaEm, lugar: 1, revisao: false, estado: null, desde: null, pedidaEm: "2026-12-22T12:00:00Z",
});

/** Abre a tarefa 77 na aba Conversa com a árvore `t`; as gravações do campo de pontos vão para `gravacoes`. */
async function abre(page: Page, app: { url: (p: string) => string }, t: Tarefa77, gravacoes: unknown[]) {
  await page.clock.setFixedTime(AGORA);
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.url("/") }]);
  await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: tarefaJson() }));
  await page.route("**/api/tarefas/77/spec*", (r) => r.fulfill({ json: { tipo: "nenhuma" } }));
  await page.route("**/api/agile/historias/77", async (r) => {
    if (r.request().method() === "GET") return r.fulfill({ json: historiaJson() });
    gravacoes.push(r.request().postDataJSON());
    return r.fulfill({ json: { versao: gravacoes.length } });
  });
  // depois de uma gravação a árvore traz o valor gravado, como o servidor: sem isso o selo volta a "–"
  const depois = (): Tarefa77 => {
    const g = gravacoes.at(-1) as { pontos: number; escala: "fib" | "cinco" | "fib5" } | undefined;
    return g ? { ...t, pontos: { valor: g.pontos, escala: g.escala, mudado: { em: AGORA_ISO, factory: 3 }, primeiro: null } } : t;
  };
  await page.route(/\/api\/agile(\?.*)?$/, (r) =>
    r.fulfill({ json: { ...resposta(), faixas: {}, ordem: { versao: gravacoes.length, lista: [] }, historias: [...resposta().historias.filter((h) => h.numero !== 77), historia77(depois())] } }),
  );
  // a página da tarefa pede a árvore com `?tarefa=77`: é a resposta que o servidor esconde o nosso sem o valor do dono (D8)
  const pediu = page.waitForRequest((r) => r.url().endsWith("/api/agile?tarefa=77"));
  await page.goto(app.url("/tarefas/77?aba=conversa"));
  await pediu;
  await expect(page.locator(".conversa-detalhes")).toBeVisible();
}

/** O campo Pontos da coluna de detalhes (o botão com o selo `.agile-pontos`) e a lista dele. */
const campoPontos = (page: Page) => page.locator(".conversa-detalhes button.campo").filter({ has: page.locator(".agile-pontos") });
const lista = (page: Page) => page.locator('.agile-lista[aria-label="Pontos"]');

test("AE-1 (A-2, A-3, R-2, R-3, R-4, R-10): sem valor do dono, a setinha troca para 1 a 5; cada número mostra o seu tempo; dar 4 grava na escala 'cinco'", async ({ page, start }) => {
  const app = await start();
  const gravacoes: unknown[] = [];
  await abre(page, app, { coluna: "andamento", pontos: null, medidoMin: null, comparacao: null, terminadaEm: null }, gravacoes);
  // sem valor do dono: o campo diz para dar o seu, e o nosso não aparece (R-4)
  await expect(campoPontos(page).locator(".agile-pontos")).toHaveText("–");
  await expect(page.getByText("Dê os seus pontos para ver os nossos")).toBeVisible();
  await campoPontos(page).click();
  const l = lista(page);
  await expect(l).toBeVisible();
  // a escala atual: sete valores (1, 2, 3, 5, 8, 13, 21), nenhum marcado (sem valor do dono)
  await expect(l.locator("button[aria-current]")).toHaveCount(7);
  // a setinha troca a escala para 1 a 5: cinco valores, e cada um com o seu tempo (R-3: 30 min, 4 h, 2 dias úteis, 1 semana, sprint)
  await l.getByRole("button", { name: /^Escala:/ }).click();
  await l.getByRole("button", { name: "1 a 5", exact: true }).click();
  await expect(l.locator("button[aria-current]")).toHaveCount(5);
  expect(await l.locator("button[aria-current] .agile-pontos").allInnerTexts()).toEqual(["1", "2", "3", "4", "5"]);
  for (const prazo of ["até 30 min", "até 4 h", "até 2 dias úteis", "até 1 semana", "a sprint inteira"]) await expect(l).toContainText(prazo);
  // dar 4: a gravação leva a escala "cinco" (R-10); o selo mostra 4 na própria escala, sem conversão
  await l.locator("button[aria-current]", { has: page.locator('.agile-pontos:text-is("4")') }).click();
  expect(gravacoes.at(-1)).toEqual({ pontos: 4, escala: "cinco", antes: null, depois: 4 });
  await expect(campoPontos(page).locator(".agile-pontos")).toHaveText("4");
});

test("AE-2 (A-5, R-5): história pronta com seu 1 (de 1 a 5) e nosso 3, medidos 90 min: a tela diz que você subestimou e que nós superestimamos", async ({ page, start }) => {
  const app = await start();
  // 90 min = 1 h 30 min. Você: 90 acima de 30 (faixa do 1), subestimou. Nós: 90 abaixo de 600 (faixa do 3 de 600 a 960), superestimamos.
  await abre(page, app, {
    coluna: "concluida",
    pontos: { valor: 1, escala: "cinco", mudado: { em: AGORA_ISO, factory: 3 }, primeiro: null },
    medidoMin: 90,
    comparacao: { voce: "acima", nos: "abaixo", faixaVoce: { desde: 0, ate: 30 }, faixaNos: { desde: 600, ate: 960 } },
    terminadaEm: "2026-12-22T11:30:00Z",
  }, []);
  // os três quadros da amostra: o seu 1, o nosso 3, o medido em tempo (90 min = 1 h 30 min)
  await expect(quadros(page).locator("strong")).toHaveText(["1", "3", "1 h 30 min"]);
  await expect(quadros(page).locator("small")).toHaveText(["estimado antes", "estimado antes", "tempo da tarefa"]);
  await expect(painel(page).locator(".carta")).toHaveCount(0); // com o seu valor dado, as cartas saem (muda-se pelo campo)
  await expect(painel(page).getByText("Você subestimou")).toBeVisible();
  await expect(painel(page).getByText("Nós superestimamos")).toBeVisible();
});

test("AE-3 (A-6, R-6): seu 8 na escala atual pede épico: a tela avisa que a história é maior que 5", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, {
    coluna: "andamento",
    pontos: { valor: 8, escala: "fib", mudado: { em: AGORA_ISO, factory: 3 }, primeiro: null },
    medidoMin: null,
    comparacao: null,
    terminadaEm: null,
  }, []);
  await expect(page.getByText("Esta história é maior que 5: vire um épico com histórias próprias.")).toBeVisible();
});

/** O painel de Pontos (o desenho da amostra F4), na coluna da conversa, e os seus três quadros. */
const painel = (page: Page) => page.locator(".conversa-coluna .painel-pontos");
const quadros = (page: Page) => painel(page).locator(".duelo .lado");
const semDono: Tarefa77 = { coluna: "andamento", pontos: null, medidoMin: null, comparacao: null, terminadaEm: null };
const estilo = (page: Page, seletor: string, props: string[]) =>
  painel(page).locator(seletor).first().evaluate((el, ps) => ps.map((p) => getComputedStyle(el).getPropertyValue(p)), props);

test("DS-1 (R-9, F4): sem o seu valor, o painel tem a pergunta, sete cartas, o botão 'Escolha uma carta' e os quadros Você, Nós (cadeado) e Medido", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, semDono, []);
  await expect(painel(page).getByRole("heading", { name: "Pontos" })).toBeVisible();
  await expect(painel(page).getByRole("button", { name: "Escala: 1 2 3 5 8 13 21" })).toBeVisible();
  await expect(painel(page).getByText("Quanto você acha que esta tarefa vale?")).toBeVisible();
  await expect(painel(page).locator(".cartas .carta")).toHaveText(["1", "2", "3", "5", "8", "13", "21"]);
  await expect(painel(page).getByRole("button", { name: "Escolha uma carta" })).toBeDisabled();
  await expect(painel(page).getByText("Os nossos aparecem depois dos seus, para um não puxar o outro.")).toBeVisible();
  await expect(quadros(page).locator("span")).toHaveText(["Você", "Nós", "Medido"]);
  await expect(quadros(page).locator("small")).toHaveText(["ainda não", "escondido", "quando ficar pronta"]);
  await expect(quadros(page).nth(0).locator("strong")).toHaveText("–");
  await expect(quadros(page).nth(1).getByRole("img", { name: "escondido" })).toBeVisible();
  await expect(quadros(page).nth(2).locator("strong")).toHaveText("–");
  // desenho da amostra: carta de pelo menos 46 x 60 com canto de 10 px; quadro vazio tracejado, número de 30 px; os três lado a lado
  const carta = (await painel(page).locator(".carta").first().boundingBox())!;
  expect(carta.width).toBeGreaterThanOrEqual(46);
  expect(carta.height).toBeGreaterThanOrEqual(60);
  expect(await estilo(page, ".carta", ["border-top-width", "border-top-left-radius", "font-size"])).toEqual(["1px", "10px", "20px"]);
  expect(await estilo(page, ".lado", ["border-top-style", "border-top-left-radius", "text-align"])).toEqual(["dashed", "12px", "center"]);
  expect(await estilo(page, ".lado strong", ["font-size"])).toEqual(["30px"]);
  // nota do Designer: textos dos quadros com 12 px, cadeado grande, a linha do meio com a mesma altura nos três
  for (const i of [0, 1, 2]) expect(await quadros(page).nth(i).locator("small").evaluate((el) => getComputedStyle(el).fontSize)).toBe("12px");
  expect((await quadros(page).getByRole("img", { name: "escondido" }).boundingBox())!.height).toBeGreaterThanOrEqual(30);
  for (const alvo of ["span", "strong", "small"]) {
    const ys = await Promise.all([0, 1, 2].map(async (i) => Math.round((await quadros(page).nth(i).locator(alvo).boundingBox())!.y)));
    expect(ys, alvo).toEqual([ys[0], ys[0], ys[0]]);
  }
  // o botão desativado é preenchido e sem contorno
  const dar = await painel(page).getByRole("button", { name: "Escolha uma carta" }).evaluate((el) => [getComputedStyle(el).borderTopColor, getComputedStyle(el).backgroundColor]);
  expect(dar[0]).toBe("rgba(0, 0, 0, 0)");
  expect(dar[1]).not.toBe("rgba(0, 0, 0, 0)");
  const caixas = await Promise.all([0, 1, 2].map(async (i) => (await quadros(page).nth(i).boundingBox())!));
  expect(caixas.map((c) => Math.round(c.y))).toEqual([Math.round(caixas[0]!.y), Math.round(caixas[0]!.y), Math.round(caixas[0]!.y)]);
  // o painel vem antes da conversa
  const conversa = (await page.locator(".conversa-cartao").boundingBox())!;
  expect((await painel(page).boundingBox())!.y).toBeLessThan(conversa.y);
});

test("DS-2 (R-9, R-4): escolher a carta 5 e 'Dar meus 5' grava na escala atual; as cartas saem e aparecem o seu 5 e o nosso 3", async ({ page, start }) => {
  const app = await start();
  const gravacoes: unknown[] = [];
  await abre(page, app, semDono, gravacoes);
  const cinco = painel(page).locator(".carta", { hasText: /^5$/ });
  await cinco.click();
  await expect(cinco).toHaveAttribute("aria-pressed", "true");
  expect(gravacoes).toHaveLength(0); // escolher a carta ainda não grava
  await painel(page).getByRole("button", { name: "Dar meus 5" }).click();
  await expect(painel(page).locator(".carta")).toHaveCount(0);
  expect(gravacoes).toEqual([{ pontos: 5, escala: "fib", antes: null, depois: 5 }]);
  await expect(quadros(page).locator("strong")).toHaveText(["5", "3", "–"]);
});

test("DS-3 (R-2, R-3): a escala do painel troca para 1 a 5: cinco cartas, cada uma com o seu tempo", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, semDono, []);
  await painel(page).getByRole("button", { name: /^Escala:/ }).click();
  await painel(page).getByRole("button", { name: "1 a 5", exact: true }).click();
  await expect(painel(page).getByRole("button", { name: "Escala: 1 2 3 4 5" })).toBeVisible();
  await expect(painel(page).locator(".carta")).toHaveCount(5);
  for (const [i, prazo] of ["até 30 min", "até 4 h", "até 2 dias úteis", "até 1 semana", "a sprint inteira"].entries())
    await expect(painel(page).locator(".carta").nth(i)).toContainText(prazo);
});

test("DS-4 (R-8): a 390 px as cartas quebram a linha e os três quadros cabem, sem rolar para o lado", async ({ page, start }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const app = await start();
  await abre(page, app, semDono, []);
  await expect(quadros(page)).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  for (let i = 0; i < 3; i++) {
    const c = (await quadros(page).nth(i).boundingBox())!;
    expect(c.x + c.width).toBeLessThanOrEqual(390);
  }
  // no celular, Pontos vem antes dos Detalhes e aparece na primeira tela
  const p = (await painel(page).boundingBox())!;
  expect(p.y).toBeLessThan((await page.locator(".conversa-detalhes").boundingBox())!.y);
  expect(p.y).toBeLessThan(844);
});

/** Contraste entre a borda da primeira carta e o fundo do painel (fórmula do WCAG). */
const contrasteDaCarta = (page: Page) =>
  painel(page).evaluate((el) => {
    const lum = (cor: string) => {
      const [r, g, b] = cor.match(/[\d.]+/g)!.slice(0, 3).map((v) => {
        const c = Number(v) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const [a, b] = [lum(getComputedStyle(el.querySelector(".carta")!).borderTopColor), lum(getComputedStyle(el).backgroundColor)];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });

for (const tema of ["dark", "light"] as const)
  test(`DS-5 (Designer): a borda da carta tem contraste de pelo menos 3:1 no tema ${tema}`, async ({ page, start }) => {
    await page.emulateMedia({ colorScheme: tema });
    const app = await start();
    await abre(page, app, semDono, []);
    await expect(painel(page).locator(".carta")).toHaveCount(7);
    expect(await contrasteDaCarta(page)).toBeGreaterThanOrEqual(3);
  });

test("DS-6 (Designer): concluída sem o seu palpite não pede carta: diz que ficou sem palpite e mostra o medido", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, { coluna: "concluida", pontos: null, medidoMin: 90, comparacao: null, terminadaEm: "2026-12-22T11:30:00Z" }, []);
  await expect(painel(page).getByText("Ficou sem palpite seu.")).toBeVisible();
  await expect(painel(page).locator(".carta")).toHaveCount(0);
  await expect(painel(page).getByText("Quanto você acha que esta tarefa vale?")).toHaveCount(0);
  await expect(painel(page).getByRole("button", { name: "Escolha uma carta" })).toHaveCount(0);
  await expect(quadros(page).nth(2).locator("strong")).toHaveText("1 h 30 min");
});
