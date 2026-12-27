// F64 folha um-supervisor-por-vez (R-19 a R-22): a página da tarefa mostra um SUPERVISOR por vez, com seletor, lista e "Ver todos".
import type { Page } from "@playwright/test";
import { expect, node, test } from "./app";
import { abreTarefa, arvore, ESTADOS, grupo, verTodos } from "./imagem";

const [CONCLUIDO, ANDAMENTO] = [ESTADOS[0]!, ESTADOS[7]!];
const VIVO = { estado: "working", estadoAgente: ANDAMENTO };
const RAIZES = ["tree-main", "sup-main", "six-main"];

test.use({ viewport: { width: 1272, height: 649 }, deviceScaleFactor: 1.5 });

type Grupo = ReturnType<typeof grupo>;
type Mais = Record<number, Record<string, unknown>>;
const hora = (n: number) => `2026-12-22T${String(n).padStart(2, "0")}:00:00Z`;
/** `n` supervisores, do 1 (o mais antigo) ao `n` (o mais novo); `mais[i]` muda o de número i. */
const monta = (run: (id: string) => number, n: number, mais: Mais = {}): Grupo[] =>
  Array.from({ length: n }, (_, i) => grupo(i + 1, run(RAIZES[i % 3]!), { inicio: hora(i + 1), ...mais[i + 1] }));

const abre = async (page: Page, start: any, n: number, mais: Mais = {}) => {
  await arvore(page, 5, { chefe: CONCLUIDO });
  const app = await start();
  const despachos = monta(app.runId, n, mais);
  await abreTarefa(page, app, despachos);
  return { app, despachos };
};
const grupos = (page: Page) => page.getByTestId("despacho");
const seletor = (page: Page) => page.getByTestId("seletor-supervisor");
const lista = (page: Page) => page.getByTestId("lista-supervisores");
const itens = (page: Page) => page.getByTestId("supervisor-item");
/** Qual supervisor está à vista, pelo rótulo do botão de imagem dele. */
const aVista = (page: Page, n: number) => expect(page.getByTestId("baixar-imagem")).toHaveAttribute("aria-label", `Baixar imagem deste grupo: Etapa sintética ${n}`);
const rola = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
const escolhe = async (page: Page, n: number) => {
  await seletor(page).click();
  await itens(page).filter({ hasText: new RegExp(`Etapa sintética ${n}(?!\\d)`) }).click();
};

test("US-1: com vários, abre no que está trabalhando, só ele é montado, e Expandir e Recolher tudo saem", async ({ page, start }) => {
  const arvores = new Set<string>();
  page.on("request", (r) => void (/\/api\/runs\/\d+\/tree/.test(r.url()) && arvores.add(r.url())));
  await abre(page, start, 3, { 1: VIVO });
  await aVista(page, 1);
  await expect(grupos(page)).toHaveCount(1);
  await expect(page.getByTestId("graph")).toHaveCount(1);
  await expect(seletor(page)).toContainText("SUPERVISOR 1 de 3");
  await expect(seletor(page), "o botão diz só a contagem").not.toContainText("Etapa sintética");
  await expect(seletor(page)).toHaveAccessibleName(/Etapa sintética 1/);
  await expect(seletor(page)).toHaveAccessibleName(/Trocar de SUPERVISOR/);
  await expect(page.getByTestId("despacho-cabecalho")).toHaveCount(0);
  await expect(page.getByTestId("despacho-execucao")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^(Expandir|Recolher) tudo$/ })).toHaveCount(0);
  await expect(node(page, "tree-main")).toBeVisible();
  expect(arvores.size, "uma arquitetura só é buscada").toBe(1);
});

test("US-2: sem ninguém trabalhando, abre no mais novo; com um supervisor só, não há seletor", async ({ page, start }) => {
  const { app } = await abre(page, start, 3);
  await aVista(page, 3);
  await expect(seletor(page)).toContainText("3 de 3");
  await abreTarefa(page, app, monta(app.runId, 1));
  await expect(grupos(page)).toHaveCount(1);
  await expect(page.getByTestId("node").first()).toBeVisible();
  await expect(seletor(page)).toHaveCount(0);
});

