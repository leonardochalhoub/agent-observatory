// F71 desenho-em-cada-tela (folha 4): legenda, cartões por fileira, lado e fim da lista, folha e barra do celular. Dados inventados (Loja Aurora).
import type { Page, Locator } from "@playwright/test";
import type { App } from "./app";
import { expect, node, test } from "./app";
import { abreTarefa, grupo } from "./imagem";

const SUBSTITUIDA = "a tentativa foi substituída por outra";
/** n tentativas: as n-1 primeiras trocadas e a última em andamento. */
const tentativas = (n: number) => Array.from({ length: n }, (_, i) => ({ i, ultima: i === n - 1 }));
// 16 trabalhos. O 1º tem 5 tentativas, o 3º e o 4º têm 12 (11 linhas de 44 px = 484, mais que a área: a lista rola), os outros 13 têm uma.
// ids em sequência a partir de 6000: 1º x6000 (6000-6004), 2º x6005, 3º x6006 (6006-6017), 4º x6018 (6018-6029), depois x6030 a x6041
const QUANTAS = [5, 1, 12, 12, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];

/** Um supervisor e, por trabalho, uma linha por tentativa. */
function cena(page: Page, runId: number) {
  return page.route(`**/api/runs/${runId}/tree`, async (route) => {
    const tree = await (await route.fetch()).json();
    const boss = tree.nodes.find((n: any) => n.id === tree.root);
    const estado = (codigo: string, texto: string, motivo: string | null) => ({ codigo, texto, motivo, prova: "registro de teste" });
    const nodes: any[] = [{ ...boss, model: "claude-sonnet-5-6", effort: "low", estado: estado("andamento", "Em andamento", null) }];
    const edges: any[] = [];
    let id = 6000;
    QUANTAS.forEach((quantas, w) => {
      for (const { i, ultima } of tentativas(quantas)) {
        const hora = `2026-12-22T12:${String(i * 4).padStart(2, "0")}`;
        nodes.push({
          ...boss, id, externalId: `x${id}`, name: `Vitrine ${w + 1} da Loja Aurora`, papel: "worker", role: null, hasChildren: false, judgment: null,
          cwd: null, taskId: null, model: "claude-haiku-5-5", effort: "low", especialista: "especialista-telas", catalogo: null,
          status: ultima ? "running" : "done",
          estado: ultima ? estado("andamento", "Em andamento", null) : estado("falhou", "Com erro", SUBSTITUIDA),
          own: { ...boss.own, startedAt: `${hora}:00Z`, endedAt: ultima ? null : `${hora}:30Z`, nanoUsd: 1_000_000, missing: 0 },
        });
        edges.push({ from: tree.root, to: id, kind: "spawn" }, { from: id, to: tree.root, kind: "retorno" });
        id++;
      }
    });
    await route.fulfill({ json: { ...tree, nodes, edges } });
  });
}

/** O desenho pode já vir aberto: só clica se o botão disser que está fechado. */
async function abreDesenho(page: Page) {
  const botao = page.locator(".abrir-grafo");
  await expect(async () => {
    if ((await botao.getAttribute("aria-expanded")) === "false") await botao.click();
    await expect(page.locator(".graph")).toBeVisible({ timeout: 2000 });
  }).toPass();
}

/** A página da tarefa com os 16 WORKERS. Abaixo de 900 px o desenho abre pelo botão. */
async function abre(page: Page, app: App, w: number, h: number, idioma?: string) {
  await page.setViewportSize({ width: w, height: h });
  if (idioma) await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: new URL("/", app.url("/")).href }]);
  await cena(page, app.runId("tree-main"));
  await abreTarefa(page, app, [grupo(1, app.runId("tree-main"))]);
  if (w < 900) await abreDesenho(page);
  await expect(node(page, "tree-main")).toBeVisible();
  // 1 supervisor + 16 trabalhos
  await expect(page.locator(".react-flow__node")).toHaveCount(17);
}
const caixa = async (alvo: Locator) => (await alvo.boundingBox())!;
const no = (page: Page, id: string) => page.locator(".react-flow__node").filter({ has: node(page, id) });
const faixa = (page: Page, id: string) => node(page, id).getByTestId("tentativas-faixa");
const rolaPagina = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);

/** Cada botão visível da barra está inteiro dentro dela e é o que o ponteiro acerta nos cantos e no centro. */
const botoesCobertos = (page: Page) =>
  page.locator(".graph-bar").evaluate((barra) => {
    const b = barra.getBoundingClientRect();
    return [...barra.querySelectorAll("button")]
      .filter((e) => e.getClientRects().length)
      .filter((e) => {
        const r = e.getBoundingClientRect();
        const dentro = r.left >= b.left - 0.5 && r.right <= b.right + 0.5 && r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5;
        const pontos = [[r.left + 3, r.top + 3], [r.right - 3, r.top + 3], [r.left + 3, r.bottom - 3], [r.right - 3, r.bottom - 3], [r.left + r.width / 2, r.top + r.height / 2]];
        return !dentro || pontos.some(([x, y]) => !e.contains(document.elementFromPoint(x!, y!)));
      })
      .map((e) => e.textContent || e.getAttribute("aria-label"));
  });

