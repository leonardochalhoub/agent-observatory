// F28 idioma-base: três idiomas com bandeira, à esquerda do tema. Traduz a interface e nunca o conteúdo da operação.
// Direção do Designer em 22/12/2026 (REVISAO_DESIGNER_F28). Dados fictícios.
import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "@playwright/test";
import { expect, test } from "./app";
import { abrirEm, emPortugues, LANG, type Idioma } from "./idiomas";

const NOMES = { pt: "Português (Brasil)", es: "Español (España)", en: "English (United States)" } as const;
const ABAS = {
  pt: ["FactoryOps Dashboard", "Agile", "Factories", "Tarefas", "Execuções", "Traces", "FinOps", "Tokenomics"],
  es: ["FactoryOps Dashboard", "Agile", "Factories", "Tareas", "Ejecuciones", "Traces", "FinOps", "Tokenomics"],
  en: ["FactoryOps Dashboard", "Agile", "Factories", "Tasks", "Runs", "Traces", "FinOps", "Tokenomics"],
} as const;
const TEMA = { pt: "Modo escuro", es: "Modo oscuro", en: "Dark mode" } as const;
const IDIOMAS = ["pt", "es", "en"] as const;
const abas = (page: Page) => page.locator("header.top nav a");
const radio = (page: Page, i: Idioma) => page.getByRole("radio", { name: NOMES[i], exact: true });
const botao = (page: Page) => page.locator("header.top .idioma-botao");
const nome = (page: Page, i: Idioma) => page.locator(`.idioma-trilho .idioma-opcao:has(input[value="${i}"]) .idioma-nome`);

/** A barra inteira no idioma: marca do html, abas, nome do tema, e nada em português sobrando. */
const barraEm = async (page: Page, i: Idioma, r: string) => {
  await expect(page.locator("html"), r).toHaveAttribute("lang", LANG[i]);
  await expect(abas(page), r).toHaveText([...ABAS[i]]);
  await expect(page.getByRole("switch", { name: TEMA[i], exact: true }), r).toBeVisible();
  if (i !== "pt") expect(await emPortugues(page, i, "header.top"), r).toEqual([]);
};

// um caminho com nomes iguais a textos da tabela: conteúdo de operação não se traduz nem assim
const TITULO = "Tarefas";
const caminho = (n: [number, number, number]) => ({
  passos: [{ tipo: "factory", nome: "Factory Horta do Bairro", href: "/factories/horta" }, { tipo: "tarefa", nome: TITULO, href: "/tarefas/10" }],
  abas: {
    tarefas: { href: "/tarefas?factory=horta", n: n[0], por: "Factory Horta do Bairro" },
    execucoes: { href: "/execucoes?tarefa=10", n: n[1], por: "Execuções" },
    traces: { href: "/traces?tarefa=10", n: n[2], por: "Execuções" },
  },
});
const comCaminho = async (browser: Browser, app: any, rota: string, i: Idioma, [width, height]: readonly [number, number], n: [number, number, number] = [13, 2, 1199]) => {
  const contexto = await browser.newContext({ colorScheme: "light", viewport: { width, height } });
  await contexto.addCookies([{ name: "obs-idioma-escolhido", value: i, url: app.url("/") }]);
  const page = await contexto.newPage();
  await page.route("**/api/caminho?*", (r) => r.fulfill({ json: caminho(n) }));
  await page.goto(app.url(rota));
  await expect(page.locator("header.top .aba-n")).toHaveCount(3);
  return page;
};

