// F13a quadro-tela: o quadro ao vivo das tarefas na página principal, com a cena inventada de dashboard-cena.ts.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { AGORA, avisosFalsos, COM_ERRO, cena, colunas, dashboardFalso, PERGUNTA, quadroFalso, RELATO, TITULO_LONGO } from "./dashboard-cena";

const coluna = (page: Page, id: string) => page.locator(`section[data-testid="coluna-${id}"]`);
const cartoes = (page: Page, id: string) => coluna(page, id).getByTestId("quadro-cartao");
const um = (page: Page, numero: number) => page.locator(`[data-testid="quadro-cartao"][data-numero="${numero}"]`);
const caixas = (page: Page) => page.locator('section[data-testid^="coluna-"]').evaluateAll((es) => es.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, largura: r.width, fim: r.bottom }; }));
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const c = colunas();
/** A cena com um cartão levado a outra coluna, no topo dela. */
const muda = (numeros: number[], para: "concluida" | "erro" | "esperando", estado: [string, string]) => {
  const vao = Object.values(c).flat().filter((t) => numeros.includes(t.numero)).map((t) => ({ ...t, estado: { codigo: estado[0], texto: estado[1] }, workers: 0, desde: AGORA }));
  const resto = Object.fromEntries(Object.entries(c).map(([id, l]) => [id, l.filter((t) => !numeros.includes(t.numero))])) as typeof c;
  return { ...resto, [para]: [...vao, ...resto[para]].slice(0, para === "concluida" ? 13 : undefined) };
};
/** Anota cada animação que a tela pede por `animate`, com o cartão, a duração e se é deslize. */
const anota = (page: Page) =>
  page.addInitScript(() => {
    const w = window as any;
    w.__anima = [];
    const original = Element.prototype.animate;
    Element.prototype.animate = function (quadros: any, opcoes: any) {
      w.__anima.push({ numero: Number((this as HTMLElement).dataset.numero), ms: opcoes.duration, desliza: JSON.stringify(quadros).includes("translate(") });
      return original.call(this, quadros, opcoes);
    };
  });
const animou = (page: Page) => page.evaluate(() => (window as any).__anima as { numero: number; ms: number; desliza: boolean }[]);
const giros = (page: Page) =>
  page.evaluate(() =>
    document.getAnimations().map((a) => {
      const e = a.effect as KeyframeEffect;
      return { nome: (a as CSSAnimation).animationName, estado: a.playState, numero: Number(e.target!.closest<HTMLElement>("[data-numero]")?.dataset.numero), ms: e.getTiming().duration, fim: String(e.getKeyframes().at(-1)!.transform) };
    }),
  );

test("QT-1: cinco colunas na ordem, com o total e o que ele soma; o cartão diz o que é, quem faz, quanto custou, e abre a tarefa", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(new Date(AGORA));
  await cena(page);
  await page.goto(app.url("/"));
  const quadro = page.getByTestId("quadro");
  await expect(quadro.getByRole("heading", { level: 2 })).toHaveText("Quadro de tarefas");
  await expect(quadro.getByRole("heading", { level: 3 })).toHaveText(["Planejada", "Em andamento", "Esperando", "Com erro", "Concluída"]);
  await expect(quadro.getByTestId("coluna-total")).toHaveText(["4 tarefas", "3 tarefas", "17 tarefas", "0 tarefas", "31 tarefas"]);
  await expect(quadro.getByTestId("coluna-resumo")).toHaveText(["na fila", "2 com alguém · 1 sem ninguém", "11 esperam você · 6 outra coisa", "parou com falha, ninguém refaz", "nesta semana"]);
  // o mesmo número do indicador, da mesma resposta
  await expect(page.getByTestId("indicador-tarefas").locator(".indicador-numero")).toHaveText("31");
  await expect(quadro.getByText(/^ao vivo/)).toBeVisible();

  const t = um(page, 511);
  await expect(t).toHaveAttribute("href", "/tarefas/511");
  await expect(t.getByTestId("quadro-titulo")).toHaveText("Corrigir o filtro de período da lista");
  expect(await t.getByTestId("quadro-meta").locator("> span").allTextContents()).toEqual(["Bot de engenharia", "≈ US$ 2,15", "26 min", "3 workers", "há 3 min"]);
  await expect(t).toHaveAccessibleName(/^Corrigir o filtro de período da lista ?\. Em andamento\. /);
  await expect(t.getByText("há 3 min")).toHaveAttribute("title", "Começou em 22/12 18:57");
  // sem custo nem tempo ainda, a linha não inventa
  expect(await um(page, 501).getByTestId("quadro-meta").locator("> span").allTextContents()).toEqual(["Bot de engenharia", "há 12 min"]);
  await um(page, 501).click();
  await expect(page).toHaveURL(/\/tarefas\/501$/);
});

