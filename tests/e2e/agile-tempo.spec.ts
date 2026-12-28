// F86 parte 3 (agile-tempo): a linha do tempo e a escolha das visões, com a cena inventada de agile-epicos-cena.ts mais cena.json.
// LT-1 a LT-7 do spec F86 (A-7 a A-15). Relógio: 24/12/2026 12:00 de Brasília (cena.json, agora = 1798124400000 = 15:00Z).
// Nenhum teste espera tempo real: só LT-7 anda o relógio, com page.clock.runFor. Dados inventados.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { type Agile, type Epico, EPICOS, FACTORIES, type Historia, HISTORIAS, resposta } from "./agile-epicos-cena";
import { expect, REPO, test } from "./app";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

/** Passagens de uma tarefa: [de, até (nulo: ainda está nela), situação], em ms. */
type Passagem = [number, number | null, string];
type Trabalho = { passagens: Record<string, Passagem[]>; custos: Record<string, number>; epicos: Record<string, unknown> };
type Linha = { epico: string | null; historias: number[]; trechos: [number, number, string][]; acabou: number | null };

const LEIA = (caminho: string) => JSON.parse(readFileSync(join(REPO, caminho), "utf8"));
/** cena.json: o relógio, os épicos e histórias extras (EP-8, PAD-81 a PAD-86, ATE-62) e a resposta de /api/agile/trabalho. */
const CENA = LEIA("tests/fixtures/agile-epico/cena.json") as { agora: number; extra: { epicos: Epico[]; historias: Historia[] }; trabalho: Trabalho };
/** esperado.json: a conta de contas.mjs, linha por linha (`tudo`). */
const ESPERADO = LEIA("tests/fixtures/agile-epico/esperado.json") as { tudo: { factory: string; linhas: Linha[] }[] };
const TODAS = ESPERADO.tudo.flatMap((f) => f.linhas);
/** tarefa 333: o nome da linha começa pela sigla do épico ou da história. */
const CHAVE_DO_NOME = new Map([...EPICOS, ...CENA.extra.epicos].map((e) => [e.nome, e.chave] as const).concat([...HISTORIAS, ...CENA.extra.historias].map((h) => [h.titulo, h.chave] as const)));
const comSigla = (nomes: string[]) => nomes.map((n) => new RegExp(`^\\s*${CHAVE_DO_NOME.has(n) ? `${CHAVE_DO_NOME.get(n)}\\s*` : ""}${n}\\s*$`));
const porEpico = (chave: string) => TODAS.find((l) => l.epico === chave)!;

/** Agora: 1798124400000 = 24/12/2026 12:00 de Brasília. */
const AGORA = new Date(CENA.agora);
/** Tudo: de 01/12 00:00 a 25/12 00:00 de Brasília. 1796094000000 = 01/12 00:00 (03:00Z); 1798167600000 = 25/12 00:00; a diferença, 2073600000 ms, são 24 dias de 864e5. */
const TUDO = { ini: Date.parse("2026-12-01T00:00:00-03:00"), fim: Date.parse("2026-12-25T00:00:00-03:00") };
/** 7 dias: de 18/12 00:00 a 25/12 00:00, 1798167600000 − 7 × 864e5 (604800000 ms) = 1797562800000 = 18/12 00:00 de Brasília. */
const SETE = { ini: Date.parse("2026-12-18T00:00:00-03:00"), fim: TUDO.fim };
/** Posição em % na janela, como o desenho: (ms − início) ÷ (fim − início) × 100. */
const pos = (ms: number, j: { ini: number; fim: number }) => ((ms - j.ini) / (j.fim - j.ini)) * 100;

