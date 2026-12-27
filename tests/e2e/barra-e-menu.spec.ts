// T-20261222-menu-da-barra (A-5): a barra com as seis abas e o botão de três pontos cabe de 360 a 1920 px, e o cartão cabe inteiro.
// Troca o antigo barra-oito-abas. BO-2 e BO-3 seguem como estavam (idioma pelo teclado e página do trace). Dados fictícios.
import type { Browser, Page } from "@playwright/test";
import { expect, type App, test } from "./app";

test.describe.configure({ timeout: 120_000 });
const calma = expect.configure({ timeout: 15_000 });

const IDIOMAS = ["pt", "es", "en"] as const;
type Idioma = (typeof IDIOMAS)[number];
const NOMES = { pt: "Português (Brasil)", es: "Español (España)", en: "English (United States)" } as const;
const LARGURAS = [360, 390, 600, 720, 721, 860, 1099, 1199, 1200, 1248, 1440, 1920] as const;

// números grandes nas três abas que mostram contagem
const CAMINHO = {
  passos: [{ tipo: "factory", nome: "Factory Horta", href: "/factories/horta" }],
  abas: {
    tarefas: { href: "/tarefas?factory=horta", n: 113, por: "Factory Horta" },
    execucoes: { href: "/execucoes?tarefa=10", n: 2251, por: "Tarefa" },
    traces: { href: "/traces?tarefa=10", n: 11199, por: "Tarefa" },
  },
};

async function abre(browser: Browser, app: App, idioma: Idioma, width = 1248) {
  const contexto = await browser.newContext({ colorScheme: "light", viewport: { width, height: 790 } });
  await contexto.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
  const page = await contexto.newPage();
  await page.route("**/api/caminho?*", (r) => r.fulfill({ json: CAMINHO }));
  await page.goto(app.url("/tarefas/10"));
  await calma(page.locator("header.top .aba-n")).toHaveCount(3);
  return page;
}

const mede = (page: Page) => page.evaluate(() => {
  const h = document.querySelector("header.top")!;
  const caixa = (e: Element) => e.getBoundingClientRect();
  const nav = h.querySelector("nav")!;
  const abas = [...nav.querySelectorAll("a")].filter((a) => a.checkVisibility());
  const mais = h.querySelector<HTMLElement>(".mais")!;
  const botao = h.querySelector(".idioma-botao")!;
  const linguas = botao.checkVisibility() ? [botao] : [...h.querySelectorAll(".idioma-opcao")];
  const tema = h.querySelector('[data-testid="tema"]')!;
  const marca = h.querySelector(".marca")!;
  const itens = [marca, ...abas, mais, ...linguas, tema];
  const nome = (e: Element) => e.textContent?.trim() || e.getAttribute("title") || e.getAttribute("aria-label") || e.className;
  const sobre = itens.flatMap((a, k) => itens.slice(k + 1).filter((b) => {
    const [x, y] = [caixa(a), caixa(b)];
    return x.left < y.right - 0.5 && y.left < x.right - 0.5 && x.top < y.bottom - 0.5 && y.top < x.bottom - 0.5;
  }).map((b) => `${nome(a)} / ${nome(b)}`));
  /** altura que recebe o clique no meio do elemento (o desenho pode ser menor) */
  const alvo = (e: Element) => {
    const r = caixa(e), x = r.left + r.width / 2, meio = r.top + r.height / 2;
    const dele = (y: number) => !!document.elementFromPoint(x, y) && e.contains(document.elementFromPoint(x, y));
    let [cima, baixo] = [meio, meio];
    while (dele(cima - 1)) cima--;
    while (dele(baixo + 1)) baixo++;
    return baixo - cima + 1;
  };
  const idioma = caixa(botao.checkVisibility() ? botao : h.querySelector(".idioma-trilho")!);
  const card = document.getElementById("mais-paginas")!;
  const c = caixa(card);
  return {
    sobra: [document.documentElement.scrollWidth - innerWidth, h.scrollWidth - h.clientWidth, nav.scrollWidth - nav.clientWidth],
    fora: itens.filter((e) => caixa(e).left < 0 || caixa(e).right > innerWidth).map(nome),
    cortadas: abas.filter((a) => a.scrollWidth > a.clientWidth).map(nome),
    sobre,
    altura: { botao: caixa(mais).height, abas: [...new Set(abas.map((a) => caixa(a).height))] },
    letra: parseFloat(getComputedStyle(abas[0]!).fontSize),
    pad: getComputedStyle(abas[0]!).paddingLeft,
    idioma: [idioma.width, idioma.height],
    folgaTema: Math.round(caixa(tema).left - idioma.right),
    nomeDaMarca: caixa(h.querySelector(".marca-nome")!).width > 40,
    alvos: Math.min(...[...linguas, tema].map(alvo)),
    alvosDoCelular: innerWidth <= 720 ? Math.min(...[marca, ...abas, mais].map(alvo)) : null,
    barra: caixa(h).bottom,
    alturaJanela: innerHeight,
    cartao: card.matches(":popover-open") ? {
      esq: c.left, dir: c.right, topo: c.top, base: c.bottom, larg: c.width,
      fundo: getComputedStyle(card, "::backdrop").backgroundColor,
    } : null,
  };
});

