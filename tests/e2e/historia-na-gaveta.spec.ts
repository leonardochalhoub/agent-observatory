// Folha historia-na-gaveta (contrato T-20261222-historia-na-gaveta): o clique numa história abre a gaveta à direita, nas cinco visões da aba Agile.
// Tudo inventado (Padaria, "Avisar quando a fornada sair"). O teste serve as rotas que usa: /api/agile, /api/agile/historias/<n>,
// /api/agile/trabalho e /api/agile/sprints. Cada número do teste tem a conta ao lado.
import type { Locator, Page } from "@playwright/test";
import { type App, expect, test } from "./app";
import { type Agile, resposta } from "./agile-epicos-cena";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

/** Agora da cena (agile-epicos-cena.ts): 2026-12-24 12:00 em São Paulo. */
const AGORA = new Date("2026-12-24T12:00:00-03:00");
/** A tela do dono. As outras duas da folha são 984 e 390. */
const TELA = { width: 1272, height: 649 };
/** Largura da gaveta: min(640px, 100vw). A 1272 e a 984 dá 640 (984 > 640). */
const LARGURA_GAVETA = 640;
/** A 390 a gaveta deixa 24 px de fundo à esquerda (OQ-1 do contrato): 390 − 24 = 366. */
const FAIXA_FORA = 24;

/** A árvore da cena, com `ordem` (o campo de pontos lê `ordem.versao`) e a PAD-12 com os pontos de `pontos12`. */
function arvore(pontos12: number): Agile & { ordem: { versao: number; lista: number[] } } {
  const base = resposta();
  // o Backlog espera até que toda história tenha `lugar` (null fora da Planejada): sem isto a lista não aparece
  const planejadas = base.historias.filter((h) => h.coluna === "planejada").map((h) => h.numero);
  return {
    ...base,
    historias: base.historias.map((h) => ({
      ...h,
      lugar: planejadas.includes(h.numero) ? planejadas.indexOf(h.numero) + 1 : null,
      ...(h.numero === 12 ? { pontos: { valor: pontos12, origem: "medido" as const, porque: "trabalho medido", etapas: null } } : {}),
    })),
    ordem: { versao: 1, lista: [] },
  };
}

/** `GET /api/agile/historias/<n>`: a forma de conversa-na-tarefa.spec.ts (tipos em src/server/agile/conversas.ts), inventada. */
function detalhe(n: number) {
  return {
    numero: n,
    titulo: "Avisar quando a fornada sair",
    descricao: "Um aviso no painel quando a fornada sai do forno.",
    prontoQuando: "O aviso aparece na hora.\nO teste confere a mensagem.",
    estado: "in_progress",
    bot: "Mestre Padeiro",
    criadaEm: "2026-12-23T12:00:00Z",
    comecouEm: "2026-12-23T12:05:00Z",
    atualizadaEm: "2026-12-24T14:22:00Z",
    terminadaEm: null,
    notaFinal: null,
    pergunta: null,
    espera: null,
    prs: [],
    conversa: {
      completa: true,
      comentarios: 1,
      doDono: 1,
      acontecimentos: [
        { id: "k1", em: "2026-12-23T12:00:00Z", autor: { tipo: "dono", nome: null }, tipo: "criada", estado: "planned" },
        { id: "k2", em: "2026-12-23T12:10:00Z", autor: { tipo: "dono", nome: null }, tipo: "comentario", texto: "Pode avisar pelo painel.", perguntas: [], responde: null, imagens: 0 },
      ],
    },
  };
}

