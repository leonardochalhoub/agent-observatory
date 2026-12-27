// F13a quadro-tela: o quadro ao vivo das tarefas na página principal, com a cena inventada de dashboard-cena.ts.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { AGORA, avisosFalsos, cartao, COM_ERRO, cena, colunas, dashboardFalso, PERGUNTA, quadroFalso, RELATO, TITULO_LONGO } from "./dashboard-cena";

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
  return { ...resto, [para]: [...vao, ...resto[para]] };
};
/** Anota cada animação que a tela pede por `animate`, com o cartão, a duração e se é deslize. */
const anota = (page: Page) =>
  page.addInitScript(() => {
    const w = window as any;
    w.__anima = [];
    const original = Element.prototype.animate;
    Element.prototype.animate = function (quadros: any, opcoes: any) {
      // F61: quem voa é o <li> (data-item), e o link (data-numero) continua valendo para os outros casos
      const alvo = (this as HTMLElement).closest<HTMLElement>("[data-numero], [data-item]");
      w.__anima.push({ numero: Number(alvo?.dataset.numero ?? alvo?.dataset.item), ms: opcoes.duration, desliza: JSON.stringify(quadros).includes("translate(") });
      return original.call(this, quadros, opcoes);
    };
  });
const animou = (page: Page) => page.evaluate(() => (window as any).__anima as { numero: number; ms: number; desliza: boolean }[]);
/** O que gira na página: o cartão, pelo número, ou o anel da coluna, pelo nome dela. */
const giros = (page: Page) =>
  page.evaluate(() =>
    // os anéis da pílula ao vivo não são o giro do quadro
    document.getAnimations().filter((a) => !(a.effect as KeyframeEffect).target!.closest(".ao-vivo")).map((a) => {
      const e = a.effect as KeyframeEffect;
      const cartao = e.target!.closest<HTMLElement>("[data-numero]");
      return { nome: (a as CSSAnimation).animationName, estado: a.playState, quem: cartao?.dataset.numero ?? e.target!.closest<HTMLElement>("[data-coluna]")?.dataset.coluna, ms: e.getTiming().duration, fim: String(e.getKeyframes().at(-1)!.transform) };
    }),
  );
const girando = async (page: Page) => (await giros(page)).filter((g) => g.nome === "quadro-gira" && g.estado === "running").map((g) => g.quem).sort();
/** O desenho do anel de uma coluna: a espessura à vista, o degradê, o ângulo, o brilho e a linha de cima. */
const anel = (page: Page, id: string) =>
  coluna(page, id).evaluate((e) => {
    const a = e.querySelector(".quadro-anel")!;
    const [caixa, dentro, giro, meio] = [e.getBoundingClientRect(), a.getBoundingClientRect(), getComputedStyle(a, "::before"), getComputedStyle(a, "::after")];
    const brilho = getComputedStyle(e, "::before").boxShadow; // o brilho mora numa camada só dele, para acender aos poucos
    return {
      cobre: [dentro.x - caixa.x, dentro.y - caixa.y, dentro.width - caixa.width, dentro.height - caixa.height].every((d) => Math.abs(d) < 0.6),
      espessura: [meio.top, meio.right, meio.bottom, meio.left],
      raio: getComputedStyle(a).borderTopLeftRadius,
      cores: giro.backgroundImage.match(/rgba?\([^)]*\)|color\([^)]*\)/g) ?? [],
      cabe: parseFloat(giro.width) >= Math.hypot(dentro.width, dentro.height),
      animacao: giro.animationName,
      desfoque: Number(/(\d+)px \d+px$/.exec(brilho)?.[1]), // "cor x y desfoque alcance"
      forca: Number(/[\d.]+(?=\))/.exec(brilho.replace(/^.*(\/|,)\s*/, ""))?.[0]),
      linhaEmCima: getComputedStyle(e).boxShadow.includes("inset"),
    };
  });