test("US-3: a lista diz nome, situação, início e custo de cada um, sem campo de busca; escolher troca a arquitetura", async ({ page, start }) => {
  await abre(page, start, 3, { 1: VIVO, 2: { total: { ...grupo(2, 1).total, nanoUsd: null } } });
  await expect(lista(page)).toBeHidden();
  await seletor(page).click();
  await expect(lista(page)).toBeVisible();
  await expect(lista(page)).toHaveAttribute("popover", /.*/);
  // a mesma ordem da página: quem trabalha primeiro, depois o mais novo
  await expect(itens(page)).toHaveText([/Etapa sintética 1/, /Etapa sintética 3/, /Etapa sintética 2/]);
  await expect(itens(page).nth(0)).toContainText("Em andamento");
  await expect(itens(page).nth(0)).toContainText("início 21/12 22:00");
  await expect(itens(page).nth(0)).toContainText("≈ US$ 1,25");
  await expect(itens(page).nth(1)).toContainText("Concluído");
  await expect(itens(page).nth(2), "sem custo não vira zero").not.toContainText("US$");
  await expect(itens(page).nth(0)).toHaveAttribute("aria-current", "true");
  await expect(page.locator('[data-testid="lista-supervisores"] input')).toHaveCount(0);
  await expect(page.getByTestId("ver-todos")).toHaveText("Ver todos (3)");
  await itens(page).nth(1).click();
  await expect(lista(page)).toBeHidden();
  await expect(seletor(page)).toContainText("3 de 3");
  await expect(seletor(page)).toBeFocused();
  await aVista(page, 3);
  await expect(grupos(page)).toHaveCount(1);
});