/** Serve as rotas da aba. `mundo.pontos12` é o que a árvore mostra da PAD-12; um POST de pontos troca esse valor. Devolve o mundo. */
async function monta(page: Page, pontos12 = 8) {
  const mundo = { pontos12 };
  await page.clock.setFixedTime(AGORA);
  await page.route(/\/api\/agile(\?.*)?$/, (r) => r.fulfill({ json: arvore(mundo.pontos12) }));
  await page.route(/\/api\/agile\/historias\/\d+(\?.*)?$/, (r) => {
    const n = Number(new URL(r.request().url()).pathname.split("/").pop());
    if (r.request().method() === "POST") {
      const corpo = r.request().postDataJSON() as { pontos: number | null };
      if (n === 12 && corpo.pontos !== null) mundo.pontos12 = corpo.pontos;
      return r.fulfill({ json: { versao: 2 } });
    }
    return r.fulfill({ json: detalhe(n) });
  });
  // passagens (Relatórios: idade de cada aberta) = a entrada é o `mexidaEm` da história: a SEM-70 (01/12) é a mais antiga, como em RL-6
  const passagens = Object.fromEntries(
    resposta()
      .historias.filter((h) => h.coluna !== null && h.mexidaEm !== null)
      .map((h) => [String(h.numero), [[Date.parse(h.mexidaEm!), null, h.coluna]]]),
  );
  // custo só da PAD-12 (em nano dólar, 1 000 000 = US$ 0,001); a OFI-32 não tem execução, então não tem custo
  await page.route(/\/api\/agile\/trabalho(\?.*)?$/, (r) => r.fulfill({ json: { passagens, custos: { "12": 1_000_000 }, epicos: {} } }));
  // sprint 26 aberta com as histórias 12 e 14: o Quadro mostra só elas (R-9), com ou sem a folha quadro-com-cartoes
  await page.route(/\/api\/agile\/sprints(\?.*)?$/, (r) =>
    r.fulfill({
      json: {
        factory: "padaria",
        aberta: { ano: 2026, numero: 26, iniciouEm: "2026-12-22T18:00:00.000Z" },
        proxima: null,
        revisoes: [],
        membros: [
          { numero: 12, depois: false },
          { numero: 14, depois: false },
        ],
      },
    }),
  );
  return mundo;
}

async function abre(page: Page, app: App, caminho: string, largura = TELA.width, altura = TELA.height) {
  await page.setViewportSize({ width: largura, height: altura });
  await page.goto(app.url(caminho));
}

const gaveta = (page: Page) => page.locator("dialog.gaveta");
/** Esc fecha e o Voltar do histórico termina antes de seguir: o endereço perde o `ver`. Sem essa espera, o próximo `goto` corta a volta. */
async function fechaComEsc(page: Page) {
  await page.keyboard.press("Escape");
  await expect(gaveta(page)).toBeHidden();
  await expect(page).not.toHaveURL(/ver=/);
}
/** A gaveta entra deslizando em 0,22 s (`translateX(48px)` → 0): medir antes disso dá x a mais. Espera a animação acabar. */
async function assentou(g: Locator) {
  await expect.poll(() => g.evaluate((el) => el.getAnimations().length)).toBe(0);
}
const historia = (page: Page, chave: string) => page.locator(".agile-historia").filter({ has: page.locator(`.agile-chave:text-is("${chave}")`) });
/** Abre a Padaria e o EP-1 ("Pão quente na hora certa") na visão de Épicos. */
async function abreEpicoPadaria(page: Page) {
  await page.locator(".agile-factory-cab").filter({ has: page.locator('b:text-is("Padaria")') }).click();
  await page.locator(".agile-epico-linha").filter({ hasText: "Pão quente na hora certa" }).click();
}