/** Medida do desenho: 1272 × 649 (como agile-epicos). */
const ALTURA = 649;
/** Ordem da R-15 (pt). Só aparece a que já existe; a ordem é a mesma. */
const ORDEM = ["Épicos", "Quadro", "Backlog", "Linha do tempo", "Relatórios", "Como trabalhamos", "Agenda", "Pessoas"];
/** Linhas de cada épico em `tudo`, na ordem de esperado.json: 10 (Padaria 3, Horta 1, Oficina 1, Biblioteca 1, Correio 1, Ateliê 2, Sem factory 1). */
const NOMES_TUDO = [
  "Pão quente na hora certa", "Estoque sem pressa", "Ainda sem épico",
  "Rega por horário", "Ferramenta na mão", "Empréstimo com aviso", "Entrega sem susto",
  "Vitrine forrada", "Vitrine de outono", "Ainda sem épico",
];
/** As 9 histórias de EP-1 (12, 13, 14, 81 a 86), na ordem da primeira passagem de cada uma (o pedido): 81 a 85 em 13/12 a 15/12; 13 em 17/12; 86 em 18/12; 14 em 22/12 09:00; 12 em 22/12 10:00. */
const TITULOS_EP1 = [
  "Medir o sal", "Pesar o açúcar", "Trocar a pá do forno", "Receita do pão de azeite", "Forno com duas temperaturas",
  "Aquecer a forma na véspera", "Fila de fornadas do sábado", "Trocar a etiqueta do pão de centeio", "Avisar quando a fornada sair",
];

type Pedidos = { agile: number; trabalho: number };
const trabalhoDaCena = (): Trabalho => structuredClone(CENA.trabalho);
/** A cena de agile-epicos-cena.ts mais os épicos e histórias de cena.json. */
const CENA_TEMPO: Agile = resposta({
  epicos: [...EPICOS, ...CENA.extra.epicos],
  historias: [...HISTORIAS, ...CENA.extra.historias],
});

/** Serve `/api/agile` e `/api/agile/trabalho`. A rota nova tem o seu mock: o de `/api/agile` não a pega. Conta os pedidos de cada uma. */
async function serve(page: Page, trabalho: (n: number) => Trabalho, agile: Agile = CENA_TEMPO): Promise<Pedidos> {
  const pedidos: Pedidos = { agile: 0, trabalho: 0 };
  await page.route(/\/api\/agile(\?.*)?$/, (rota) => {
    pedidos.agile++;
    return rota.fulfill({ json: agile });
  });
  await page.route(/\/api\/agile\/trabalho(\?.*)?$/, (rota) => {
    pedidos.trabalho++;
    return rota.fulfill({ json: trabalho(pedidos.trabalho) });
  });
  return pedidos;
}

/** Abre a aba com o relógio fixo em AGORA. Uma vez aberta, a página espera o pedido seguinte. */
async function abre(
  page: Page,
  app: { url: (p: string) => string },
  caminho: string,
  opcoes: { largura?: number; altura?: number; trabalho?: (n: number) => Trabalho; agile?: Agile } = {},
): Promise<Pedidos> {
  await page.clock.setFixedTime(AGORA);
  const pedidos = await serve(page, opcoes.trabalho ?? trabalhoDaCena, opcoes.agile);
  await page.setViewportSize({ width: opcoes.largura ?? 1272, height: opcoes.altura ?? ALTURA });
  await page.goto(app.url(caminho));
  await expect(page.locator(".agile-cab h1")).toHaveText("Agile");
  await expect(page.locator(".lt-dias, .agile-vazio").first()).toBeAttached(); // factory sem história não tem dias
  return pedidos;
}

/** Linhas de épico na linha do tempo (as de história, abertas, ficam de fora). */
const linhas = (page: Page) => page.locator(".lt-linha:not([data-historia])");
const linha = (page: Page, nome: string) => linhas(page).filter({ has: page.locator(".lt-nome", { hasText: nome }) });
const barras = (lin: Locator) => lin.locator(".lt-pista .lt-b");
/** Lê cada faixa: situação, esquerda e largura em %, como estão no estilo inline. */
const lidas = (faixas: Locator) =>
  faixas.evaluateAll((els) => els.map((e) => ({ s: e.getAttribute("data-situacao"), l: parseFloat((e as HTMLElement).style.left), w: parseFloat((e as HTMLElement).style.width) })));