test("US-4: pelo teclado, Enter abre, as setas andam, Enter escolhe, e Esc fecha e devolve o foco", async ({ page, start }) => {
  await abre(page, start, 3);
  await seletor(page).focus();
  await page.keyboard.press("Enter");
  await expect(lista(page)).toBeVisible();
  await expect(itens(page).nth(0), "o foco vai ao escolhido").toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(itens(page).nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(lista(page)).toBeHidden();
  await aVista(page, 2);
  await expect(seletor(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(lista(page)).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(lista(page)).toBeHidden();
  await expect(seletor(page)).toBeFocused();
  await aVista(page, 2);
});

test("US-5: ao vivo, sem escolha acompanha quem trabalha; com o painel aberto ou com escolha, não sai do lugar", async ({ page, start }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.__fontes = [];
    w.EventSource = class extends EventTarget { constructor() { super(); w.__fontes.push(this); } close() {} };
  });
  await page.clock.install();
  const { app, despachos } = await abre(page, start, 3, { 1: VIVO });
  let atuais = despachos;
  await page.route("**/api/tarefas/77", async (r) => {
    const tarefa = { numero: 77, titulo: "Canteiro novo", resumo: "", estado: "in_progress", bot: "bot-a", criadaEm: hora(0), atualizadaEm: hora(15), despachos: atuais, execucoes: atuais.flatMap((d) => d.execucoes), total: despachos[0]!.total };
    await r.fulfill({ json: { tarefa, despachos: atuais } });
  });
  let k = 0;
  const chega = async (proximos: Grupo[]) => {
    atuais = proximos;
    k += 1;
    await page.evaluate((n) => (window as any).__fontes.at(-1).dispatchEvent(Object.assign(new Event("change"), { data: JSON.stringify({ ts: `t${n}`, runIds: [1] }) })), k);
    await page.clock.runFor(11_000);
  };
  await aVista(page, 1);
  await chega(monta(app.runId, 3, { 2: VIVO }));
  await aVista(page, 2);
  // painel aberto: fica no que se está lendo
  await node(page, "sup-main").click();
  await expect(page.getByTestId("painel-agente")).toBeVisible();
  await chega(monta(app.runId, 3, { 3: VIVO }));
  await expect(seletor(page)).toContainText("2 de 3");
  await expect(page.getByTestId("painel-agente")).toBeVisible();
  // escolher outro fecha o painel, que era de quem saiu da vista
  await escolhe(page, 1);
  await expect(page.getByTestId("painel-agente")).toHaveCount(0);
  // um quarto chega com a lista aberta: entra nela, sem fechar e sem mudar o escolhido
  await seletor(page).click();
  await chega(monta(app.runId, 4, { 4: VIVO }));
  await expect(lista(page)).toBeVisible();
  await expect(itens(page)).toHaveCount(4);
  await expect(seletor(page)).toContainText("1 de 4");
  await aVista(page, 1);
});

test("US-6: Ver todos mostra um embaixo do outro e a página cresce; o seletor volta a um, e a página volta a caber", async ({ page, start }) => {
  await abre(page, start, 3);
  await expect.poll(() => rola(page)).toBeLessThanOrEqual(0);
  await escolhe(page, 2);
  await verTodos(page);
  await expect(grupos(page)).toHaveCount(3);
  await expect(page.getByTestId("despacho-cabecalho")).toHaveCount(3);
  await expect(page.getByTestId("despacho-execucao")).toHaveCount(3);
  await expect.poll(() => rola(page)).toBeGreaterThan(0);
  await expect(seletor(page)).toContainText("Todos · 3");
  await expect(seletor(page)).toHaveAccessibleName(/Mostrar um por vez/);
  await seletor(page).focus();
  await page.keyboard.press("Enter");
  await expect(lista(page)).toBeHidden();
  await expect(grupos(page)).toHaveCount(1);
  await aVista(page, 2);
  await expect.poll(() => rola(page)).toBeLessThanOrEqual(0);
});

test("US-7: com 14, a lista rola por dentro; em Ver todos abrem os 12 primeiros, e os outros só montam quando abrem", async ({ page, start }) => {
  await abre(page, start, 14);
  await seletor(page).click();
  await expect(itens(page)).toHaveCount(14);
  const caixa = (await lista(page).boundingBox())!;
  expect(caixa.height).toBeLessThanOrEqual(360.5);
  expect(caixa.width).toBeLessThanOrEqual(440.5);
  expect(await lista(page).evaluate((e) => e.scrollHeight > e.clientHeight || [...e.querySelectorAll("*")].some((x) => x.scrollHeight > x.clientHeight && getComputedStyle(x).overflowY === "auto"))).toBe(true);
  await expect(page.getByTestId("ver-todos")).toHaveText("Ver todos (14)");
  await page.getByTestId("ver-todos").click();
  await expect(grupos(page)).toHaveCount(14);
  const abertos = await page.locator('[data-testid="despacho"] > details').evaluateAll((d) => d.map((x) => (x as HTMLDetailsElement).open));
  expect(abertos).toEqual([...Array(12).fill(true), false, false]);
  await expect(page.getByTestId("graph")).toHaveCount(12);
  expect(Math.abs((await grupos(page).nth(12).boundingBox())!.height - 46), "só a faixa de 44 px (e a borda)").toBeLessThanOrEqual(2);
  await page.getByTestId("despacho-cabecalho").nth(12).click();
  await expect(page.getByTestId("graph")).toHaveCount(13);
});

// O anexo I deixa 1 px de borda e 16 px até o rodapé. A altura do topo depende da faixa compacta.
for (const [w, h] of [[1272, 649], [984, 662], [1440, 900], [1920, 1080]] as const)
  test(`US-8: a ${w} × ${h}, com cinco, a página preenche o espaço entre os números e o rodapé, e o seletor fica na linha dos números`, async ({ page, start }) => {
    await page.setViewportSize({ width: w, height: h });
    await abre(page, start, 5);
    await expect(page.getByTestId("node").first()).toBeVisible();
    const grafo = page.getByTestId("graph");
    const linhaDosNumeros = page.locator(".tarefa-faixa-linha");
    await expect.poll(async () => {
      const [caixa, linha] = await Promise.all([grafo.boundingBox(), linhaDosNumeros.boundingBox()]);
      if (!caixa || !linha) return Infinity;
      return Math.abs(caixa.y - (linha.y + linha.height) - 5);
    }, "topo da caixa após a faixa").toBeLessThanOrEqual(1);
    await expect.poll(async () => {
      const [caixa, rodape] = await Promise.all([grafo.boundingBox(), page.getByTestId("rodape").boundingBox()]);
      if (!caixa || !rodape) return Infinity;
      return Math.abs(rodape.y - (caixa.y + caixa.height) - 17);
    }, "a caixa ocupa a altura até o rodapé").toBeLessThanOrEqual(1);
    expect(await rola(page), "sem rolagem").toBeLessThanOrEqual(0);
    const rodape = (await page.getByTestId("rodape").boundingBox())!;
    expect(rodape.y + rodape.height).toBeLessThanOrEqual(h + 0.5);
    const s = (await seletor(page).boundingBox())!;
    const chips = (await page.locator(".tarefa-faixa li").last().boundingBox())!;
    const shell = (await page.locator(".shell").boundingBox())!;
    expect(s.x - (chips.x + chips.width), "depois dos números").toBeGreaterThanOrEqual(7.5);
    expect(s.x + s.width, "dentro do conteúdo").toBeLessThanOrEqual(shell.x + shell.width + 0.5);
    // as abas subiram para a linha do título (spec-na-tela): a linha do seletor é a dos números
    expect(Math.abs(s.y + s.height / 2 - (chips.y + chips.height / 2)), "mesma linha").toBeLessThanOrEqual(4);
    await expect(seletor(page)).toContainText("SUPERVISOR 5 de 5");
    await expect(seletor(page)).toHaveAccessibleName(/Etapa sintética 5/);
    await expect(seletor(page), "o nome sai do botão em qualquer largura").not.toContainText("Etapa sintética");
    expect(Math.abs(s.height - (w < 1200 || h <= 700 ? 28 : 40))).toBeLessThanOrEqual(1);
    expect(s.width).toBeGreaterThanOrEqual(95.5);
  });

test("US-9: nome de 130 letras não empurra a linha; a 1272 × 560 a página rola e a caixa fica em 377", async ({ page, start }) => {
  await abre(page, start, 5, { 5: { titulo: "Regar os canteiros da horta do bairro ".repeat(4).slice(0, 130) } });
  await expect(page.getByTestId("node").first()).toBeVisible();
  expect((await seletor(page).boundingBox())!.height).toBeLessThanOrEqual(40.5);
  expect((await page.getByTestId("tarefa-trilho").boundingBox())!.x + 175).toBeLessThanOrEqual(1272);
  await expect.poll(() => rola(page)).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1272, height: 560 });
  await expect.poll(async () => Math.round((await page.getByTestId("graph").boundingBox())!.height)).toBe(377);
  expect(await rola(page)).toBeGreaterThan(0);
});