/** Abre o cartão, mede, e fecha. Todas as conferências de uma largura saem daqui. */
async function confere(page: Page, w: number, i: Idioma, erros: string[]) {
  const celular = w <= 720, largo = w >= 1200;
  const aviso = (nome: string, ok: boolean, m: unknown) => { if (!ok) erros.push(`${i} ${w}: ${nome} ${JSON.stringify(m)}`); };
  await page.keyboard.press("Escape");
  if ((await page.locator("header.top nav .mais").count()) !== 1) { erros.push(`${i} ${w}: falta o botão de três pontos no fim da barra`); return; }
  const m = await mede(page);
  aviso("rolagem lateral", m.sobra.every((s) => s <= 0), m);
  aviso("item fora da janela, aba cortada ou sobreposição", m.fora.length + m.cortadas.length + m.sobre.length === 0, m);
  aviso("alvo de 44 px no idioma e no tema", m.alvos >= 44, m);
  aviso("alvo de 44 px na marca, nas abas e no botão do celular", m.alvosDoCelular === null || m.alvosDoCelular >= 44, m);
  aviso("altura do botão: 44 até 720 px, 32 acima", m.altura.botao === (celular ? 44 : 32), m);
  aviso("altura das abas", JSON.stringify(m.altura.abas) === JSON.stringify([celular ? 44 : 32]), m);
  // r1-abas-c2 reserva um vão de 4 px entre grupos com contadores de 1200 a 1320.
  const folgaMinima = w >= 1200 && w <= 1320 ? 4 : 12;
  aviso(`ao menos ${folgaMinima} px entre o idioma e o tema`, m.folgaTema >= folgaMinima, m);
  // traces-modelo-negrito-c2 B-6: o trilho fechado mede 108 px.
  aviso("idioma em repouso", JSON.stringify(m.idioma) === JSON.stringify(largo ? [108, 32] : [56, 32]), m);
  aviso("nome da marca à vista só a partir de 380", m.nomeDaMarca === w >= 380, m);
  // r1-abas-c2 permite reduzir o padding nos recortes para que os contadores caibam.
  if (w <= 520 || w >= 1321) aviso("respiro das abas", m.pad === (w <= 520 ? "0px" : "12px"), m);
  aviso("letra das abas", m.letra === (w <= 413 ? 12 : celular ? 13 : 14), m);

  await page.locator("header.top nav .mais").click();
  const aberto = await mede(page);
  const c = aberto.cartao;
  aviso("cartão aberto", c !== null, aberto);
  if (c) {
    aviso("cartão 4 px abaixo da barra", Math.abs(c.topo - (aberto.barra + 4)) <= 0.5, aberto);
    aviso("cartão dentro da janela na vertical", c.base <= aberto.alturaJanela, aberto);
    if (celular) aviso("cartão de 8 a w-8 px (o celular ocupa a largura)", Math.abs(c.esq - 8) <= 0.5 && Math.abs(c.dir - (w - 8)) <= 0.5, aberto);
    else aviso("cartão de 320 px, dentro da janela com 8 px de folga", Math.abs(c.larg - 320) <= 0.5 && c.esq >= 7.5 && c.dir <= w - 7.5, aberto);
    aviso("fundo escurecido só até 720 px", c.fundo === (celular ? "rgba(0, 0, 0, 0.4)" : "rgba(0, 0, 0, 0)"), aberto);
  }
  await page.keyboard.press("Escape");
}

test("A-5: de 360 a 1920 px, com números grandes nas três abas que têm contagem, nada rola, nada se sobrepõe e o cartão cabe inteiro; a 390 px ele vai de 8 a 382, com o fundo escurecido", async ({ browser, start }) => {
  const app = await start();
  const erros: string[] = [];
  const page = await abre(browser, app, "pt");
  for (const w of LARGURAS) {
    await page.setViewportSize({ width: w, height: 790 });
    await confere(page, w, "pt", erros);
  }
  await page.context().close();
  expect(erros).toEqual([]);
});

test("A-5 nos outros idiomas: a 390 px e a 1920 px, a barra e o cartão cabem em espanhol e em inglês", async ({ browser, start }) => {
  const app = await start();
  const erros: string[] = [];
  for (const i of ["es", "en"] as const) {
    const page = await abre(browser, app, i, 390);
    await confere(page, 390, i, erros);
    await page.setViewportSize({ width: 1920, height: 790 });
    await confere(page, 1920, i, erros);
    await page.context().close();
  }
  expect(erros).toEqual([]);
});