test("A-11: 1272 × 649, 16 WORKERS: com o painel aberto nenhum botão da barra fica coberto; fechado, a legenda volta à barra", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, 1272, 649);
  const legenda = page.getByTestId("graph-legend");
  await expect(legenda).toHaveAttribute("data-lugar", "barra");
  await node(page, "tree-main").click();
  await expect(page.getByTestId("agent-card")).toBeVisible();
  await expect(legenda).not.toHaveAttribute("data-lugar", "barra");
  await expect.poll(() => botoesCobertos(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("agent-card")).toBeHidden();
  await expect(legenda).toHaveAttribute("data-lugar", "barra");
  await expect.poll(() => botoesCobertos(page)).toEqual([]);
});

// por fileira: a conta está no teste de unidade (900→4, 984→5, 1200 e 1272→6)
for (const [w, h, porFileira] of [[900, 662, 4], [984, 662, 5], [1200, 800, 6], [1272, 649, 6]] as const)
  test(`A-12: ${w} × ${h}: ${porFileira} por fileira e nenhum cartão cortado dos lados`, async ({ page, start }) => {
    const app = await start();
    await abre(page, app, w, h);
    const mede = async () => {
      const a = await caixa(page.locator(".grafo-area"));
      const r = await page.locator(".react-flow__node").evaluateAll((ns) => ns.map((n) => n.getBoundingClientRect().toJSON()));
      const topos = [...new Set(r.map((b) => Math.round(b.y)))].sort((x, y) => x - y);
      return { naFileira: r.filter((b) => Math.round(b.y) === topos[1]).length, cortados: r.filter((b) => b.x < a.x || b.x + b.width > a.x + a.width).length };
    };
    await expect.poll(mede).toEqual({ naFileira: porFileira, cortados: 0 });
  });

test("A-12b: abrir o painel não muda os cartões de lugar (a conta usa a janela, não a caixa)", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, 1272, 649);
  const lugares = () => page.locator(".react-flow__node").evaluateAll((ns) => ns.map((n) => (n as HTMLElement).style.transform));
  const antes = await lugares();
  await node(page, "tree-main").click();
  await expect(page.getByTestId("agent-card")).toBeVisible();
  expect(await lugares()).toEqual(antes);
});

for (const [w, h] of [[1272, 649], [984, 662]] as const)
  test(`A-12c: ${w} × ${h}: a página da tarefa não rola, com a lista fechada e aberta`, async ({ page, start }) => {
    const app = await start();
    await abre(page, app, w, h);
    await expect.poll(() => rolaPagina(page)).toBeLessThanOrEqual(0);
    await faixa(page, "x6000").click();
    await expect(page.getByTestId("tentativas-lista")).toBeVisible();
    await expect.poll(() => rolaPagina(page)).toBeLessThanOrEqual(0);
  });

test("A-13: 1272 × 649: a lista do 3º cartão abre à esquerda com o SUPERVISOR inteiro; a do 4º, à direita; o texto se apaga só enquanto há linha embaixo", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, 1272, 649);
  const lista = page.getByTestId("tentativas-lista");
  const itens = lista.locator(".tent-itens");
  const mascara = () => itens.evaluate((e) => getComputedStyle(e).maskImage);
  const chefe = await caixa(no(page, "tree-main"));
  for (const [id, lado] of [["x6006", "esquerda"], ["x6018", "direita"]] as const) {
    await faixa(page, id).click();
    await expect(lista).toBeVisible();
    await expect(lista).toHaveAttribute("data-lado", lado);
    const l = await caixa(lista);
    const cobre = l.x < chefe.x + chefe.width && l.x + l.width > chefe.x && l.y < chefe.y + chefe.height && l.y + l.height > chefe.y;
    expect(cobre, `${id}: a lista não cobre o SUPERVISOR`).toBe(false);
    // 11 linhas não cabem: há resto, e o texto se apaga nos últimos 32 px
    await expect(lista).toHaveAttribute("data-resta", "");
    expect(await mascara()).toContain("32px");
    await itens.evaluate((e) => e.scrollTo(0, e.scrollHeight));
    await expect(lista).not.toHaveAttribute("data-resta", "");
    expect(await mascara()).toBe("none");
    await page.keyboard.press("Escape");
    await expect(faixa(page, id)).toHaveAttribute("aria-expanded", "false");
  }
  // Tab por todas as linhas e links (11 × 2 = 22 paradas): o focado nunca fica no trecho apagado
  await faixa(page, "x6006").click();
  await expect(lista.locator(".tent-linha").first()).toBeFocused();
  for (let i = 1; i < 22; i++) {
    await page.keyboard.press("Tab");
    await expect
      .poll(() => itens.evaluate((e) => {
        const apagado = e.closest(".tent-lista")!.hasAttribute("data-resta") ? 32 : 0;
        return document.activeElement!.getBoundingClientRect().bottom - (e.getBoundingClientRect().bottom - apagado);
      }), `parada ${i}`)
      .toBeLessThanOrEqual(1);
  }
});

