// F19 operacoes-acabamento: o card "Últimas operações" com o desenho da amostra que o dono viu. Tudo aqui é medido na tela. Dados fictícios.
import type { Locator, Page } from "@playwright/test";
import { type App, expect, test } from "./app";

const card = (page: Page) => page.getByTestId("finops-operacoes");
const linhas = (page: Page) => card(page).locator("tbody tr");
const lista = (page: Page, nome: string) => card(page).getByRole("combobox", { name: nome });
const busca = (page: Page) => card(page).getByPlaceholder("título ou projeto");
const botao = (page: Page, nome: string | RegExp) => card(page).getByRole("button", { name: nome, exact: typeof nome === "string" });
const conta = (page: Page) => card(page).getByTestId("operacoes-soma");
const LISTAS = ["Ordem", "Factory", "Projeto", "Papel", "Modelo", "Cobrança"];
const COMPRIDO = "um-projeto-de-nome-bem-comprido-que-nao-cabe-na-coluna-nem-no-celular";

/** Uma por minuto; a cada três, outro projeto, outro papel, outro modelo e outra cobrança: os sete filtros aparecem. */
/** `curtas`: nomes que cabem numa linha, para as medidas de altura (o nome comprido agora quebra). */
const op = (i: number, curtas = false) => ({
  id: 9000 + i, agente: `agente-${i}`, titulo: curtas || i % 2 ? `Tarefa ${i}` : `Tarefa ${i} com um título longo, daqueles que descrevem o pedido inteiro e nunca cabem na coluna de uma tabela`,
  quando: new Date(Date.UTC(2026, 11, 10, 15, 0) - i * 60_000).toISOString(), factory: i % 2 ? "aurora" : "basalto", projeto: i % 3 ? "loja" : curtas ? "horta" : COMPRIDO, papel: i % 3 ? "worker" : "juiz",
  modelos: [i % 3 ? "claude-haiku-5-5" : "gpt-6.3-astra"], cobranca: i % 3 ? "subscription" : "api", tokens: 1_234_567 * i, nanoUsd: 1_234.5e9 * i, missing: 0, calls: 2,
});
async function abre(page: Page, app: App, quantas: number, [width, height, colorScheme]: readonly [number, number, "dark" | "light"], curtas = false) {
  const ops = Array.from({ length: quantas }, (_, i) => op(i + 1, curtas));
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ colorScheme });
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.route(/\/api\/finops\?/, async (route) => {
    if (new URL(route.request().url()).searchParams.get("more") === "operacoes") return route.fulfill({ json: { rows: ops } }).catch(() => {});
    const body = await (await route.fetch()).json();
    body.total = { ...body.total, nanoUsd: ops.reduce((s, o) => s + o.nanoUsd, 0), missing: 0, calls: quantas, agents: quantas };
    await route.fulfill({ json: body }).catch(() => {});
  });
  await page.goto(app.url("/finops"));
  await expect(linhas(page)).toHaveCount(Math.min(10, quantas));
  await page.evaluate(() => document.fonts.ready);
}
const LARGAS = [[1248, 790, "dark"], [984, 662, "light"]] as const;
const CELULAR = [390, 780, "dark"] as const;

const caixa = (l: Locator) => l.evaluate((e) => { const { left, right, top, bottom, height } = e.getBoundingClientRect(); return { left, right, top, bottom, height, meio: (top + bottom) / 2 }; });
/** A caixa do texto que o elemento tem direto nele, seja o rótulo solto ou em volta do campo. */
const texto = (l: Locator) => l.evaluate((e) => { const r = document.createRange(); r.selectNodeContents([...e.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())!); const b = r.getBoundingClientRect(); return { left: b.left, top: b.top, bottom: b.bottom, linhas: new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size }; });
/** O lado de dentro do card: 1 px de borda e 16 px de respiro. */
const dentro = async (page: Page) => { const c = await caixa(card(page)); return { left: c.left + 17, right: c.right - 17, top: c.top }; };
/** Cada campo com o seu rótulo, na ordem da tela. */
const campos = async (page: Page) => {
  const pares: [string, Locator][] = [["Buscar", busca(page)], ...LISTAS.map((n): [string, Locator] => [n, lista(page, n)])];
  return Promise.all(pares.map(async ([nome, campo]) => ({ nome, rotulo: await texto(card(page).locator("label").filter({ hasText: new RegExp(`^\\s*${nome}`) })), campo: await caixa(campo) })));
};
const perto = (a: number, b: number, oque: string, folga = 1) => expect(Math.abs(a - b), `${oque}: ${a} e ${b}`).toBeLessThanOrEqual(folga);