/** Quantas linhas do topo estão em uso num conjunto de elementos (1 = todos numa linha só). */
const linhasDeTexto = (loc: Locator) =>
  loc.evaluate((h) => {
    const r = document.createRange();
    r.selectNodeContents(h);
    return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size;
  });
/** A ordem da R-15: só nomes de ORDEM, e na mesma ordem. */
const naOrdem = (nomes: string[]) => {
  const i = nomes.map((n) => ORDEM.indexOf(n));
  return i.every((v) => v >= 0) && i.every((v, k) => k === 0 || i[k - 1] < v);
};
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("LT-1 (A-7, R-7, D4): cada épico tem uma linha, na ordem de esperado.json, com as faixas, as posições e o sinal de pronto", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile?visao=tempo");
  // D4: a legenda diz as quatro situações da faixa, e nenhuma outra
  await expect(page.locator(".lt-legenda li")).toHaveText(["Em andamento", "Esperando", "Planejada", "Sem trabalho aberto"]);
  // 10 linhas, na ordem de `tudo`: factory na ordem de /api/agile, épico pelo primeiro trecho, "Ainda sem épico" por último
  await expect(linhas(page).locator(".lt-nome")).toHaveText(comSigla(NOMES_TUDO));
  // cada faixa é um trecho de esperado.json: mesma situação, mesma ordem, e a posição (ms − 01/12 00:00) ÷ 24 dias × 100
  for (const [i, l] of TODAS.entries()) {
    const faixas = await lidas(barras(linhas(page).nth(i)));
    expect(faixas.map((b) => b.s), `linha ${i} ${l.epico}`).toEqual(l.trechos.map(([, , s]) => s));
    l.trechos.forEach(([a, b], k) => {
      expect(faixas[k].l, `linha ${i} faixa ${k}`).toBeCloseTo(pos(a, TUDO), 2);
      expect(faixas[k].w, `linha ${i} faixa ${k}`).toBeCloseTo(pos(b, TUDO) - pos(a, TUDO), 2);
    });
  }
  // EP-8 está pronto em 1797516000000 = 17/12 11:00 de Brasília (14:00Z): o sinal fica no fim do último trecho
  const ep8 = linha(page, "Vitrine forrada");
  await expect(ep8.locator(".lt-fim")).toHaveCount(1);
  await expect(ep8.locator(".lt-fim")).toHaveAttribute("title", /17\/12/);
  expect(parseFloat(await ep8.locator(".lt-fim").evaluate((e) => (e as HTMLElement).style.left))).toBeCloseTo(pos(porEpico("EP-8").acabou!, TUDO), 2);
  // EP-6 tem uma história reaberta: não está pronto, então não tem sinal (a faixa de 16/12 12:00 a 22/12 09:00 é "Sem trabalho aberto")
  await expect(linha(page, "Entrega sem susto").locator(".lt-fim")).toHaveCount(0);
});

test("LT-2 (A-8, R-8): abrir o épico mostra as histórias; a faixa abre as passagens só com o teclado; Esc devolve o foco à faixa", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile?visao=tempo");
  const pao = linha(page, "Pão quente na hora certa");
  // fechado por padrão: nenhuma história à vista
  await expect(page.locator(".lt-linha[data-historia]")).toHaveCount(0);
  // Enter no botão do épico: 9 histórias de EP-1 (12, 13, 14 e 81 a 86), uma por linha, na ordem do pedido
  await pao.locator("button.agile-abre").focus();
  await page.keyboard.press("Enter");
  await expect(pao.locator("button.agile-abre")).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".lt-linha[data-historia] .lt-nome")).toHaveText(comSigla(TITULOS_EP1));
  // a faixa de EP-2 (Estoque sem pressa), com o teclado: três passagens, a mais nova em cima
  const faixa = page.getByRole("button", { name: "Ver as passagens de Estoque sem pressa" });
  await faixa.focus();
  await page.keyboard.press("Enter");
  const passagens = page.locator(".lt-passagens");
  await expect(passagens).toBeVisible();
  const itens = passagens.locator("li");
  await expect(itens).toHaveCount(3);
  // conta de esperado.json (EP-2): esperando de 24/12 08:00 (1798110000000) a agora, 4 h; andamento de 21/12 14:00 a 24/12 08:00, 2 d 18 h;
  // planejada de 21/12 08:00 (1797850800000) a 21/12 14:00 (1797872400000), 6 h
  await expect(itens.nth(0).locator("b")).toHaveText("Esperando");
  await expect(itens.nth(0).locator("small")).toHaveText("24/12 08:00 → agora · 4 h");
  await expect(itens.nth(1).locator("b")).toHaveText("Em andamento");
  await expect(itens.nth(1).locator("small")).toHaveText("21/12 14:00 → 24/12 08:00 · 2 d 18 h");
  await expect(itens.nth(2).locator("b")).toHaveText("Planejada");
  await expect(itens.nth(2).locator("small")).toHaveText("21/12 08:00 → 21/12 14:00 · 6 h");
  // Esc fecha e o foco volta para a faixa
  await page.keyboard.press("Escape");
  await expect(passagens).toBeHidden();
  await expect(faixa).toBeFocused();
});