// B-1, A-1, R-1: o clique simples abre a gaveta nas cinco visões, e a visão continua atrás.
test("HG-1 (B-1, A-1, R-1): um clique simples numa história abre a gaveta nas cinco visões, e a visão fica atrás", async ({ page, start }) => {
  const app = await start();
  await monta(page);
  await abre(page, app, "/agile");
  await abreEpicoPadaria(page);
  await historia(page, "PAD-12").locator("a.agile-titulo").click();
  await expect(gaveta(page)).toHaveAttribute("aria-label", /^PAD-12: /);
  await expect(page.locator("section.agile-resumo")).toBeVisible();
  await fechaComEsc(page);

  await abre(page, app, "/agile?visao=quadro");
  await page.locator('[data-testid="quadro-cartao"][data-numero="12"]').click();
  await expect(gaveta(page)).toHaveAttribute("aria-label", /^PAD-12: /);
  await expect(page.locator('[data-testid="quadro-cartao"][data-numero="12"]')).toBeVisible();
  await fechaComEsc(page);

  // OFI-32 é planejada e fora da sprint 26 (a sprint tem 12 e 14), então está no Backlog
  await abre(page, app, "/agile?visao=backlog");
  await page.locator('a.bl-linha[href="/tarefas/32"]').click();
  await expect(gaveta(page)).toHaveAttribute("aria-label", /^OFI-32: /);
  await fechaComEsc(page);

  // SEM-70 é a mais antiga (idade de 23 d 3 h, a conta de RL-6): está entre as cinco de Relatórios
  await abre(page, app, "/agile?visao=relatorios");
  await page.locator(".rel-velhas a[href='/tarefas/70']").click();
  await expect(gaveta(page)).toHaveAttribute("aria-label", /^SEM-70: /);
  await fechaComEsc(page);

  // Linha do tempo: as linhas de cada épico nascem fechadas (LinhaDoTempo.tsx: `abertos` começa vazio). Abre o EP-1 pelo botão
  // de expandir (o aria-label é "<nome do épico>: N histórias"); só então a linha da PAD-12 aparece, com o link `.lt-nome a`.
  await abre(page, app, "/agile?visao=tempo");
  await page.locator('button.agile-abre[aria-label^="Pão quente na hora certa:"]').click();
  await page.locator('.lt-nome a[href="/tarefas/12"]').click();
  await expect(gaveta(page)).toHaveAttribute("aria-label", /^PAD-12: /);
});

// B-2, A-2, R-2: cada campo com o valor da resposta; o que não existe aparece como falta, nunca como zero.
test("HG-2 (B-2, A-2, R-2): a gaveta mostra cada campo com o valor da resposta, e a falta aparece como falta", async ({ page, start }) => {
  const app = await start();
  await monta(page);
  await abre(page, app, "/agile");
  await abreEpicoPadaria(page);
  await historia(page, "PAD-12").locator("a.agile-titulo").click();
  const g = gaveta(page);
  await expect(g.getByRole("heading", { level: 2 })).toHaveText("Avisar quando a fornada sair");
  await expect(g.getByText("Em andamento", { exact: true }).first()).toBeVisible();
  await expect(g.getByText("Pão quente na hora certa").first()).toBeVisible();
  await expect(g.getByText("Mestre Padeiro").first()).toBeVisible();
  await expect(g.getByText("Quem pediu", { exact: true })).toBeVisible();
  await expect(g.getByText("Aberta há", { exact: true })).toBeVisible();
  await expect(g.getByText("Descrição", { exact: true })).toBeVisible();
  await expect(g.getByText("Um aviso no painel quando a fornada sai do forno.")).toBeVisible();
  await expect(g.getByText("Critério de aceite", { exact: true })).toBeVisible();
  await expect(g.getByText("O aviso aparece na hora.")).toBeVisible();
  await expect(g.getByText("Pode avisar pelo painel.")).toBeVisible();
  // a PAD-12 tem custo: 1 000 000 nano dólar (US$ 0,001), então não aparece "sem execução"
  await expect(g.getByText("Custo", { exact: true })).toBeVisible();
  await expect(g.getByText("sem execução")).toHaveCount(0);

  // a OFI-32 não tem execução: o custo dela é "sem execução", e não zero
  await abre(page, app, "/agile?visao=backlog");
  await page.locator('a.bl-linha[href="/tarefas/32"]').click();
  await expect(gaveta(page).getByText("sem execução")).toBeVisible();
});

// B-3, A-2, R-3: pontos mudam na gaveta (a mesma escolha da página da tarefa) e a linha de trás mostra o valor novo.
test("HG-3 (B-3, A-2, R-3): pontos mudam na gaveta e a linha de trás mostra o valor novo sem recarregar", async ({ page, start }) => {
  const app = await start();
  await monta(page, 8);
  await abre(page, app, "/agile");
  await abreEpicoPadaria(page);
  await historia(page, "PAD-12").locator("a.agile-titulo").click();
  await gaveta(page).locator(".conversa-detalhes button.campo").filter({ has: page.locator(".agile-pontos") }).click();
  await page.locator('.agile-lista[aria-label="Pontos"]').locator("button", { has: page.locator('.agile-pontos:text-is("5")') }).click();
  // a linha de trás (a árvore) pede de novo depois da gravação: o selo da PAD-12 passa a "5 pontos, medido até agora"
  await expect(historia(page, "PAD-12").locator(".agile-pontos")).toHaveText(/^5 pontos/);
});