test("A-14: 390 px: a lista de quatro linhas tem a altura delas; Fechar, Esc e um toque fora a fecham e o foco volta", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, 390, 844);
  const lista = page.getByTestId("tentativas-lista");
  const f = faixa(page, "x6000");
  const abreLista = async () => {
    await expect(f).toHaveAttribute("aria-expanded", "false");
    await f.click();
    await expect(lista).toBeVisible();
  };
  await abreLista();
  // 5 tentativas: 4 anteriores
  await expect(lista.getByTestId("tentativas-linha")).toHaveCount(4);
  const sobra = await lista.evaluate((e) => e.clientHeight - [...e.querySelectorAll<HTMLElement>(":scope > .tent-topo, :scope > .tent-itens, :scope > .tent-total")].reduce((s, x) => s + x.offsetHeight, 0));
  expect(Math.abs(sobra), "sem vazio").toBeLessThanOrEqual(1);
  expect((await caixa(lista)).height).toBeLessThanOrEqual(844 * 0.85);
  const fechar = lista.getByRole("button", { name: "Fechar", exact: true });
  const b = await caixa(fechar);
  expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
  for (const fecha of [() => fechar.click(), () => page.keyboard.press("Escape"), () => page.mouse.click(195, 20)]) {
    await fecha();
    await expect(lista).toBeHidden();
    await expect(f).toBeFocused();
    await abreLista();
  }
});

const OUTROS = ["Centralizar tudo", "Ir ao supervisor"];
for (const w of [360, 390])
  test(`A-15: ${w} px: a barra em uma linha, "Mais" abre e fecha os outros quatro, todos com 44 px, sem rolagem lateral`, async ({ page, start }) => {
    const app = await start();
    await abre(page, app, w, 844);
    const barra = page.locator(".graph-bar");
    const botao = (nome: string) => (nome === "Mais" ? barra.locator(".barra-mais") : barra.getByRole("button", { name: nome, exact: true }));
    const primeiros = ["Aproximar", "Afastar", "Pausar movimento", "Mais"];
    const resto = [botao(OUTROS[0]!), botao(OUTROS[1]!), page.getByTestId("workers-toggle"), page.getByTestId("baixar-imagem")];
    const linha = await Promise.all(primeiros.map((n) => caixa(botao(n))));
    for (const c of linha) expect(Math.abs(c.y - linha[0]!.y), "uma linha").toBeLessThanOrEqual(1);
    for (const r of resto) await expect(r).toBeHidden();
    await botao("Mais").click();
    await expect(botao("Mais")).toHaveAttribute("aria-expanded", "true");
    for (const r of [...primeiros.map(botao), ...resto]) {
      await expect(r).toBeVisible();
      const c = await caixa(r);
      expect(Math.min(c.width, c.height)).toBeGreaterThanOrEqual(44);
    }
    await botao("Mais").click();
    await expect(botao("Mais")).toHaveAttribute("aria-expanded", "false");
    for (const r of resto) await expect(r).toBeHidden();
    // "Abrir o grafo" é o cabeçalho do quadro: sem borda própria, e o desenho só tem a de cima
    const bordas = (s: string) => page.locator(s).first().evaluate((e) => { const c = getComputedStyle(e); return [c.borderTopWidth, c.borderLeftWidth, c.borderRightWidth, c.borderBottomWidth]; });
    expect(await bordas(".despacho-corpo > .abrir-grafo")).toEqual(["0px", "0px", "0px", "0px"]);
    expect(await bordas(".despacho-corpo .graph")).toEqual(["1px", "0px", "0px", "0px"]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(barra.locator(".graph-dica")).toHaveText("Arraste o desenho para ver o resto.");
  });

for (const [idioma, mais, dica] of [["es", "Más", "Arrastra el dibujo para ver el resto."], ["en", "More", "Drag the diagram to see the rest."]] as const)
  test(`A-15 (${idioma}): a dica e o "Mais" no idioma`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: new URL("/", app.url("/")).href }]);
    await cena(page, app.runId("tree-main"));
    await abreTarefa(page, app, [grupo(1, app.runId("tree-main"))]);
    await abreDesenho(page);
    await expect(page.locator(".graph-dica")).toHaveText(dica);
    await expect(page.locator(".barra-mais")).toHaveText(mais);
  });

for (const [w, h] of [[984, 662], [1272, 649]] as const)
  test(`A-15b: ${w} × ${h}: a barra fica como está, sem "Mais" e sem a dica`, async ({ page, start }) => {
    const app = await start();
    await abre(page, app, w, h);
    await expect(page.locator(".barra-mais")).toBeHidden();
    await expect(page.locator(".graph-dica")).toBeHidden();
    for (const nome of OUTROS) await expect(page.getByRole("button", { name: nome, exact: true })).toBeVisible();
  });