test("IS-1: a 1248 os três idiomas estão à vista, com bandeira desenhada, idioma e país, entre as abas e o tema", async ({ browser, start }) => {
  const app = await start();
  for (const colorScheme of ["light", "dark"] as const) {
    const page = await (await browser.newContext({ colorScheme, viewport: { width: 1248, height: 790 } })).newPage();
    await page.goto(app.url("/ingestao"));
    const grupo = page.getByRole("radiogroup", { name: "Idioma", exact: true });
    await expect(grupo.getByRole("radio")).toHaveCount(3);
    await expect(radio(page, "pt")).toBeChecked();
    await expect(botao(page)).toBeHidden();
    const m = await grupo.evaluate((g) => {
      const caixa = (e: Element) => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; };
      const [nav, tema] = [document.querySelector("header.top nav")!.getBoundingClientRect(), document.querySelector('[data-testid="tema"]')!.getBoundingClientRect()];
      const r = g.getBoundingClientRect();
      return {
        siglas: [...g.querySelectorAll("label")].map((l) => (l as HTMLElement).innerText.trim()),
        // 44 px de altura para o clique, mesmo com o desenho menor
        alvos: [...g.querySelectorAll("label")].map((l) => { const c = l.getBoundingClientRect(); return [-21, 21].every((d) => document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2 + d)?.closest("label") === l); }),
        bandeiras: [...g.querySelectorAll("svg.bandeira")].map((e) => [...caixa(e), e.getAttribute("aria-hidden"), e.querySelectorAll("path, circle").length > 1]),
        lugar: [r.left > nav.right, r.right < tema.left],
        emoji: /[\u{1F1E6}-\u{1F1FF}]/u.test(document.body.innerHTML),
      };
    });
    expect(m.siglas, `${colorScheme}: só as bandeiras, sem sigla`).toEqual(["", "", ""]);
    expect(m.alvos, `${colorScheme}: alvo de 44 px de altura`).toEqual([true, true, true]);
    expect(m.bandeiras, `${colorScheme}: bandeiras redondas de 18 px, fora do leitor de tela`).toEqual([[18, 18, "true", true], [18, 18, "true", true], [18, 18, "true", true]]);
    expect(m.lugar, `${colorScheme}: depois das abas e antes do tema`).toEqual([true, true]);
    expect(m.emoji, "emoji de bandeira não aparece no Windows").toBe(false);
    await page.context().close();
  }
});

test("IS-2: escolher muda a barra na hora, anuncia, e vale ao recarregar, na página seguinte e no que o servidor entrega", async ({ browser, start }) => {
  const app = await start();
  const contexto = await browser.newContext({ viewport: { width: 1248, height: 790 } });
  const page = await contexto.newPage();
  await page.goto(app.url("/ingestao"));
  await barraEm(page, "pt", "de início");
  for (const [i, aviso] of [["en", "Language: English (United States)"], ["es", "Idioma: Español (España)"]] as const) {
    await radio(page, i).click();
    await barraEm(page, i, `${i}: depois do clique`);
    await expect(page.locator("header.top").getByRole("status"), `${i}: aviso ao leitor de tela`).toHaveText(aviso);
    await page.reload();
    await barraEm(page, i, `${i}: depois de recarregar`);
    await expect(radio(page, i)).toBeChecked();
    await page.locator("header.top").getByRole("link", { name: "FinOps", exact: true }).click();
    await expect(page).toHaveURL(app.url("/finops"));
    await barraEm(page, i, `${i}: na página seguinte`);
    // sem JavaScript só existe o que o servidor desenhou
    const parado = await browser.newContext({ viewport: { width: 1248, height: 790 }, javaScriptEnabled: false });
    await parado.addCookies(await contexto.cookies());
    const semJs = await parado.newPage();
    await semJs.goto(app.url("/ingestao"));
    await barraEm(semJs, i, `${i}: sem JavaScript`);
    await parado.close();
  }
  await radio(page, "pt").click();
  await barraEm(page, "pt", "de volta ao português");
  await contexto.close();
});

test("IS-3: pelo teclado, um Tab entra no grupo, as setas trocam o idioma e o foco não se perde", async ({ browser, start }) => {
  const app = await start();
  const page = await (await browser.newContext({ viewport: { width: 1248, height: 790 } })).newPage();
  await page.goto(app.url("/ingestao"));
  await page.locator("header.top nav .mais").focus();
  await page.keyboard.press("Tab");
  await expect(radio(page, "pt")).toBeFocused();
  const anel = await radio(page, "pt").evaluate((e) => { const s = getComputedStyle(e); return [s.outlineStyle, s.outlineWidth]; });
  expect(anel).toEqual(["solid", "2px"]);
  await page.keyboard.press("ArrowRight");
  await expect(radio(page, "es")).toBeFocused();
  await barraEm(page, "es", "seta para a direita");
  await page.keyboard.press("ArrowRight");
  await expect(radio(page, "en")).toBeFocused();
  await barraEm(page, "en", "outra seta");
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("tema"), "o Tab seguinte sai do grupo").toBeFocused();
});