test("US-10: até 899 px os grupos ficam um embaixo do outro, sem seletor; a 900 px o seletor aparece", async ({ page, start }) => {
  await page.setViewportSize({ width: 899, height: 800 });
  await abre(page, start, 3);
  await expect(grupos(page)).toHaveCount(3);
  await expect(page.getByTestId("despacho-cabecalho")).toHaveCount(3);
  await expect(seletor(page)).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(grupos(page)).toHaveCount(3);
  await expect(seletor(page)).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 900, height: 800 });
  await expect(seletor(page)).toBeVisible();
  await expect(grupos(page)).toHaveCount(1);
});

for (const [idioma, trocar, todos, inicio, umPorVez, todosN] of [
  ["es", "Cambiar de SUPERVISOR", "Ver todos (3)", "inicio ", "Mostrar uno a la vez", "Todos · 3"],
  ["en", "Switch SUPERVISOR", "See all (3)", "started ", "Show one at a time", "All · 3"],
] as const)
  test(`US-11: em ${idioma}, o seletor e a lista saem na língua da tela`, async ({ page, context, start }) => {
    await arvore(page, 5);
    const app = await start();
    await context.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    await abreTarefa(page, app, monta(app.runId, 3));
    await expect(seletor(page)).toHaveAccessibleName(new RegExp(trocar));
    await seletor(page).click();
    await expect(itens(page).first()).toContainText(inicio);
    await expect(page.getByTestId("ver-todos")).toHaveText(todos);
    await page.getByTestId("ver-todos").click();
    await expect(seletor(page)).toContainText(todosN);
    await expect(seletor(page)).toHaveAccessibleName(new RegExp(umPorVez));
  });