test("BO-2: a partir de 1200 px só as três bandeiras, com o nome para o leitor de tela, teclado, foco e pino sob a escolhida", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, "pt");
  const radio = (i: Idioma) => page.getByRole("radio", { name: NOMES[i], exact: true });
  const opcoes = page.locator(".idioma-trilho .idioma-opcao");
  await calma(opcoes).toHaveCount(3);
  // em repouso (sem escolha) a sigla não aparece: cada bandeira tem 34 px; a sigla só abre depois de uma escolha (160287ee, Idioma.tsx, SIGLA_MS)
  expect(await opcoes.evaluateAll((l) => l.map((e) => ({ texto: (e as HTMLElement).innerText.trim(), tamanho: [e.getBoundingClientRect().width, e.getBoundingClientRect().height], bandeira: e.querySelector(".bandeira")!.getBoundingClientRect().width }))))
    .toEqual(IDIOMAS.map(() => ({ texto: "", tamanho: [34, 26], bandeira: 18 })));
  /** o pino: tamanho e distância da borda do trilho */
  const pino = () => page.locator(".idioma-pino").evaluate((p) => { const [a, t] = [p, p.parentElement!].map((e) => e.getBoundingClientRect()); return [a!.width, a!.height, Math.round(a!.left - t!.left), getComputedStyle(p).backgroundColor !== getComputedStyle(p.parentElement!).backgroundColor]; });
  await calma.poll(pino).toEqual([34, 26, 3, true]);
  // o botão de três pontos fica antes do idioma: o Tab sai dele para as bandeiras
  await page.locator("header.top nav .mais").focus();
  await page.keyboard.press("Tab");
  await calma(radio("pt")).toBeFocused();
  expect(await radio("pt").evaluate((e) => { const s = getComputedStyle(e); return [s.outlineStyle, s.outlineWidth]; })).toEqual(["solid", "2px"]);
  await page.keyboard.press("ArrowRight");
  await calma(radio("es")).toBeFocused();
  await calma(radio("es")).toBeChecked();
  await calma(page.locator("header.top").getByRole("status")).toHaveText(`Idioma: ${NOMES.es}`);
  await calma.poll(pino).toEqual([80, 26, 37, true]);
  await page.keyboard.press("End");
  await calma(radio("en")).toBeChecked();
  await calma.poll(pino).toEqual([80, 26, 71, true]);

  // a lista do botão: até 720 px a 8 px da borda da janela; acima, a 92 px, onde já fica hoje
  const botao = page.locator("header.top .idioma-botao");
  for (const [w, borda] of [[720, 8], [721, 92], [984, 92]] as const) {
    await page.setViewportSize({ width: w, height: 790 });
    await botao.click();
    const lista = page.getByTestId("idioma-lista");
    await calma(lista).toBeVisible();
    const [l, b] = [(await lista.boundingBox())!, (await botao.boundingBox())!];
    expect(Math.round(w - (l.x + l.width)), `${w}: distância da borda`).toBe(borda);
    expect(l.y, `${w}: abaixo da primeira linha`).toBeGreaterThanOrEqual(b.y + b.height);
    await page.keyboard.press("Escape");
    await calma(lista).toBeHidden();
  }
  await page.context().close();
});

test("BO-3: com a barra adaptativa, a lista de passos e o rodapé do trace continuam acessíveis", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, "pt", 984);
  await page.goto(app.url(`/traces/${app.runId("sup-main")}`));
  // r1-traces-d B-7: o trabalho inteiro fica preso no alto enquanto a lista rola com o documento.
  await calma(page.getByTestId("passo").first()).toBeVisible();
  for (const [width, height] of [[900, 662], [984, 662], [1099, 790], [1100, 790]] as const) {
    await page.setViewportSize({ width, height });
    await calma.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), { message: `${width}x${height}: sem rolagem lateral` }).toBeLessThanOrEqual(0);
    const passo = page.getByTestId("passo").last();
    await passo.scrollIntoViewIfNeeded();
    await calma(passo).toBeInViewport();
    const rodape = page.getByTestId("rodape");
    await rodape.scrollIntoViewIfNeeded();
    await calma(rodape).toBeInViewport();
  }
  await page.context().close();
});
test("A5-ALVOS: os controles da barra e da faixa preservam os alvos nos pontos de encontro", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, "pt", 390);
  for (const width of [390, 720, 984, 1199]) {
    await page.setViewportSize({ width, height: 790 });
    const controles = {
      ...(width <= 720 ? { Mais: page.locator("header.top nav .mais") } : {}),
      Idioma: page.locator("header.top .idioma-botao"),
      Tema: page.getByTestId("tema"),
      "Ao vivo": page.locator(".faixa > .ao-vivo > button"),
    };
    for (const [nome, controle] of Object.entries(controles)) {
      await expect(controle).toBeVisible();
      // Uma área de 44 px se estende 22 px para cada lado do centro.
      // A amostra fica a 0,5 px da borda para não confundir a divisa com o pixel vizinho.
      const interceptados = await controle.evaluate((e) => {
        const r = e.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        return [-21.5, 0, 21.5].filter((delta) => !e.contains(document.elementFromPoint(x, y + delta)));
      });
      expect(interceptados, `${width} px, ${nome}: pontos interceptados`).toEqual([]);
    }
  }
  await page.setViewportSize({ width: 1272, height: 649 });
  const faixa = page.locator(".faixa");
  await expect(faixa).toBeVisible();
  expect((await faixa.boundingBox())?.height, "altura da faixa a 1272").toBe(40);
  await page.context().close();
});