test("IS-4: abaixo de 1200 px um botão com a bandeira de agora abre a lista com os três nomes e o aviso do que não se traduz", async ({ browser, start }) => {
  const app = await start();
  for (const [width, height] of [[984, 662], [390, 780]] as const) {
    const r = `${width}`;
    const page = await (await browser.newContext({ colorScheme: "light", viewport: { width, height } })).newPage();
    await page.goto(app.url("/ingestao"));
    await expect(botao(page), r).toBeVisible();
    // abaixo de 1200 px o botão é só bandeira e seta (56 x 32): sem sigla no texto, e o nome falado tem o idioma por extenso
    await expect(botao(page), r).not.toContainText("PT-BR");
    await expect(botao(page), r).toHaveAccessibleName(/Português \(Brasil\)/);
    await expect(radio(page, "en"), `${r}: a lista começa fechada`).toBeHidden();
    // o alvo tem 44 px de altura, mesmo quando o desenho é menor
    const b = (await botao(page).boundingBox())!;
    expect(await page.evaluate(([x, y]) => [-22, 21].every((d) => !!document.elementFromPoint(x!, y! + d)?.closest(".idioma-botao")), [b.x + b.width / 2, b.y + b.height / 2]), `${r}: alvo de 44 px`).toBe(true);

    await botao(page).click();
    const lista = page.getByTestId("idioma-lista");
    await expect(lista, r).toBeVisible();
    await expect(lista, r).toContainText("Seus pedidos, nomes de agentes, ferramentas e traces ficam no idioma original.");
    for (const i of IDIOMAS) await expect(lista.getByText(NOMES[i], { exact: true }), `${r}: ${i}`).toBeVisible();
    expect(await lista.locator("label").evaluateAll((l) => l.map((e) => e.getBoundingClientRect().height)), `${r}: linhas de 44`).toEqual([44, 44, 44]);
    const c = (await lista.boundingBox())!;
    expect(c.x, `${r}: a lista cabe na janela`).toBeGreaterThanOrEqual(0);
    expect(c.x + c.width, r).toBeLessThanOrEqual(width);
    const { violations } = await new AxeBuilder({ page }).include("header.top").analyze();
    expect(violations.map((v) => v.id), `${r}: axe com a lista aberta`).toEqual([]);

    await page.keyboard.press("Escape");
    await expect(lista, `${r}: Esc fecha`).toBeHidden();
    await expect(botao(page), `${r}: e devolve o foco`).toBeFocused();
    await botao(page).click();
    await radio(page, "en").click();
    await expect(lista, `${r}: escolher com o mouse fecha`).toBeHidden();
    // a sigla sai no balão embaixo do botão, por 3 s
    await expect(page.locator(".idioma-sigla:visible"), r).toHaveText("EN-US");
    await barraEm(page, "en", r);
    // pelo teclado a lista fica aberta enquanto as setas trocam
    await botao(page).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(radio(page, "en"), r).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(radio(page, "es"), r).toBeFocused();
    await expect(lista, `${r}: as setas não fecham`).toBeVisible();
    await barraEm(page, "es", r);
    await page.context().close();
  }
});

test("IS-5: a barra cabe sem rolar, com números grandes nas abas, nos três idiomas e em cada janela", async ({ browser, start }) => {
  const app = await start();
  for (const janela of [[1248, 790], [1200, 790], [1199, 790], [984, 662], [390, 780], [360, 780]] as const) for (const i of IDIOMAS) {
    const page = await comCaminho(browser, app, "/tarefas/10", i, janela, [113, 2251, 11199]);
    const m = await page.evaluate(() => {
      const h = document.querySelector("header.top")!;
      return { rola: h.scrollWidth - h.clientWidth, pagina: document.documentElement.scrollWidth - innerWidth, alto: h.getBoundingClientRect().height, linhas: Math.max(...[...h.querySelectorAll("nav a")].map((a) => a.getClientRects().length)) };
    });
    expect({ rola: m.rola, pagina: m.pagina, linhas: m.linhas }, `${janela[0]} ${i}`).toEqual({ rola: 0, pagina: 0, linhas: 1 });
    if (janela[0] > 720) expect(m.alto, `${janela[0]} ${i}`).toBe(janela[0] > 1099 ? 48 : 92);
    // F72: com sete abas, a barra a 390 mede 146 px: 2 linhas de 44 + 4 de vão entre elas + 54 de cabeçalho (marca e tema)
    else expect(m.alto, `${janela[0]} ${i}`).toBeLessThanOrEqual(146);
    await page.context().close();
  }
});