test("QT-2: a lista começa curta, abre inteira no lugar, e Esc fecha devolvendo o foco ao botão", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/"));
  await expect(cartoes(page, "planejada")).toHaveCount(3);
  await expect(cartoes(page, "esperando")).toHaveCount(2);
  await expect(coluna(page, "andamento").getByTestId("coluna-mais"), "coluna que cabe não tem botão").toHaveCount(0);
  await expect(page.locator(".quadro-grupo")).toHaveCount(0);
  const mais = coluna(page, "esperando").getByTestId("coluna-mais");
  await expect(mais).toHaveText("Ver todas (17)");
  await expect(mais).toHaveAttribute("aria-expanded", "false");
  await mais.click();
  await expect(cartoes(page, "esperando")).toHaveCount(17);
  await expect(coluna(page, "esperando").locator(".quadro-grupo")).toHaveText(["Esperam você", "Esperam outra coisa"]);
  await expect(mais).toHaveText("Mostrar menos");
  await expect(cartoes(page, "planejada"), "as outras não abrem junto").toHaveCount(3);
  await um(page, 525).focus();
  await page.keyboard.press("Escape");
  await expect(cartoes(page, "esperando")).toHaveCount(2);
  await expect(mais).toBeFocused();
  // concluídas: 13 cartões, e o resto tem endereço
  const prontas = coluna(page, "concluida");
  await prontas.getByTestId("coluna-mais").click();
  await expect(cartoes(page, "concluida")).toHaveCount(13);
  await expect(prontas.getByRole("link", { name: "As outras 18 estão na aba Tarefas" })).toHaveAttribute("href", "/tarefas");
});

test("QT-3: Com erro vazia é um trilho estreito; com erro, as cinco têm a mesma largura e o motivo está escrito", async ({ page, start }) => {
  const app = await start();
  const cenario = await cena(page);
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/"));
  await expect(cartoes(page, "planejada")).toHaveCount(3);
  const vazia = (await caixas(page)).map((b) => Math.round(b.largura));
  expect(Math.abs(vazia[3]! - 56), `trilho: ${vazia}`).toBeLessThanOrEqual(4);
  expect(Math.min(vazia[0]!, vazia[1]!, vazia[2]!, vazia[4]!), `as outras: ${vazia}`).toBeGreaterThanOrEqual(200);
  await expect(coluna(page, "erro")).toContainText("Nenhuma tarefa com erro.");
  cenario.quadro = (p) => quadroFalso(p, colunas({ erro: COM_ERRO }));
  await page.reload();
  await expect(cartoes(page, "erro")).toHaveCount(1);
  const cheia = (await caixas(page)).map((b) => b.largura);
  expect(Math.max(...cheia) - Math.min(...cheia), `larguras ${cheia}`).toBeLessThanOrEqual(1);
  expect(Math.min(...cheia)).toBeGreaterThanOrEqual(200);
  await expect(um(page, 551).getByTestId("quadro-motivo")).toHaveText(`A última tentativa falhou: ${RELATO}`);
  expect(await um(page, 551).evaluate((e) => getComputedStyle(e).borderTopWidth)).toBe("2px");
});