test("QT-1: cinco colunas na ordem, com o total e o que ele soma; o cartão diz o que é, quem faz, quanto custou, e abre a tarefa", async ({ page, start }) => {
  const app = await start();
  await page.clock.setFixedTime(new Date(AGORA));
  await cena(page);
  await page.goto(app.url("/"));
  const quadro = page.getByTestId("quadro");
  await expect(quadro.getByRole("heading", { level: 2 })).toHaveText("Quadro Kanban");
  await expect(quadro.getByRole("heading", { level: 3 })).toHaveText(["Planejada", "Em andamento", "Esperando", "Com erro", "Concluída"]);
  await expect(quadro.getByTestId("coluna-total")).toHaveText(["4 tarefas", "3 tarefas", "17 tarefas", "0 tarefas", "31 tarefas"]);
  await expect(quadro.getByTestId("coluna-resumo")).toHaveText(["na fila", "2 com alguém · 1 entre etapas", "11 esperam você · 6 outra coisa", "parou com falha, ninguém refaz", "nesta semana"]);
  // o mesmo número do indicador, da mesma resposta
  await expect(page.getByTestId("indicador-tarefas").locator(".indicador-numero")).toHaveText("31");
  // a pílula é uma por tela e mora na faixa (folha r1-barra)
  await expect(page.locator("[data-testid=faixa] .ao-rotulo")).toHaveText(/^ao vivo$/i);

  const t = um(page, 511);
  await expect(t).toHaveAttribute("href", "/tarefas/511");
  await expect(t.getByTestId("quadro-titulo")).toHaveText("Corrigir o filtro de período da lista");
  expect(await t.getByTestId("quadro-meta").locator("> span").allTextContents()).toEqual(["Bot de engenharia", "≈ US$ 2,15", "26 min", "3 WORKERS", "Começou 22/12 · há 3 min"]);
  await expect(t).toHaveAccessibleName(/^Corrigir o filtro de período da lista ?\. Em andamento\. /);
  // o dia vai com o "há" na última linha; a hora e o fuso vão para a dica (folha datas-dos-passos, R-11)
  await expect(t.getByTestId("quadro-marco")).toHaveText("Começou 22/12");
  await expect(t.getByTestId("quadro-marco")).toHaveAttribute("title", /^Começou 22\/12\/2026 18:57:\d\d, UTC−3$/);
  // sem custo nem tempo ainda, a linha não inventa
  expect(await um(page, 501).getByTestId("quadro-meta").locator("> span").allTextContents()).toEqual(["Bot de engenharia", "Pedida 22/12 · há 12 min"]);
  await um(page, 501).click();
  await expect(page).toHaveURL(/\/tarefas\/501$/);
});

test("QT-2: a lista começa curta, abre inteira no lugar, e Esc fecha devolvendo o foco ao botão", async ({ page, start }) => {
  const app = await start();
  // Uma tarefa basta para a coluna de comparação caber no primeiro desenho (quadro-cabe-c2 B-2).
  await cena(page, { quadro: (periodo) => quadroFalso(periodo, colunas({ andamento: c.andamento.slice(0, 1) })) });
  await page.goto(app.url("/"));
  await expect(cartoes(page, "esperando").first()).toBeVisible();
  // quantos cabem depende da janela: o que vale é voltar ao mesmo número
  const [plan, esp] = [await cartoes(page, "planejada").count(), await cartoes(page, "esperando").count()];
  expect(esp, "a coluna começa curta").toBeLessThan(17);
  await expect(coluna(page, "andamento").getByTestId("coluna-mais"), "coluna que cabe não tem botão").toHaveCount(0);
  await expect(page.locator(".quadro-grupo")).toHaveCount(0);
  const mais = coluna(page, "esperando").getByTestId("coluna-mais");
  await expect(mais).toHaveAccessibleName("Ver todas (17)");
  await expect(mais).toHaveAttribute("aria-expanded", "false");
  await mais.click();
  await expect(cartoes(page, "esperando")).toHaveCount(17);
  await expect(coluna(page, "esperando").locator(".quadro-grupo")).toHaveText(["Esperam você", "Esperam outra coisa"]);
  await expect(mais).toHaveAccessibleName("Recolher");
  await expect(cartoes(page, "planejada"), "as outras não abrem junto").toHaveCount(plan);
  await um(page, 525).focus();
  await page.keyboard.press("Escape");
  await expect(cartoes(page, "esperando")).toHaveCount(esp);
  await expect(mais).toBeFocused();
  // concluídas: "Ver todas (31)" mostra as 31, sem mandar para outra aba
  const prontas = coluna(page, "concluida");
  await expect(prontas.getByTestId("coluna-mais")).toHaveAccessibleName("Ver todas (31)");
  await prontas.getByTestId("coluna-mais").click();
  await expect(cartoes(page, "concluida")).toHaveCount(31);
  await expect(prontas.getByText(/aba Tarefas/)).toHaveCount(0);
});