test("IS-6: o caminho e o recorte mudam de idioma; o nome da tarefa e o da factory, nunca", async ({ browser, start }) => {
  const app = await start();
  const page = await comCaminho(browser, app, "/tarefas/10", "en", [1248, 790]);
  const faixa = page.getByRole("navigation", { name: "Path", exact: true });
  await expect(faixa.getByRole("listitem")).toHaveText(["Factory Horta do Bairro", `Task ${TITULO}`]);
  await expect(abas(page).filter({ hasText: "Runs" })).toHaveAttribute("aria-label", "Runs 2, only from Execuções");
  await page.goto(app.url("/execucoes?tarefa=10"));
  await expect(page.getByTestId("recorte")).toContainText(`Filter: Task “${TITULO}”`);
  await expect(page.getByRole("link", { name: "Remove the task filter" })).toBeVisible();
  await expect(faixa.locator('[aria-current="page"]')).toHaveText("Runs");
  await radio(page, "es").click();
  await expect(page.getByTestId("recorte")).toContainText(`Filtro: Tarea «${TITULO}»`);
  await expect(page.getByRole("navigation", { name: "Ruta", exact: true }).locator('[aria-current="page"]')).toHaveText("Ejecuciones");
});

test("IS-7: os nomes das execuções são os mesmos nos três idiomas, e o aviso de busca com falha é traduzido", async ({ browser, start }) => {
  const app = await start();
  const nomes: Record<string, string[]> = {};
  for (const i of IDIOMAS) {
    const page = await abrirEm(browser, app.url("/execucoes"), i);
    await expect(page.getByTestId("run-nome").first()).toBeVisible();
    nomes[i] = await page.getByTestId("run-nome").allTextContents();
    await page.context().close();
  }
  expect(nomes.pt!.length).toBeGreaterThan(1);
  expect(nomes.es).toEqual(nomes.pt);
  expect(nomes.en).toEqual(nomes.pt);

  const contexto = await browser.newContext({ viewport: { width: 1248, height: 790 } });
  await contexto.addCookies([{ name: "obs-idioma-escolhido", value: "en", url: app.url("/") }]);
  const page = await contexto.newPage();
  await page.clock.install();
  let pedidos = 0;
  await page.route("**/api/runs?*", (r) => { pedidos++; return r.abort(); });
  await page.goto(app.url("/execucoes"));
  await expect.poll(() => pedidos).toBeGreaterThan(0);
  // o aviso só vem depois de 20 s sem resposta (F34, AV-2)
  await page.clock.fastForward(21_000);
  // /execucoes tem pílula: o aviso é o rótulo dela, e a faixa .stale não aparece
  await expect(page.locator(".ao-rotulo")).toHaveText("Not updating");
  await expect(page.locator(".stale")).toHaveCount(0);
  await radio(page, "es").click();
  await expect(page.locator(".ao-rotulo"), "o aviso à vista troca na hora").toHaveText("Sin actualizar");
});

test("IS-8: valor desconhecido no cookie conta como português", async ({ browser, start }) => {
  const app = await start();
  for (const valor of ["fr", "EN", "constructor", ""]) {
    const contexto = await browser.newContext({ viewport: { width: 1248, height: 790 } });
    await contexto.addCookies([{ name: "obs-idioma-escolhido", value: valor, url: app.url("/") }]);
    const page = await contexto.newPage();
    await page.goto(app.url("/ingestao"));
    await barraEm(page, "pt", `"${valor}"`);
    await contexto.close();
  }
});