test("QT-4: ao vivo, o cartão anda para a coluna nova; foco, rolagem e leitura não se perdem", async ({ page, start }) => {
  const app = await start();
  const fluxo = await avisosFalsos(page);
  await anota(page);
  const cenario = await cena(page);
  await page.clock.install({ time: new Date(AGORA) });
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/"));
  await expect(um(page, 511)).toBeVisible();
  await fluxo.pronto();
  const fala = page.getByTestId("quadro-fala");
  await expect(fala).toHaveAttribute("role", "status");
  await expect(fala).toHaveText("");
  expect(await animou(page), "abrir a página não anima nada").toEqual([]);
  await page.clock.pauseAt(new Date(Date.parse(AGORA) + 30_000));
  const avisa = async (q: ReturnType<typeof muda>, depois = 2_100) => {
    cenario.quadro = (p) => quadroFalso(p, q);
    await page.clock.runFor(depois);
    await fluxo.manda();
    await page.clock.runFor(50);
  };

  // outro cartão anda: quem tinha o foco continua com ele, sem rolar a página
  await um(page, 512).focus();
  const rolagem = await page.evaluate(() => window.scrollY);
  await avisa(muda([511], "concluida", ["concluido", "Concluída"]));
  await expect(cartoes(page, "concluida").first()).toHaveAttribute("data-numero", "511");
  await expect(cartoes(page, "andamento")).toHaveCount(2);
  await expect(um(page, 512)).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(rolagem);
  await expect(fala).toHaveText("A tarefa “Corrigir o filtro de período da lista” foi para Concluída.");
  const de511 = (await animou(page)).filter((a) => a.numero === 511);
  expect(de511.map((a) => [a.ms, a.desliza]).sort()).toEqual([[2600, false], [450, true]].sort());
  expect(new Set((await animou(page)).map((a) => a.numero)), "só quem mudou de coluna se mexe").toEqual(new Set([511]));

  // o próprio cartão com o foco anda: o foco vai junto. A frase nova espera 5 s da anterior
  await avisa(muda([511, 512], "concluida", ["concluido", "Concluída"]));
  await expect(cartoes(page, "concluida").nth(1)).toHaveAttribute("data-numero", "512");
  await expect(um(page, 512)).toBeFocused();
  await expect(fala).toHaveText("A tarefa “Corrigir o filtro de período da lista” foi para Concluída.");

  // erro fala na hora, mesmo dentro dos 5 s
  await avisa(muda([513], "erro", ["falhou", "Com erro"]));
  await expect(cartoes(page, "erro")).toHaveCount(1);
  await expect(fala).toHaveText("A tarefa “Separar os erros por tipo” foi para Com erro.");

  // muitos de uma vez: todos ganham o contorno, só três deslizam, e a frase é uma só
  await coluna(page, "esperando").getByTestId("coluna-mais").click();
  await avisa(c, 6_000);
  await expect(cartoes(page, "erro")).toHaveCount(0);
  await page.evaluate(() => { (window as any).__anima = []; });
  await avisa(muda([501, 502, 503, 511, 512], "esperando", ["esperando", "Esperando"]), 6_000);
  await expect(cartoes(page, "esperando")).toHaveCount(22);
  await expect(fala).toHaveText("5 tarefas mudaram de coluna.");
  const leva = await animou(page);
  expect([leva.filter((a) => a.desliza).length, leva.filter((a) => !a.desliza).length]).toEqual([3, 5]);
});