test("QT-3: Com erro vazia é um cartão baixo, com o nome na horizontal; com erro, as cinco têm a mesma largura e o motivo está escrito", async ({ page, start }) => {
  const app = await start();
  const cenario = await cena(page);
  // o caso mede larguras e a coluna vazia, não quantos cabem: a janela é alta o bastante para três cartões
  await page.setViewportSize({ width: 1248, height: 900 });
  await page.goto(app.url("/"));
  await expect(cartoes(page, "planejada")).toHaveCount(3);
  const vazia = (await caixas(page)).map((b) => Math.round(b.largura));
  expect(vazia[3], `Com erro vazia: ${vazia}`).toBe(112);
  expect(Math.min(vazia[0]!, vazia[1]!, vazia[2]!, vazia[4]!), `as outras: ${vazia}`).toBeGreaterThanOrEqual(200);
  // nome, zero e frase à vista, na horizontal; a coluna não estica até o fim das vizinhas
  const erro = coluna(page, "erro");
  const [nome, zero, frase] = [erro.getByRole("heading", { level: 3 }), erro.getByTestId("coluna-total"), erro.getByText("Nenhum erro agora.", { exact: true })];
  await expect(frase).toBeVisible();
  const [bn, bz, bf, be] = await Promise.all([nome, zero, frase, erro].map(async (l) => (await l.boundingBox())!));
  expect(await nome.evaluate((e) => [getComputedStyle(e).writingMode, getComputedStyle(e).transform])).toEqual(["horizontal-tb", "none"]);
  expect(bn!.width, "o nome deitado é mais largo que alto").toBeGreaterThan(bn!.height * 2);
  expect(Math.abs(bz!.y - bn!.y), "o zero na linha do nome").toBeLessThanOrEqual(1);
  expect(bz!.x).toBeGreaterThanOrEqual(bn!.x + bn!.width);
  expect(bf!.y).toBeGreaterThanOrEqual(bn!.y + bn!.height);
  expect(be!.height, "de 88 a 100 px").toBeGreaterThanOrEqual(88);
  expect(be!.height, "de 88 a 100 px").toBeLessThanOrEqual(100);
  cenario.quadro = (p) => quadroFalso(p, colunas({ erro: COM_ERRO }));
  await page.reload();
  await expect(cartoes(page, "erro")).toHaveCount(1);
  const cheia = (await caixas(page)).map((b) => b.largura);
  // cada borda cai num múltiplo de 4 px (sem degrau no anel com o zoom do Windows), e a sobra se reparte entre as cinco
  expect(Math.max(...cheia) - Math.min(...cheia), `larguras ${cheia}`).toBeLessThanOrEqual(4.5);
  expect((await caixas(page)).map((b) => Math.abs(b.x / 4 - Math.round(b.x / 4)) < 0.01), "bordas em múltiplos de 4 px").toEqual([true, true, true, true, true]);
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
  expect([leva.filter((a) => a.desliza).length, leva.filter((a) => !a.desliza).length]).toEqual([3, 4]);
});