test("LT-3 (A-9, R-9, D5): Tudo tem 24 dias e 7 dias tem 7, sem EP-8; em 1272, 984, 390 e 360 px não rola para o lado", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile?visao=tempo");
  const dias = page.locator(".lt-dias > span");
  // Tudo, por padrão: 01/12 a 24/12 = 24 colunas (a primeira passagem é a de SEM-70, 01/12 09:00)
  await expect(dias).toHaveCount(24);
  await expect(dias.first().locator("b")).toHaveText("01/12");
  await expect(dias.last().locator("b")).toHaveText("24/12");
  await expect(page.getByRole("button", { name: "Tudo", exact: true })).toHaveAttribute("aria-pressed", "true");
  for (const largura of [1272, 984, 390, 360]) {
    await page.setViewportSize({ width: largura, height: ALTURA });
    expect(await semRolagem(page), `Tudo ${largura} px`).toBeLessThanOrEqual(0);
  }
  // 7 dias: 18/12 a 24/12 = 7 colunas; EP-8 termina em 17/12 11:00, antes da janela, e sai
  // (o laço acima deixou a tela em 360 px, onde os botões de período não ficam à vista: volta a 1272)
  await page.setViewportSize({ width: 1272, height: ALTURA });
  await page.getByRole("button", { name: "7 dias", exact: true }).click();
  await expect(page).toHaveURL(/visao=tempo/);
  await expect(page).toHaveURL(/dias=7/);
  await expect(dias).toHaveCount(7);
  await expect(dias.first().locator("b")).toHaveText("18/12");
  await expect(dias.last().locator("b")).toHaveText("24/12");
  await expect(page.getByRole("button", { name: "7 dias", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".lt .lt-nome", { hasText: "Vitrine forrada" })).toHaveCount(0);
  await expect(page.locator(".lt .lt-nome", { hasText: "Vitrine de outono" })).toHaveCount(1);
  for (const largura of [1272, 984, 390, 360]) {
    await page.setViewportSize({ width: largura, height: ALTURA });
    expect(await semRolagem(page), `7 dias ${largura} px`).toBeLessThanOrEqual(0);
  }
});

test("LT-3b (A-9): com mais de 90 dias de história, Tudo mostra os últimos 90", async ({ page, start }) => {
  const app = await start();
  // SEM-70 ganha uma passagem em 01/08/2026 09:00 de Brasília: a janela de Tudo vira 90 dias: 1798167600000 (25/12 00:00) menos 90 × 864e5 = 26/09 00:00 de Brasília
  const antiga = (): Trabalho => {
    const t = trabalhoDaCena();
    t.passagens["70"] = [[Date.parse("2026-08-01T09:00:00-03:00"), null, "planejada"]];
    return t;
  };
  await abre(page, app, "/agile?visao=tempo", { trabalho: antiga });
  const dias = page.locator(".lt-dias > span");
  // 26/09 a 24/12 inclusive: 90 colunas (26/09 + 90 dias = 25/12, que não entra)
  await expect(dias).toHaveCount(90);
  await expect(dias.first().locator("b")).toHaveText("26/09");
  await expect(dias.last().locator("b")).toHaveText("24/12");
});