test("OA-1: cada filtro tem o rótulo em cima, numa linha só; a 1272 os sete campos dividem a largura numa fileira, e de 900 a 1099 são quatro por linha", async ({ page, start }) => {
  const app = await start();
  for (const [tela, porLinha] of [[[1272, 649, "dark"], 7], [[984, 662, "light"], 4]] as const) {
    await abre(page, app, 60, tela);
    const [cs, d] = [await campos(page), await dentro(page)];
    expect(cs, `${tela[0]}: sete campos`).toHaveLength(7);
    for (const { nome, rotulo, campo } of cs) {
      const onde = `${tela[0]} ${nome}`;
      expect(rotulo.linhas, `${onde}: o rótulo não quebra`).toBe(1);
      expect(rotulo.bottom, `${onde}: o rótulo fica em cima`).toBeLessThanOrEqual(campo.top);
      expect(campo.top - rotulo.bottom, `${onde}: colado ao campo`).toBeLessThanOrEqual(8);
      perto(rotulo.left, campo.left, `${onde}: alinhados à esquerda`);
    }
    // a primeira fileira: os primeiros `porLinha`, e a segunda (se houver) começa embaixo dela
    cs.slice(0, porLinha).forEach(({ nome, campo }) => perto(campo.top, cs[0]!.campo.top, `${tela[0]} ${nome}: na primeira fileira`));
    if (porLinha < 7) {
      expect(cs[porLinha]!.campo.top, `${tela[0]}: a segunda fileira fica embaixo`).toBeGreaterThan(cs[0]!.campo.bottom);
      cs.slice(porLinha).forEach(({ nome, campo }) => perto(campo.top, cs[porLinha]!.campo.top, `${tela[0]} ${nome}: na segunda fileira`));
    }
    perto(cs[0]!.campo.left, d.left, `${tela[0]}: o primeiro campo começa na beirada`);
    perto(cs[porLinha - 1]!.campo.right, d.right, `${tela[0]}: o último da fileira termina na beirada`);
  }
});

test("OA-2: linhas de 37 px, separadas só por linhas horizontais, e o nome sublinhado só ao passar o mouse ou focar", async ({ page, start }) => {
  const app = await start();
  for (const tela of LARGAS) {
    await abre(page, app, 60, tela, true);
    const alturas = await linhas(page).evaluateAll((l) => l.map((e) => e.getBoundingClientRect().height));
    for (const h of alturas) perto(h, 37, `${tela[0]}: altura da linha`, 0.5);
    const bordas = await card(page).locator("th, td").evaluateAll((l) => [...new Set(l.map((e) => { const c = getComputedStyle(e); return [c.borderTopWidth, c.borderRightWidth, c.borderBottomWidth, c.borderLeftWidth].join(" "); }))]);
    expect(bordas, `${tela[0]}: só a borda de baixo`).toEqual(["0px 0px 1px 0px"]);
    const nome = linhas(page).first().getByRole("link");
    await expect(nome, `${tela[0]}: peso da letra`).toHaveCSS("font-weight", "400");
    await page.mouse.move(0, 0);
    await expect(nome).toHaveCSS("text-decoration-line", "none");
    await nome.hover();
    await expect(nome).toHaveCSS("text-decoration-line", "underline");
    await page.mouse.move(0, 0);
    await nome.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    await expect(nome).toBeFocused();
    await expect(nome).toHaveCSS("text-decoration-line", "underline");
  }
});

test("OA-3: a conta à esquerda e os botões à direita, na mesma linha, também em Ver tudo", async ({ page, start }) => {
  const app = await start();
  for (const tela of LARGAS) {
    await abre(page, app, 60, tela);
    const confere = async (ultimo: string | RegExp) => {
      const [c, b, d] = [await caixa(conta(page)), await caixa(botao(page, ultimo)), await dentro(page)];
      perto(c.meio, b.meio, `${tela[0]} ${ultimo}: mesma linha`);
      perto(c.left, d.left, `${tela[0]}: a conta à esquerda`);
      perto(b.right, d.right, `${tela[0]} ${ultimo}: à direita`);
      expect(b.top - (await caixa(linhas(page).last())).bottom, `${tela[0]}: embaixo da lista`).toBeGreaterThanOrEqual(8);
    };
    await confere("Ver tudo (60)");
    await botao(page, "Ver tudo (60)").click();
    await expect(linhas(page)).toHaveCount(50);
    await confere("Próxima");
  }
});

test("OA-4: Próxima e Anterior levam ao começo da lista", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, 120, LARGAS[0]);
  await botao(page, "Ver tudo (120)").click();
  for (const [nome, de] of [["Próxima", "51–100 de 120"], ["Anterior", "1–50 de 120"]] as const) {
    await botao(page, nome).scrollIntoViewIfNeeded();
    expect((await caixa(card(page))).top, "o botão fica lá embaixo").toBeLessThan(-500);
    await botao(page, nome).click();
    await expect(conta(page)).toContainText(de);
    await expect.poll(async () => { const { top } = await caixa(card(page)); return top >= 0 && top <= 60; }, { message: `${nome}: o começo do card volta à vista` }).toBe(true);
  }
});