test("QT-5: só quem está em andamento gira, devagar e no sentido horário; dá para pausar, e a escolha fica", async ({ page, browser, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/"));
  await expect(um(page, 511)).toBeVisible();
  await expect.poll(async () => (await giros(page)).map((g) => [g.numero, g.estado])).toEqual([[511, "running"], [512, "running"]]);
  for (const g of await giros(page)) expect([g.nome, g.ms, /rotate\(360deg\)/.test(g.fim)]).toEqual(["quadro-gira", 10_000, true]);
  const pausa = page.getByTestId("quadro-pausa");
  await expect(pausa).toHaveText("Pausar movimento");
  await pausa.click();
  await expect(pausa).toHaveText("Retomar movimento");
  expect((await giros(page)).map((g) => g.estado)).toEqual(["paused", "paused"]);
  await page.reload();
  await expect(pausa).toHaveText("Retomar movimento");
  expect((await giros(page)).map((g) => g.estado)).toEqual(["paused", "paused"]);

  // movimento reduzido no sistema: começa parado, e o cartão que muda não desliza, só ganha o contorno
  const calmo = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
  const fluxo = await avisosFalsos(calmo);
  await anota(calmo);
  const cenario = await cena(calmo);
  await calmo.goto(app.url("/"));
  await expect(um(calmo, 511)).toBeVisible();
  await fluxo.pronto();
  expect((await giros(calmo)).filter((g) => g.estado === "running")).toEqual([]);
  cenario.quadro = (p) => quadroFalso(p, muda([511], "concluida", ["concluido", "Concluída"]));
  await fluxo.manda();
  await expect(cartoes(calmo, "concluida").first()).toHaveAttribute("data-numero", "511");
  expect((await animou(calmo)).map((a) => [a.numero, a.ms, a.desliza])).toEqual([[511, 2600, false]]);

  // ninguém trabalhando: nada gira e não há o que pausar
  cenario.quadro = (p) => quadroFalso(p, colunas({ andamento: [] }));
  await calmo.reload();
  await expect(coluna(calmo, "andamento")).toContainText("Ninguém trabalhando agora.");
  await expect(calmo.getByTestId("quadro-pausa")).toHaveCount(0);
  expect(await giros(calmo)).toEqual([]);
});

test("QT-6: título inteiro, custo minúsculo com todas as casas, e o motivo longo inteiro no title", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  for (const [width, height] of [[1248, 790], [984, 662]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(app.url("/"));
    await expect(um(page, 502).getByTestId("quadro-titulo")).toHaveText(TITULO_LONGO);
    const cortados = await page.getByTestId("quadro-titulo").evaluateAll((es) => es.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth || getComputedStyle(e).textOverflow === "ellipsis").map((e) => e.textContent));
    expect(cortados, `${width}: títulos cortados`).toEqual([]);
    await expect(um(page, 512).getByTestId("quadro-meta")).toContainText("≈ US$ 0,00004");
    await expect(um(page, 513).getByTestId("quadro-meta")).toContainText("≈ US$ 1,53 parcial");
    await expect(um(page, 513).getByText(/Sem ninguém agora$/)).toBeVisible();
    const motivo = um(page, 521).getByTestId("quadro-motivo");
    await expect(motivo).toHaveText(PERGUNTA);
    await expect(motivo).toHaveAttribute("title", PERGUNTA);
    expect((await motivo.boundingBox())!.height, `${width}: até três linhas`).toBeLessThanOrEqual(3 * 16 + 2);
  }
});

test("QT-7: cabe na janela do dono e na menor; no celular, uma coluna por vez, começando por quem espera você", async ({ browser, start }) => {
  const app = await start();
  const abre = async (width: number, height: number, colorScheme: "dark" | "light", prepara: Parameters<typeof cena>[1] = {}) => {
    const page = await (await browser.newContext({ viewport: { width, height }, colorScheme })).newPage();
    await cena(page, prepara);
    await page.goto(app.url("/"));
    await expect(page.locator('[data-testid="quadro-cartao"]:visible').first()).toBeVisible();
    expect(await semRolagem(page), `${width}: a página não rola de lado`).toBe(true);
    return page;
  };
  const dono = await abre(1248, 790, "dark");
  expect(Math.max(...(await caixas(dono)).map((b) => b.y)), "as colunas começam logo depois dos indicadores").toBeLessThanOrEqual(240);
  for (const id of ["planejada", "andamento", "esperando", "concluida"]) {
    const fins = await cartoes(dono, id).evaluateAll((es) => es.map((e) => e.getBoundingClientRect().bottom));
    expect(fins.filter((y) => y <= 790).length, `${id}: cartões inteiros à vista`).toBeGreaterThanOrEqual(2);
  }
  const aviso = await abre(1248, 790, "light", { dashboard: (p) => dashboardFalso(p, { leitura: { em: AGORA, orcaForaDesde: AGORA, arquivosComErro: 2 } }) });
  expect(Math.max(...(await caixas(aviso)).map((b) => b.y)), "com a linha de atenção").toBeLessThanOrEqual(282);
  await abre(984, 662, "light");

  const celular = await abre(390, 844, "dark");
  const visiveis = () => celular.locator('section[data-testid^="coluna-"]:visible').evaluateAll((es) => es.map((e) => (e as HTMLElement).dataset.coluna));
  expect(await visiveis()).toEqual(["esperando"]);
  const abas = celular.getByRole("group", { name: "Escolher coluna" }).getByRole("button");
  await expect(abas).toHaveText(["Planejada 4", "Em andamento 3", "Esperando 17", "Com erro 0", "Concluída 31"]);
  await expect(celular.getByTestId("aba-esperando")).toHaveAttribute("aria-pressed", "true");
  expect(Math.min(...(await abas.evaluateAll((es) => es.map((e) => e.getBoundingClientRect().height))))).toBeGreaterThanOrEqual(44);
  await celular.getByTestId("aba-concluida").click();
  expect(await visiveis()).toEqual(["concluida"]);
  expect(await semRolagem(celular)).toBe(true);
  // sem ninguém esperando o dono, abre em quem está trabalhando
  const livre = await abre(390, 844, "light", { quadro: (p) => quadroFalso(p, colunas({ esperando: [] })) });
  await expect(livre.getByTestId("aba-andamento")).toHaveAttribute("aria-pressed", "true");
});