test("LT-4 (A-11, R-11): com uma factory escolhida, a linha do tempo mostra só as suas linhas; factory sem história diz isso", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile?visao=tempo&factory=padaria");
  await expect(page.locator("h2.lt-factory")).toHaveText(["Padaria"]);
  // Padaria: EP-1, EP-2 e "Ainda sem épico", as três linhas dela
  await expect(linhas(page).locator(".lt-nome")).toHaveText(comSigla(["Pão quente na hora certa", "Estoque sem pressa", "Ainda sem épico"]));
  // uma factory a mais, sem nenhuma história: a página diz qual é
  const comVazia = resposta({ factories: [...FACTORIES, { id: "loja-vazia", nome: "Loja Vazia", sigla: "LOJ" }] });
  await abre(page, app, "/agile?visao=tempo&factory=loja-vazia", { agile: comVazia });
  await expect(page.getByText("Ainda não há histórias em Loja Vazia.")).toBeVisible();
  await expect(linhas(page)).toHaveCount(0);
});

test("LT-5 (A-10, R-10, D6): a 390 px a linha vira uma lista de dez cartões, sem os botões de período, com todos os épicos", async ({ page, start }) => {
  const app = await start();
  // Tudo, e depois com dias=7: a lista é a mesma (com todos os épicos)
  for (const caminho of ["/agile?visao=tempo", "/agile?visao=tempo&dias=7"]) {
    await abre(page, app, caminho, { largura: 390, altura: 844 });
    await expect(page.locator(".lt")).toBeHidden();
    await expect(page.locator(".lt-lista > a, .lt-lista > div")).toHaveCount(10); // 8 épicos e 2 "Ainda sem épico"
    await expect(page.locator(".lt-lista > a")).toHaveCount(8);
    await expect(page.getByRole("button", { name: "7 dias", exact: true })).toBeHidden();
    expect(await semRolagem(page), caminho).toBeLessThanOrEqual(0);
  }
  // o cartão de EP-1: link para a página do épico, "7 de 9 histórias prontas" (as 7 concluídas de 9), e de 13/12 a hoje
  // (a primeira história é PAD-81, comecou 13/12 09:10; EP-1 não está pronto)
  const pao = page.locator(".lt-lista > a", { hasText: "Pão quente na hora certa" });
  await expect(pao).toHaveAttribute("href", "/agile/epicos/EP-1");
  await expect(pao).toContainText("7 de 9 histórias prontas");
  await expect(pao).toContainText("13/12 → hoje");
});

test("LT-6 (A-15, R-15, E): as visões na ordem da R-15, em linha a 1272 px e em lista a 390 e 360 px; o título Agile inteiro nos três idiomas", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/agile?visao=tempo");
  // a 1272 px: botões numa linha só, na ordem (sem as que ainda não existem)
  const botoes = page.locator(".agile-visoes button");
  const nomes = await botoes.allTextContents();
  expect(naOrdem(nomes), nomes.join(" | ")).toBe(true);
  expect(nomes.at(-1)).toBe("Pessoas");
  expect(nomes).toContain("Linha do tempo");
  expect(await botoes.evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size)).toBe(1);
  await expect(page.getByRole("button", { name: "Linha do tempo", exact: true })).toHaveAttribute("aria-pressed", "true");
  // a 390 e a 360 px: a lista do próprio aparelho, com a mesma ordem e "Linha do tempo" escolhida
  for (const largura of [390, 360]) {
    await page.setViewportSize({ width: largura, height: 844 });
    await expect(page.locator("select.agile-visao")).toBeVisible();
    await expect(botoes.first()).toBeHidden();
    const opcoes = await page.locator("select.agile-visao option").allTextContents();
    expect(naOrdem(opcoes), opcoes.join(" | ")).toBe(true);
    await expect(page.locator("select.agile-visao option:checked")).toHaveText("Linha do tempo");
  }
  // o título "Agile" fica inteiro, numa linha, nos três idiomas e em 360 e 390 px
  for (const idioma of ["pt", "es", "en"] as const) {
    await page.context().clearCookies();
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    for (const largura of [360, 390]) {
      await abre(page, app, "/agile?visao=tempo", { largura, altura: 844 });
      expect(await linhasDeTexto(page.locator(".agile-cab h1")), `${idioma} ${largura}`).toBe(1);
    }
  }
});