test("OA-5: só aparece botão que faz alguma coisa, e o foco nunca se perde", async ({ page, start }) => {
  const app = await start();
  const quantas = card(page).getByTestId("operacoes-quantas");
  await abre(page, app, 8, LARGAS[0]);
  await expect(conta(page)).toContainText("8 de 8");
  await expect(quantas).toHaveCount(0);
  await expect(botao(page, /^Ver tudo/)).toHaveCount(0);
  await abre(page, app, 12, LARGAS[0]);
  await expect(quantas.getByRole("button")).toHaveText(["10", "25", "Ver tudo (12)"]);
  await botao(page, "25").click();
  await expect(linhas(page)).toHaveCount(12);
  await expect(quantas.getByRole("button")).toHaveText(["10", "25"]);
  // sai de "Ver tudo" com um filtro que já cabe em 25: não há "Ver tudo" para receber o foco
  await abre(page, app, 60, LARGAS[0]);
  await botao(page, "25").click();
  await botao(page, "Ver tudo (60)").click();
  await lista(page, "Papel").selectOption("juiz");
  await expect(conta(page)).toContainText("1–20 de 20");
  await botao(page, /^← Voltar/).click();
  await expect(linhas(page)).toHaveCount(20);
  await expect(busca(page)).toBeFocused();
  // na última página "Próxima" se desliga, e na primeira, "Anterior": o foco passa à outra
  await botao(page, "Limpar filtros").click();
  await botao(page, "Ver tudo (60)").click();
  for (const [usado, outro, de] of [["Próxima", "Anterior", "51–60 de 60"], ["Anterior", "Próxima", "1–50 de 60"]] as const) {
    await botao(page, usado).focus();
    await page.keyboard.press("Enter");
    await expect(conta(page)).toContainText(de);
    await expect(botao(page, usado)).toBeDisabled();
    await expect(botao(page, outro)).toBeFocused();
  }
});

test("OA-6: no celular, os filtros vão dois a dois e cada operação ocupa duas linhas: o nome com o valor, e os detalhes numa linha só", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, 60, CELULAR, true);
  const [cs, d] = [await campos(page), await dentro(page)];
  for (const { nome, rotulo, campo } of cs) {
    expect(rotulo.linhas, `${nome}: o rótulo não quebra`).toBe(1);
    expect(rotulo.bottom, `${nome}: o rótulo fica em cima`).toBeLessThanOrEqual(campo.top);
    expect(campo.height, `${nome}: alvo de 44 px`).toBeGreaterThanOrEqual(44);
  }
  // a busca ocupa a linha inteira; os seis filtros vêm em três pares de mesma largura
  perto(cs[0]!.campo.left, d.left, "Buscar: na beirada esquerda");
  perto(cs[0]!.campo.right, d.right, "Buscar: na beirada direita");
  expect(cs[1]!.campo.top, "Ordem: embaixo da busca").toBeGreaterThan(cs[0]!.campo.bottom);
  for (const [a, b] of [[1, 2], [3, 4], [5, 6]] as const) {
    perto(cs[a]!.campo.top, cs[b]!.campo.top, `${cs[a]!.nome} e ${cs[b]!.nome}: na mesma fileira`);
    perto(cs[a]!.campo.left, d.left, `${cs[a]!.nome}: na beirada esquerda`);
    perto(cs[b]!.campo.right, d.right, `${cs[b]!.nome}: na beirada direita`);
    perto(cs[a]!.campo.right - cs[a]!.campo.left, cs[b]!.campo.right - cs[b]!.campo.left, `${cs[a]!.nome} e ${cs[b]!.nome}: da mesma largura`);
  }
  for (const n of [0, 1, 2]) {
    const linha = linhas(page).nth(n);
    const [nome, valor, detalhe] = [await caixa(linha.getByRole("link")), await caixa(linha.getByRole("button", { name: /US\$/ })), linha.locator(".detalhe")];
    perto((await caixa(linha)).height, 65, `linha ${n}: altura`);
    perto(nome.meio, valor.meio, `linha ${n}: o valor ao lado do nome`);
    const partes = await detalhe.evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); return { topos: new Set([...r.getClientRects()].filter((c) => c.width > 0).map((c) => Math.round((c.top + c.bottom) / 2))).size, texto: (e as HTMLElement).innerText.replace(/\s+/g, " ").trim() }; });
    expect(partes.topos, `linha ${n}: os detalhes numa linha só: ${partes.texto}`).toBe(1);
    const tokens = await caixa(detalhe.getByRole("button"));
    expect(tokens.right, `linha ${n}: os tokens não são cortados`).toBeLessThanOrEqual(d.right);
    expect(tokens.top, `linha ${n}: embaixo do nome`).toBeGreaterThanOrEqual(nome.meio);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "a página não rola para o lado").toBe(true);
});