// B-4, B-10, A-3, R-4: o link leva à página, o Ctrl+clique abre a página sem a gaveta, e não há botão Comentar.
test("HG-4 (B-4, B-10, A-3, R-4): o link leva à página da tarefa, Ctrl+clique abre a página em outra aba, e Copiar link põe o endereço na área de transferência", async ({ page, start, context }) => {
  const app = await start();
  await monta(page);
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: app.url("/") });
  await abre(page, app, "/agile");
  await abreEpicoPadaria(page);
  const link = historia(page, "PAD-12").locator("a.agile-titulo");
  const [pagina] = await Promise.all([context.waitForEvent("page"), link.click({ modifiers: ["Control"] })]);
  await expect(pagina).toHaveURL(/\/tarefas\/12$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await link.click();
  const g = gaveta(page);
  await expect(g.getByRole("link", { name: "Abrir em página", exact: true })).toHaveAttribute("href", "/tarefas/12");
  await expect(g.getByRole("button", { name: /comentar/i })).toHaveCount(0);
  await g.getByRole("button", { name: "Copiar link", exact: true }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("ver=12");
});

// B-5, A-3, R-5: o endereço guarda a história; Esc, o X e o Voltar fecham, e o foco volta ao link.
test("HG-5 (B-5, A-3, R-5): o endereço guarda a história; Esc, o X e o Voltar fecham, e o foco volta à história", async ({ page, start }) => {
  const app = await start();
  await monta(page);
  await abre(page, app, "/agile");
  await abreEpicoPadaria(page);
  const link = historia(page, "PAD-12").locator("a.agile-titulo");
  await link.click();
  await expect(page).toHaveURL(/ver=12/);
  await page.keyboard.press("Escape");
  await expect(gaveta(page)).toBeHidden();
  await expect(page).not.toHaveURL(/ver=12/);
  await expect(link).toBeFocused();

  await link.click();
  await gaveta(page).getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(gaveta(page)).toBeHidden();
  await expect(link).toBeFocused();

  await link.click();
  await expect(gaveta(page)).toBeVisible();
  await page.goBack();
  await expect(gaveta(page)).toBeHidden();
  await expect(link).toBeFocused();

  // endereço direto: a história abre sem clique, e Esc fecha sem voltar do histórico (o endereço só perde o `ver`)
  await page.goto(app.url("/agile?visao=quadro&ver=12"));
  await expect(gaveta(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(gaveta(page)).toBeHidden();
  await expect(page).not.toHaveURL(/ver=12/);
});

// B-6, A-4, R-6: abrir e fechar não mexe na rolagem, na busca nem nos épicos; arrastar um cartão não abre a gaveta.
test("HG-6 (B-6, A-4, R-6): abrir e fechar não muda rolagem, busca nem épicos; arrastar um cartão não abre a gaveta", async ({ page, start }) => {
  const app = await start();
  await monta(page);
  // 1272 × 400: com todos os épicos abertos a página deve passar de 400 px (não medido; a asserção de rolou > 0 confere)
  await abre(page, app, "/agile", TELA.width, 400);
  await page.getByRole("button", { name: "Abrir todos", exact: true }).click();
  await page.evaluate(() => window.scrollTo(0, 300));
  const rolou = await page.evaluate(() => window.scrollY);
  expect(rolou).toBeGreaterThan(0);
  // o clique é de JavaScript: não rola a página até o link, então a posição não muda antes de abrir
  await page.evaluate(() => (document.querySelector('.agile-historia a[href="/tarefas/12"]') as HTMLElement).click());
  await expect(gaveta(page)).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(rolou);
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => window.scrollY)).toBe(rolou);
  await expect(page.locator(".agile-epico:has(.agile-chave:text-is('EP-1')) .agile-abre").first()).toHaveAttribute("aria-expanded", "true");

  // busca escrita: a gaveta abre e fecha sem apagar o que está no campo
  await page.getByRole("searchbox", { name: "Buscar épico ou história" }).fill("Pão");
  await page.evaluate(() => (document.querySelector('.agile-historia a[href="/tarefas/12"]') as HTMLElement).click());
  await expect(gaveta(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("searchbox", { name: "Buscar épico ou história" })).toHaveValue("Pão");

  // arrastar o cartão 14 no Quadro 60 px para baixo e soltar: nada abre e o endereço não muda
  await abre(page, app, "/agile?visao=quadro");
  const cartao = page.locator('[data-testid="quadro-cartao"][data-numero="14"]');
  const caixa = (await cartao.boundingBox())!;
  await page.mouse.move(caixa.x + 20, caixa.y + 10);
  await page.mouse.down();
  await page.mouse.move(caixa.x + 20, caixa.y + 70, { steps: 10 });
  await page.mouse.up();
  await expect(gaveta(page)).toBeHidden();
  await expect(page).not.toHaveURL(/ver=/);
});

// B-7, A-4, R-7: tocar fora fecha, e o toque não aciona o link que está embaixo (1272 e 390).
test("HG-7 (B-7, A-4, R-7): tocar fora fecha a gaveta e não aciona o link de baixo, nem a 390 px", async ({ page, start }) => {
  const app = await start();
  await monta(page);
  await abre(page, app, "/agile?visao=backlog&ver=12");
  const alvo = page.locator('a.bl-linha[href="/tarefas/32"]');
  const caixa = (await alvo.boundingBox())!;
  const x = caixa.x + caixa.width / 2;
  const y = caixa.y + caixa.height / 2;
  // 1272 − 640 = 632: o link de baixo fica à esquerda da gaveta, no fundo
  expect(x).toBeLessThan(TELA.width - LARGURA_GAVETA);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.up();
  await expect(gaveta(page)).toBeHidden();
  await expect(page).not.toHaveURL(/\/tarefas\/32/);
  await expect(page).toHaveURL(/visao=backlog/);

  // 390: a gaveta tem 390 − 24 = 366 px, e os 24 px da esquerda são o fundo que fecha
  await abre(page, app, "/agile?visao=backlog&ver=12", 390, TELA.height);
  const g = gaveta(page);
  await expect(g).toBeVisible();
  await assentou(g);
  // 390 − 24 = 366 (toBeCloseTo: boundingBox devolve float)
  expect((await g.boundingBox())!.width).toBeCloseTo(390 - FAIXA_FORA, 0);
  await page.mouse.click(FAIXA_FORA / 2, 300);
  await expect(g).toBeHidden();
  await expect(page).not.toHaveURL(/\/tarefas\//);
});

// B-8, A-3, R-12: o teclado abre, prende o Tab e fecha; em espanhol e em inglês a gaveta abre do mesmo jeito.
test("HG-8 (B-8, A-3, R-12): Enter abre pelo teclado, o Tab fica na gaveta, Esc fecha; em espanhol e inglês abre igual", async ({ page, start }) => {
  const app = await start();
  await monta(page);
  await abre(page, app, "/agile?visao=quadro");
  const cartao = page.locator('[data-testid="quadro-cartao"][data-numero="12"]');
  await cartao.focus();
  await page.keyboard.press("Enter");
  await expect(gaveta(page)).toBeVisible();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest("dialog.gaveta"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(gaveta(page)).toBeHidden();
  // o Esc volta no histórico (o endereço perde o `ver`): só então o próximo `goto` não corta essa volta
  await expect(page).not.toHaveURL(/ver=/);
  await expect(cartao).toBeFocused();

  for (const [idioma, fechar] of [
    ["es", "Cerrar"],
    ["en", "Close"],
  ] as const) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    await abre(page, app, "/agile?visao=quadro");
    await page.locator('[data-testid="quadro-cartao"][data-numero="12"]').click();
    await expect(gaveta(page)).toBeVisible();
    await expect(gaveta(page).getByRole("button", { name: fechar, exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(gaveta(page)).toBeHidden();
    await expect(page).not.toHaveURL(/ver=/);
  }
});

// B-9, A-7, R-12: a 1272 × 649 o título, a situação, os pontos e o épico cabem sem rolar; a 984 e a 390 não há rolagem de lado.
test("HG-9 (B-9, A-7, R-12): a 1272 × 649 o cabeçalho cabe sem rolar; a 984 e a 390 não há rolagem de lado; nos dois temas", async ({ page, start }) => {
  const app = await start();
  await monta(page);
  await abre(page, app, "/agile?visao=quadro&ver=12", TELA.width, TELA.height);
  const g = gaveta(page);
  await expect(g).toBeVisible();
  await assentou(g);
  const caixa = (await g.boundingBox())!;
  // 1272 − 640 = 632: a gaveta começa em x = 632 e tem 640 de largura (toBeCloseTo: meio pixel de folga no float)
  expect(caixa.x).toBeCloseTo(TELA.width - LARGURA_GAVETA, 0);
  expect(caixa.width).toBeCloseTo(LARGURA_GAVETA, 0);
  expect(await g.evaluate((el) => el.scrollTop)).toBe(0);
  for (const rotulo of [
    g.getByRole("heading", { level: 2 }),
    g.getByText("Em andamento", { exact: true }).first(),
    g.getByText("Pontos", { exact: true }).first(),
    g.getByText("Épico", { exact: true }).first(),
  ]) {
    // a base do elemento fica em no máximo 649 px: y + altura ≤ 649
    const b = (await rotulo.boundingBox())!;
    expect(b.y + b.height).toBeLessThanOrEqual(TELA.height);
  }

  const semRolagemLateral = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await page.setViewportSize({ width: 984, height: TELA.height });
  // min(640, 984) = 640
  expect((await g.boundingBox())!.width).toBeCloseTo(LARGURA_GAVETA, 0);
  expect(await semRolagemLateral()).toBe(true);

  await page.setViewportSize({ width: 390, height: TELA.height });
  // 390 − 24 = 366
  expect((await g.boundingBox())!.width).toBeCloseTo(390 - FAIXA_FORA, 0);
  expect(await semRolagemLateral()).toBe(true);

  for (const tema of ["light", "dark"] as const) {
    await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), tema);
    await expect(g.getByRole("heading", { level: 2 })).toBeVisible();
    expect(await g.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  }
});

// B-4, B-11: ao abrir, o foco vai para o próprio diálogo; o Tab segue preso; o Esc fecha. Nos três idiomas.
test("HG-10 (B-4, B-11, R-4): ao abrir, o foco é do próprio diálogo; o Tab segue preso e o Esc fecha, em pt, es e en", async ({ page, start }) => {
  const app = await start();
  await monta(page);
  for (const idioma of ["pt", "es", "en"] as const) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    await abre(page, app, "/agile?visao=quadro");
    await page.locator('[data-testid="quadro-cartao"][data-numero="12"]').click();
    await expect(gaveta(page)).toBeVisible();
    // o foco vai para o `<dialog>` (tabIndex -1, sem contorno), não para o link da chave
    await expect(gaveta(page)).toBeFocused();
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("dialog.gaveta")), idioma).toBe(true);
    await fechaComEsc(page);
  }
});

// B-5 a B-11, R-5 a R-12: o topo, os alvos, a rolagem, os detalhes, a chave do épico, nos três idiomas e dois temas.
test("HG-11 (B-5, B-6, B-7, B-8, B-9, B-10, B-11, R-5, R-6, R-7, R-8, R-9, R-10, R-11, R-12): topo, alvos de 44 px abaixo de 1200, rolagem contida, ordem dos detalhes e chave do épico, em pt, es e en e nos dois temas", async ({ page, start }) => {
  const app = await start();
  await monta(page);
  const exato = (texto: string) => new RegExp(`^${texto}$`);
  const estilo = (b: Locator) => b.evaluate((el) => ({ borda: getComputedStyle(el).borderTopWidth, deco: getComputedStyle(el).textDecorationLine }));
  const ordem = ["Pontos", "Épico", "Responsável", "Quem pediu", "Factory"];

  for (const [idioma, copiar, abrir, fechar] of [
    ["pt", "Copiar link", "Abrir em página", "Fechar"],
    ["es", "Copiar enlace", "Abrir en página", "Cerrar"],
    ["en", "Copy link", "Open page", "Close"],
  ] as const) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    await abre(page, app, "/agile?visao=quadro&ver=12", TELA.width, TELA.height);
    const g = gaveta(page);
    await expect(g).toBeVisible();
    await assentou(g);
    const botoes = [g.locator("a, button").filter({ hasText: exato(copiar) }), g.locator("a, button").filter({ hasText: exato(abrir) })];
    const fecha = g.getByRole("button", { name: fechar, exact: true });

    for (const tema of ["light", "dark"] as const) {
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), tema);
      // (a) os dois botões do topo têm o mesmo estilo: contorno de 1 px, sem sublinhado
      const a = await estilo(botoes[0]!);
      expect(await estilo(botoes[1]!), `${idioma} ${tema}`).toEqual(a);
      expect(a.borda, `${idioma} ${tema}`).toBe("1px");
      expect(a.deco, `${idioma} ${tema}`).toBe("none");
      // (e) a chave do épico (EP-1) fica no alto da gaveta, na mesma linha do nome do épico
      const chave = (await g.getByText("EP-1", { exact: true }).first().boundingBox())!;
      const linha = g.locator(".g-epico");
      await expect(linha, `${idioma} ${tema}`).toHaveText(/Pão quente na hora certa\s*EP-1/);
      const nome = (await linha.boundingBox())!;
      const topo = (await g.boundingBox())!;
      expect(chave.y, `${idioma} ${tema}: chave no alto`).toBeLessThan(topo.y + 120);
      expect(Math.abs(chave.y + chave.height / 2 - (nome.y + nome.height / 2)), `${idioma} ${tema}: mesma linha`).toBeLessThanOrEqual(12);
      // (B-10) título, situação, pontos e épico cabem sem rolar a 1272 × 649
      expect(await g.evaluate((el) => el.scrollTop), `${idioma} ${tema}`).toBe(0);
      for (const rotulo of [g.getByRole("heading", { level: 2 }), g.locator(".conversa-detalhes .agile-pontos").first()]) {
        const b = (await rotulo.boundingBox())!;
        expect(b.y + b.height).toBeLessThanOrEqual(TELA.height);
      }
    }

    // (c) a rolagem da gaveta não passa para a página de trás
    expect(await g.evaluate((el) => [getComputedStyle(el).overscrollBehaviorX, getComputedStyle(el).overscrollBehaviorY]), idioma).toEqual(["contain", "contain"]);

    // (b) abaixo de 1200 px, os dois botões e o ✕ têm alvo de 44 px de altura; o ✕ também de largura
    await page.setViewportSize({ width: 1100, height: TELA.height });
    await assentou(g);
    for (const b of [botoes[0]!, botoes[1]!]) expect((await b.boundingBox())!.height, `${idioma}: alvo`).toBeGreaterThanOrEqual(44);
    const xis = (await fecha.boundingBox())!;
    expect(xis.height, `${idioma}: ✕ altura`).toBeGreaterThanOrEqual(44);
    expect(xis.width, `${idioma}: ✕ largura`).toBeGreaterThanOrEqual(44);
    await page.setViewportSize({ width: TELA.width, height: TELA.height });
    await assentou(g);

    // (d) os detalhes na ordem Pontos, Épico, Responsável, Quem pediu, Factory; a conferência é em português
    if (idioma === "pt") {
      const rotulos = (await g.locator(".conversa-detalhes dt").allTextContents()).filter((r) => ordem.includes(r));
      expect(rotulos).toEqual(ordem);
    }
    await fechaComEsc(page);
  }
});

// B-1: a descrição sai formatada, como na conversa da página da tarefa; a marcação não aparece.
test("HG-12 (B-1): a descrição da gaveta sai formatada, sem a marcação crua", async ({ page, start }) => {
  const app = await start();
  await monta(page);
  await page.route(/\/api\/agile\/historias\/12(\?.*)?$/, (r) => r.fulfill({ json: { ...detalhe(12), descricao: "**Prazo:** hoje.\n\n- avisar no painel\n- conferir a mensagem" } }));
  await abre(page, app, "/agile?visao=quadro&ver=12");
  const caixa = gaveta(page).locator(".sec .texto-item");
  await expect(caixa.locator("strong")).toHaveText("Prazo:");
  await expect(caixa.locator("ul > li")).toHaveText(["avisar no painel", "conferir a mensagem"]);
  await expect(caixa).not.toContainText("**");
  await expect(caixa).not.toContainText("- avisar");
});