test("US-12: com o painel aberto no SUPERVISOR, ele fica no alto do desenho e a primeira fileira de workers aparece inteira na altura", async ({ page, start }) => {
  await abre(page, start, 1);
  await node(page, "tree-main").click();
  await expect(page.getByTestId("painel-agente")).toBeVisible();
  const medidas = () => page.getByTestId("graph").evaluate((g) => {
    const area = g.querySelector(".grafo-area")!.getBoundingClientRect();
    const todos = [...g.querySelectorAll('[data-testid="node"]')].map((e) => ({ id: e.getAttribute("data-external-id"), r: e.getBoundingClientRect() }));
    const chefe = todos.find((n) => n.id === "tree-main")!.r;
    const outros = todos.filter((n) => n.id !== "tree-main").map((n) => n.r);
    const fileira = outros.filter((r) => r.top - Math.min(...outros.map((o) => o.top)) < 2);
    return { alto: chefe.top - area.top, sobra: area.bottom - Math.max(...fileira.map((r) => r.bottom)), n: fileira.length };
  });
  // o enquadramento assenta depois que a coluna estreita
  await expect.poll(async () => Math.abs((await medidas()).alto - 16), "SUPERVISOR a 16 px do alto").toBeLessThanOrEqual(4);
  const m = await medidas();
  expect(m.n).toBeGreaterThan(0);
  expect(m.sobra, "primeira fileira inteira na altura").toBeGreaterThanOrEqual(-1);
});

for (const idioma of ["pt", "es", "en"] as const)
  test(`US-13 (${idioma}): na barra, o meio do texto da legenda é o mesmo do texto dos botões (1 px)`, async ({ page, context, start }) => {
    await arvore(page, 5);
    const app = await start();
    await context.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    await abreTarefa(page, app, monta(app.runId, 1));
    await expect(node(page, "tree-main")).toBeVisible();
    await expect(page.getByTestId("graph-legend")).toHaveAttribute("data-lugar", "barra");
    const meio = async (alvo: ReturnType<Page["locator"]>) => { const b = (await alvo.boundingBox())!; return b.y + b.height / 2; };
    const botao = await meio(page.getByTestId("workers-toggle"));
    for (const item of await page.getByTestId("legenda-item").all()) expect(Math.abs((await meio(item)) - botao), "mesmo meio").toBeLessThanOrEqual(1);
  });