test("LT-7 (A-12, R-12): a linha se atualiza sozinha em até 30 s, a pausa segura tudo, e o épico aberto continua aberto", async ({ page, start }) => {
  const app = await start();
  // o relógio anda com runFor: o pedido seguinte sai no tempo do relógio, sem esperar de verdade
  await page.clock.install({ time: AGORA });
  // antes: EP-3 com a tarefa 22 em andamento até agora (5 faixas). depois: 22 passa a esperar em 24/12 08:00 (1798110000000), e a espera é uma faixa a mais no fim (6 faixas)
  const antes = trabalhoDaCena;
  const depois = (): Trabalho => {
    const t = trabalhoDaCena();
    t.passagens["22"] = [
      [1797109200000, 1798041600000, "planejada"],
      [1798041600000, 1798110000000, "andamento"],
      [1798110000000, null, "esperando"],
    ];
    return t;
  };
  const pedidos = await serve(page, (n) => (n === 1 ? antes() : depois()));
  await page.setViewportSize({ width: 1272, height: ALTURA });
  await page.goto(app.url("/agile?visao=tempo"));
  await expect(page.locator(".agile-cab h1")).toHaveText("Agile");
  const rega = linha(page, "Rega por horário");
  await expect(barras(rega)).toHaveCount(5);
  // o épico Pão quente abre; a abertura não some com a atualização
  await linha(page, "Pão quente na hora certa").locator("button.agile-abre").click();
  await expect(page.locator(".lt-linha[data-historia]")).toHaveCount(9);
  // pausa: nenhum pedido em 61 s do relógio, e a faixa não muda
  await page.locator(".ao-vivo button").first().click();
  await page.getByRole("button", { name: "Pausar atualização" }).click();
  await expect(page.locator(".ao-pilula")).toHaveAttribute("data-estado", "pausado");
  const antesDaPausa = pedidos.trabalho;
  await page.clock.runFor(61_000);
  expect(pedidos.trabalho).toBe(antesDaPausa);
  await expect(barras(rega)).toHaveCount(5);
  // retomar: em até 30 s do relógio, a faixa nova aparece; o épico aberto continua com as 9 histórias
  const retomar = page.getByRole("button", { name: "Retomar atualização" });
  if (!(await retomar.isVisible())) await page.locator(".ao-vivo button").first().click();
  await retomar.click();
  await page.clock.runFor(31_000);
  await expect(barras(rega)).toHaveCount(6);
  await expect(page.locator(".lt-linha[data-historia]")).toHaveCount(9);
  expect(pedidos.trabalho).toBeGreaterThan(antesDaPausa);
});

test("LT-P0: história concluída sem fim não derruba os cartões no celular", async ({ page, start }) => {
  const app = await start();
  const agile = structuredClone(CENA_TEMPO);
  // EP-3 tem HOR-21 concluída, com início em 10/12 às 10h, mas a fonte antiga pode omitir o fim.
  const historia = agile.historias.find((h) => h.numero === 21)!;
  expect(historia.coluna).toBe("concluida");
  expect(historia.comecouEm).not.toBeNull();
  historia.terminadaEm = null;
  agile.historias = agile.historias.filter((h) => h.epico !== historia.epico || h.numero === historia.numero);
  await abre(page, app, "/agile?visao=tempo", { largura: 390, altura: 844, agile });
  const cartao = page.locator(".lt-lista").getByRole("link", { name: /Rega por horário/ });
  await expect(cartao).toBeVisible();
  await expect(cartao).toContainText(/→ hoje/);
  await expect(page.locator(".lt-lista").getByRole("link", { name: /Estoque sem pressa/ })).toBeVisible();
});