test("IS-9: contraste e foco da barra nos três idiomas e nos dois temas", async ({ browser, start }) => {
  const app = await start();
  for (const colorScheme of ["light", "dark"] as const) for (const i of IDIOMAS) {
    const page = await abrirEm(browser, app.url("/ingestao"), i, { colorScheme });
    const { violations } = await new AxeBuilder({ page }).include("header.top").analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]!.html.slice(0, 80)}`), `${colorScheme} ${i}`).toEqual([]);
    await page.context().close();
  }
});

test("IS-10: trocar o idioma não recomeça a página: o que está nela continua, com o que a pessoa escolheu", async ({ browser, start }) => {
  const app = await start();
  for (const [rota, pronto] of [["/", "indicador-execucoes"], ["/execucoes", "run-nome"]] as const) {
    const page = await abrirEm(browser, app.url(rota), "pt");
    await expect(page.getByTestId(pronto).first(), `${rota}: os dados chegaram`).toHaveText(/[\d\p{L}]{2}/u);
    await expect(page.locator(".esqueleto"), `${rota}: nenhuma parte ainda carregando`).toHaveCount(0);
    const marca = () => page.evaluate(() => { const es = [...document.querySelectorAll(".shell *")] as (Element & { visto?: true })[]; const novos = es.filter((e) => !e.visto).length; es.forEach((e) => (e.visto = true)); return novos; });
    expect(await marca(), `${rota}: a página tem conteúdo`).toBeGreaterThan(5);
    await expect.poll(marca, { message: `${rota}: parou de mudar`, intervals: [700] }).toBe(0);
    // folha ao-vivo-em-todas: o aviso do Dashboard é a pílula da faixa (o LiveStatus saiu; a pílula mora na faixa desde 08f8d847)
    if (rota === "/") await expect(page.locator("[data-testid=faixa] .ao-rotulo")).toHaveText(/^Ao vivo$/);
    await radio(page, "en").click();
    await barraEm(page, "en", rota);
    if (rota === "/") await expect(page.locator("[data-testid=faixa] .ao-rotulo")).toHaveText(/^Live$/);
    expect(await marca(), `${rota}: elementos criados de novo pela troca`).toBe(0);
    await page.context().close();
  }
});

/** Conta, a cada quadro, os balões de nome à vista e guarda o maior número: pega o meio das transições, que o fim não mostra. */
const vigiaBaloes = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { pico: number; quadro: number };
    w.pico = 0;
    const olha = () => {
      const vistos = [...document.querySelectorAll<HTMLElement>(".idioma-trilho .idioma-nome")].filter((e) => getComputedStyle(e).visibility === "visible").length;
      w.pico = Math.max(w.pico, vistos);
      w.quadro = requestAnimationFrame(olha);
    };
    olha();
  });
const picoDeBaloes = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { pico: number; quadro: number };
    cancelAnimationFrame(w.quadro);
    return w.pico;
  });

test("IS-11: com o teclado em um idioma e o mouse em outro, um balão só de nome; o mouse ganha do foco", async ({ browser, start }) => {
  const app = await start();
  const page = await (await browser.newContext({ viewport: { width: 1272, height: 649 } })).newPage();
  await page.goto(app.url("/ingestao"));
  await vigiaBaloes(page);
  // um Tab entra no grupo: o foco de teclado em Português mostra o balão dele, sem o mouse por perto
  await page.locator("header.top nav .mais").focus();
  await page.keyboard.press("Tab");
  await expect(radio(page, "pt")).toBeFocused();
  await expect(nome(page, "pt"), "foco de teclado, mouse fora do seletor").toBeVisible();
  // o mouse em Espanhol: o balão é o dele, e o de Português, que tem o foco, sai
  await radio(page, "es").hover();
  await expect(nome(page, "es"), "mouse em Espanhol").toBeVisible();
  await expect(nome(page, "pt"), "o mouse ganha do foco").toBeHidden();
  // o mouse sobre a própria bandeira focada: um balão só, o dela
  await radio(page, "pt").hover();
  await expect(nome(page, "pt"), "mouse na bandeira focada").toBeVisible();
  await expect(nome(page, "es"), "mouse na bandeira focada").toBeHidden();
  // o mouse no trilho, fora das bandeiras: nenhuma está sob ele, e o foco segue mostrando o seu balão
  const trilho = (await page.locator(".idioma-trilho").boundingBox())!;
  const [px, py] = [trilho.x + 1, trilho.y + trilho.height / 2];
  await page.mouse.move(px, py);
  expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x!, y!)?.closest(".idioma-opcao"), [px, py]), "o ponto do trilho cai fora das bandeiras").toBe(false);
  await expect(nome(page, "pt"), "mouse no trilho, fora das bandeiras").toBeVisible();
  await expect(nome(page, "es"), "mouse no trilho, fora das bandeiras").toBeHidden();
  // o mouse fora do seletor: o foco de teclado continua mostrando o balão
  await page.mouse.move(0, 0);
  await expect(nome(page, "pt"), "mouse fora do seletor").toBeVisible();
  // ida e volta com o foco em Português: a troca de balão nunca deixa dois à vista
  await radio(page, "es").hover();
  await expect(nome(page, "es"), "ida para Espanhol").toBeVisible();
  await page.mouse.move(0, 0);
  await expect(nome(page, "pt"), "volta do mouse para fora").toBeVisible();
  await expect(nome(page, "es"), "volta do mouse para fora").toBeHidden();
  expect(await picoDeBaloes(page), "balões de nome à vista num mesmo quadro (o maior número visto)").toBe(1);
  await page.context().close();
});