test("QT-5: só quem está em andamento gira, devagar e no sentido horário; dá para pausar, e a escolha fica", async ({ page, browser, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/"));
  await expect(um(page, 511)).toBeVisible();
  await expect.poll(() => girando(page), "os dois cartões com alguém, e o anel da coluna deles").toEqual(["511", "512", "andamento"]);
  for (const g of await giros(page)) expect([g.nome, g.ms, /rotate\(360deg\)/.test(g.fim)]).toEqual(["quadro-gira", 10_000, true]);
  // a pausa é a da pílula do quadro (folha ao-vivo-em-todas): para dados e movimento juntos
  await page.locator("[data-testid=faixa] .ao-vivo > button").click();
  await page.locator(".ao-pausa").click();
  await expect(page.locator("[data-testid=faixa] .ao-pilula")).toHaveAttribute("data-estado", "pausado");
  await page.keyboard.press("Escape");
  expect((await giros(page)).map((g) => g.estado)).toEqual(["paused", "paused", "paused"]);
  // R-7: a pausa não sobrevive a recarregar, e o quadro volta a girar
  await page.reload();
  await expect(page.locator("[data-testid=faixa] .ao-pilula")).toHaveAttribute("data-estado", "vivo");
  await expect.poll(async () => (await giros(page)).map((g) => g.estado), "depois de recarregar, o quadro volta a girar").toEqual(["running", "running", "running"]);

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
  await expect(calmo.getByText("Pausar movimento")).toHaveCount(0);
  expect(await giros(calmo)).toEqual([]);
});

test("QT-10: Em andamento e Com erro têm em volta o anel dos cartões: girando com algo dentro, parado e mais fraco sem nada", async ({ browser, start }) => {
  const app = await start();
  for (const colorScheme of ["dark", "light"] as const) {
    const page = await (await browser.newContext({ viewport: { width: 1248, height: 790 }, colorScheme })).newPage();
    const cenario = await cena(page);
    await page.goto(app.url("/"));
    await expect(um(page, 511)).toBeVisible();
    // as cores do anel do cartão, lidas dele
    const doCartao = await um(page, 511).evaluate((e) => getComputedStyle(e, "::before").backgroundImage.match(/rgba?\([^)]*\)/g));
    const cheia = await anel(page, "andamento");
    expect(cheia, `${colorScheme}: Em andamento com alguém`).toMatchObject({ cobre: true, espessura: ["2px", "2px", "2px", "2px"], raio: "14px", cores: doCartao!, cabe: true, animacao: "quadro-gira", desfoque: 18, linhaEmCima: false });
    const semErro = await anel(page, "erro");
    expect(semErro, `${colorScheme}: Com erro sem nada`).toMatchObject({ cobre: true, espessura: ["2px", "2px", "2px", "2px"], animacao: "none", desfoque: 14, linhaEmCima: false });
    // cinza de verdade: vermelho, verde e azul quase iguais em cada cor do anel
    for (const cor of semErro.cores) {
      const [r, g, b] = cor.match(/[\d.]+/g)!.map(Number);
      expect(Math.max(r!, g!, b!) - Math.min(r!, g!, b!), `${colorScheme}: sem erro, nada de vermelho (${cor})`).toBeLessThanOrEqual(12);
    }
    for (const id of ["planejada", "esperando", "concluida"]) await expect(coluna(page, id).locator(".quadro-anel"), `${id} segue com a linha de cima`).toHaveCount(0);

    // só entre etapas: ninguém trabalha agora, e o anel para
    cenario.quadro = (p) => quadroFalso(p, colunas({ andamento: c.andamento.slice(2), erro: COM_ERRO }));
    await page.reload();
    await expect(um(page, 551)).toBeVisible();
    const parada = await anel(page, "andamento");
    expect(parada, `${colorScheme}: sem ninguém trabalhando`).toMatchObject({ cores: doCartao!, animacao: "none", desfoque: 18, linhaEmCima: false });
    expect(parada.forca / cheia.forca, "parada, o brilho cai para 60%").toBeCloseTo(0.6, 1);
    const comErro = await anel(page, "erro");
    expect(comErro, `${colorScheme}: Com erro com uma tarefa`).toMatchObject({ animacao: "quadro-acende, quadro-gira", desfoque: 14, linhaEmCima: false });
    expect(comErro.cores[0]).toBe(await um(page, 551).evaluate((e) => getComputedStyle(e).borderTopColor));
    expect(await girando(page)).toEqual(["erro"]);
    // o anel e o brilho do primeiro erro acendem em 240 ms; pausar o movimento não deixa o anel apagado
    const camadas = () => coluna(page, "erro").evaluate((e) => [getComputedStyle(e, "::before"), getComputedStyle(e.querySelector(".quadro-anel")!, "::before")].map((s) => [s.animationName, s.animationDuration, s.opacity]));
    await expect.poll(camadas).toEqual([["quadro-acende", "0.24s", "1"], ["quadro-acende, quadro-gira", "0.24s, 10s", "1"]]);
    await page.locator("[data-testid=faixa] .ao-vivo > button").click();
    await page.locator(".ao-pausa").click();
    await page.keyboard.press("Escape");
    await expect.poll(() => girando(page), "com algo girando, dá para pausar").toEqual([]);
    await page.reload();
    await expect(um(page, 551)).toBeVisible();
    if ((await girando(page)).length > 0) {
      await page.locator("[data-testid=faixa] .ao-vivo > button").click();
      await page.locator(".ao-pausa").click();
      await page.keyboard.press("Escape");
    }
    await expect.poll(async () => (await camadas()).map((x) => x[2])).toEqual(["1", "1"]);
    await page.context().close();
  }
});