test("QT-8: trocar o período não pisca: o quadro de antes fica, apagado, até o novo chegar, e nada anda", async ({ page, start }) => {
  const app = await start();
  await anota(page);
  const cenario = await cena(page);
  await page.goto(app.url("/"));
  await expect(cartoes(page, "concluida")).toHaveCount(3);
  const quadro = page.getByTestId("quadro");
  await expect(quadro).toHaveAttribute("aria-busy", "false");
  let solta = () => {};
  const preso = new Promise<void>((r) => (solta = r));
  cenario.quadro = (p) => quadroFalso(p, colunas({ concluida: c.concluida.slice(0, 2) }), 2);
  await page.route("**/api/quadro?periodo=dia", async (route) => { await preso; await route.fallback(); });
  const altura = (await quadro.boundingBox())!.height;
  await page.getByTestId("periodo-dia").click();
  await expect(quadro).toHaveAttribute("aria-busy", "true");
  await expect(cartoes(page, "concluida")).toHaveCount(3);
  expect((await quadro.boundingBox())!.height).toBe(altura);
  solta();
  await expect(cartoes(page, "concluida")).toHaveCount(2);
  await expect(quadro).toHaveAttribute("aria-busy", "false");
  await expect(coluna(page, "concluida").getByTestId("coluna-resumo")).toHaveText("hoje");
  expect(await animou(page), "mudar de período não é mudar de coluna").toEqual([]);
});

test("QT-9: sem resposta, tenta de novo; sem tarefa nenhuma, diz isso; e a leitura tem contraste nos dois temas", async ({ page, browser, start }) => {
  const app = await start();
  const cenario = await cena(page, { quadro: () => null });
  await page.goto(app.url("/"));
  const denovo = page.locator(".quadro").getByRole("button", { name: "Tentar de novo" });
  await expect(denovo).toBeVisible();
  cenario.quadro = (p) => quadroFalso(p);
  await denovo.click();
  await expect(cartoes(page, "planejada")).toHaveCount(3);
  cenario.quadro = (p) => ({ ...quadroFalso(p, { planejada: [], andamento: [], esperando: [], erro: [], concluida: [] }, 0), total: 0 });
  await page.reload();
  await expect(page.getByText("Nenhuma tarefa registrada ainda.")).toBeVisible();

  for (const colorScheme of ["light", "dark"] as const) {
    const tema = await (await browser.newContext({ colorScheme, viewport: { width: 1248, height: 790 } })).newPage();
    await cena(tema, { quadro: (p) => quadroFalso(p, colunas({ erro: COM_ERRO })), dashboard: (p) => dashboardFalso(p, { leitura: { em: AGORA, orcaForaDesde: AGORA, arquivosComErro: 2 } }) });
    await tema.goto(app.url("/"));
    await expect(um(tema, 551)).toBeVisible();
    const { violations } = await new AxeBuilder({ page: tema }).include("main").analyze();
    expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target.join(" ")).slice(0, 3)]), colorScheme).toEqual([]);
  }
});