// nome de 130 letras (inventado): a lista mostra inteiro
const LONGO = "Regar os canteiros da horta do bairro e anotar o que nasceu na semana ".repeat(2).slice(0, 130).trim();
for (const [w, h] of [[1272, 649], [984, 662]] as const)
  test(`US-14: a ${w} × ${h}, a lista acaba onde o conteúdo acaba, o nome aparece inteiro e o escolhido tem barra à esquerda`, async ({ page, start }) => {
    await page.setViewportSize({ width: w, height: h });
    await abre(page, start, 3, { 3: { titulo: LONGO } });
    await seletor(page).click();
    await expect(lista(page)).toBeVisible();
    const caixa = (await lista(page).boundingBox())!;
    const shell = (await page.locator(".shell").boundingBox())!;
    expect(Math.abs(caixa.x + caixa.width - (shell.x + shell.width)), "borda direita do conteúdo").toBeLessThanOrEqual(0.5);
    expect(Math.abs(caixa.width - 440)).toBeLessThanOrEqual(0.5);
    const nomes = await page.locator(".supervisor-item-nome").evaluateAll((els) => els.map((e) => {
      const s = getComputedStyle(e);
      return { alto: e.getBoundingClientRect().height, cortado: e.scrollWidth > e.clientWidth || e.scrollHeight > e.clientHeight || s.textOverflow === "ellipsis" || s.webkitLineClamp !== "none" };
    }));
    for (const n of nomes) {
      expect(n.cortado, "nome inteiro").toBe(false);
      expect(n.alto, "até três linhas de 18 px").toBeLessThanOrEqual(54.5);
    }
    const bordas = await itens(page).evaluateAll((els) => els.map((e) => {
      const s = getComputedStyle(e);
      return { atual: e.getAttribute("aria-current") === "true", larguras: [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth].join(" ") };
    }));
    expect(bordas.filter((b) => b.atual).map((b) => b.larguras)).toEqual(["1px 1px 1px 3px"]);
    expect(bordas.filter((b) => !b.atual).map((b) => b.larguras)).toEqual(["1px 1px 1px 1px", "1px 1px 1px 1px"]);
  });

// 65 letras (inventado), o tamanho do título que quebrava
const TITULO_65 = "Canteiros: regas juntas, nenhum vaso solto e o adubo certo na vez";
for (const [w, h, letra] of [[1272, 649, 22], [984, 662, 18]] as const)
  test(`US-15: a ${w} × ${h}, o título de 65 letras tem ${letra} px, cabe numa linha e a página não rola`, async ({ page, start }) => {
    await page.setViewportSize({ width: w, height: h });
    const { app, despachos } = await abre(page, start, 5);
    const tarefa = { numero: 77, titulo: TITULO_65, resumo: "", estado: "planned", bot: "bot-inventado-da-horta", criadaEm: hora(0), atualizadaEm: hora(15), despachos, execucoes: despachos.flatMap((d) => d.execucoes), total: despachos[0]!.total };
    await page.route("**/api/tarefas/77", (r) => r.fulfill({ json: { tarefa, despachos } }));
    await page.goto(app.url("/tarefas/77?aba=arquitetura"));
    await expect(page.getByTestId("node").first()).toBeVisible();
    const titulo = page.locator(".tarefa-topo h1");
    await expect(titulo).toHaveText(TITULO_65);
    expect(await titulo.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBe(letra);
    expect(Math.abs((await titulo.boundingBox())!.height - 28), "uma linha").toBeLessThanOrEqual(0.5);
    await expect.poll(() => rola(page)).toBeLessThanOrEqual(0);
  });

test("US-16: a 984 × 662, com os números largos, o texto cabe dentro do botão e a página não rola", async ({ page, start }) => {
  await page.setViewportSize({ width: 984, height: 662 });
  const { app, despachos } = await abre(page, start, 6);
  const total = { ...despachos[0]!.total, nanoUsd: 122_510_000_000 };
  await abreTarefa(page, app, despachos, { bot: "bot-inventado-da-horta-do-bairro", total });
  await expect(page.getByTestId("node").first()).toBeVisible();
  const botao = seletor(page);
  expect(await botao.evaluate((e) => e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight), "texto dentro do botão").toBe(true);
  const s = (await botao.boundingBox())!;
  const shell = (await page.locator(".shell").boundingBox())!;
  expect(s.x + s.width, "dentro do conteúdo").toBeLessThanOrEqual(shell.x + shell.width + 0.5);
  await expect.poll(() => rola(page)).toBeLessThanOrEqual(0);
});