test("QT-11: em andamento quer dizer com alguém; \"sem ninguém\" só aparece quando uma falha deixou mesmo a tarefa sozinha", async ({ page, start }) => {
  const app = await start();
  const so = c.andamento.slice(0, 2);
  const cenario = await cena(page, { quadro: (p) => quadroFalso(p, colunas({ andamento: so })) });
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/"));
  const resumo = coluna(page, "andamento").getByTestId("coluna-resumo");
  await expect(resumo).toHaveText("2 com alguém");
  const sozinha = cartao(514, "Conferir as traduções da página", "sem-sinal", "Sem ninguém agora", 44, { motivo: "O agente parou sem avisar." });
  cenario.quadro = (p) => quadroFalso(p, colunas({ andamento: [...so, sozinha] }));
  await page.reload();
  await expect(resumo).toHaveText("2 com alguém · 1 sem ninguém");
  // O resumo conta a coluna toda. Abra a lista quando a terceira tarefa não cabe na janela.
  const mais = coluna(page, "andamento").getByTestId("coluna-mais");
  await expect(mais).toHaveAccessibleName("Ver todas (3)");
  await mais.click();
  await expect(um(page, 514).getByText("Sem ninguém agora", { exact: true })).toBeVisible();
  await expect(um(page, 514).getByTestId("quadro-motivo")).toHaveText("O agente parou sem avisar.");
  expect(await um(page, 514).evaluate((e) => getComputedStyle(e).borderTopStyle)).toBe("dotted");
  expect(await girando(page), "quem está sozinha não gira").toEqual(["511", "512", "andamento"]);
});

test("QT-6: título inteiro, custo minúsculo com todas as casas, e o motivo longo inteiro no title", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  for (const [width, height] of [[1248, 2400], [984, 2400]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(app.url("/"));
    await expect(um(page, 502).getByTestId("quadro-titulo")).toHaveText(TITULO_LONGO);
    const cortados = await page.getByTestId("quadro-titulo").evaluateAll((es) => es.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth || getComputedStyle(e).textOverflow === "ellipsis").map((e) => e.textContent));
    expect(cortados, `${width}: títulos cortados`).toEqual([]);
    await expect(um(page, 512).getByTestId("quadro-meta")).toContainText("≈ US$ 0,00004");
    await expect(um(page, 513).getByTestId("quadro-meta")).toContainText("≈ US$ 1,53 parcial");
    await expect(um(page, 513).getByText(/Entre uma etapa e outra$/)).toBeVisible();
    const motivo = um(page, 521).getByTestId("quadro-motivo");
    await expect(motivo).toHaveText(PERGUNTA);
    await expect(motivo).toHaveAttribute("title", PERGUNTA);
    expect((await motivo.boundingBox())!.height, `${width}: até três linhas`).toBeLessThanOrEqual(3 * 16 + 2);
  }
});

test("QT-7: cabe na janela do dono e na menor; no celular, as cinco colunas lado a lado, começando por quem espera você", async ({ browser, start }) => {
  const app = await start();
  const abre = async (width: number, height: number, colorScheme: "dark" | "light", prepara: Parameters<typeof cena>[1] = {}) => {
    const page = await (await browser.newContext({ viewport: { width, height }, colorScheme })).newPage();
    await cena(page, prepara);
    await page.goto(app.url("/"));
    await expect(page.locator('[data-testid="quadro-cartao"]:visible').first()).toBeVisible();
    expect(await semRolagem(page), `${width}: a página não rola de lado`).toBe(true);
    return page;
  };
  async function confereOrdem(page: Page) {
    const faixa = await page.getByTestId("tempos-faixa").boundingBox();
    const cabecalho = await page.locator(".quadro-cab").boundingBox();
    expect(faixa).not.toBeNull();
    expect(cabecalho).not.toBeNull();
    // A faixa e eventuais avisos entram no fluxo antes do cabeçalho.
    expect(cabecalho!.y).toBeGreaterThanOrEqual(faixa!.y + faixa!.height);
    expect(Math.min(...(await caixas(page)).map((b) => b.y))).toBeGreaterThanOrEqual(cabecalho!.y + cabecalho!.height);
  }
  const dono = await abre(1248, 790, "dark");
  await confereOrdem(dono);
  for (const id of ["planejada", "andamento", "esperando", "concluida"]) {
    const fins = await cartoes(dono, id).evaluateAll((es) => es.map((e) => e.getBoundingClientRect().bottom));
    expect(fins.filter((y) => y <= 790).length, `${id}: cartões inteiros à vista`).toBeGreaterThanOrEqual(2);
  }
  const aviso = await abre(1248, 790, "light", { dashboard: (p) => dashboardFalso(p, { leitura: { em: AGORA, orcaForaDesde: AGORA, arquivosComErro: 2 } }) });
  await confereOrdem(aviso);
  await abre(984, 662, "light");

  const celular = await abre(390, 844, "dark");
  const visiveis = () => celular.locator('section[data-testid^="coluna-"]:visible').evaluateAll((es) => es.map((e) => (e as HTMLElement).dataset.coluna));
  // R-14: as cinco colunas numa faixa que passa com o dedo (quadro-no-celular.spec.ts, QC-2); a escolhida começa como quem espera você
  expect(await visiveis()).toEqual(["planejada", "andamento", "esperando", "erro", "concluida"]);
  const abas = celular.getByRole("group", { name: "Escolher coluna" }).getByRole("button");
  await expect(abas).toHaveText(["Planejada 4", "Em andamento 3", "Esperando 17", "Com erro 0", "Concluída 31"]);
  await expect(celular.getByTestId("aba-esperando")).toHaveAttribute("aria-pressed", "true");
  expect(Math.min(...(await abas.evaluateAll((es) => es.map((e) => e.getBoundingClientRect().height))))).toBeGreaterThanOrEqual(44);
  await celular.getByTestId("aba-concluida").click();
  await expect(celular.getByTestId("aba-concluida")).toHaveAttribute("aria-pressed", "true");
  expect(await visiveis()).toEqual(["planejada", "andamento", "esperando", "erro", "concluida"]);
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
  await expect(cartoes(page, "concluida").first()).toBeVisible();
  const curtas = await cartoes(page, "concluida").count();
  const quadro = page.getByTestId("quadro");
  await expect(quadro).toHaveAttribute("aria-busy", "false");
  let solta = () => {};
  const preso = new Promise<void>((r) => (solta = r));
  cenario.quadro = (p) => quadroFalso(p, colunas({ concluida: c.concluida.slice(0, 2) }));
  await page.route("**/api/quadro?periodo=dia", async (route) => { await preso; await route.fallback(); });
  const altura = (await quadro.boundingBox())!.height;
  await page.getByTestId("periodo-dia").click();
  await expect(quadro).toHaveAttribute("aria-busy", "true");
  await expect(cartoes(page, "concluida")).toHaveCount(curtas);
  expect((await quadro.boundingBox())!.height).toBe(altura);
  solta();
  await expect(cartoes(page, "concluida")).toHaveCount(Math.min(2, curtas));
  await expect(quadro).toHaveAttribute("aria-busy", "false");
  await expect(coluna(page, "concluida").getByTestId("coluna-resumo")).toHaveText("hoje");
  expect(await animou(page), "mudar de período não é mudar de coluna").toEqual([]);
});

test("QT-9: a leitura tem contraste nos dois temas", async ({ page, browser, start }) => {
  const app = await start();
  for (const colorScheme of ["light", "dark"] as const) {
    const tema = await (await browser.newContext({ colorScheme, viewport: { width: 1248, height: 790 } })).newPage();
    await cena(tema, { quadro: (p) => quadroFalso(p, colunas({ erro: COM_ERRO })), dashboard: (p) => dashboardFalso(p, { leitura: { em: AGORA, orcaForaDesde: AGORA, arquivosComErro: 2 } }) });
    await tema.goto(app.url("/"));
    await expect(um(tema, 551)).toBeVisible();
    const { violations } = await new AxeBuilder({ page: tema }).include("main").analyze();
    expect(violations.map((v) => [v.id, v.nodes.map((n) => n.target.join(" ")).slice(0, 3)]), colorScheme).toEqual([]);
  }
});

test("QT-9R: falha inicial recupera automaticamente e quadro vazio continua anunciado", async ({ page, start }) => {
  const app = await start();
  const cenario = await cena(page, { quadro: () => null });
  await page.goto(app.url("/"));
  const status = page.getByTestId("vigia").getByRole("status");
  await expect(status).toContainText(/quadro|atualiza/i);
  cenario.quadro = (p) => quadroFalso(p);
  await expect(cartoes(page, "planejada").first()).toBeVisible();
  await expect(status).toBeHidden();
  cenario.quadro = (p) => ({ ...quadroFalso(p, { planejada: [], andamento: [], esperando: [], erro: [], concluida: [] }), total: 0 });
  await page.reload();
  await expect(page.getByText("Nenhuma tarefa registrada ainda.")).toBeVisible();
});
