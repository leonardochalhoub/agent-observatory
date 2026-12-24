// F58 desempenho-causas: as visões Causas e Lições de /desempenho, com a cena inventada.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { cena, ESTIMADA_DEPOIS, resposta, VAZIA } from "./desempenho-causas-cena";

test.describe.configure({ timeout: 90_000 });
const olha = expect.configure({ timeout: 15_000 });

const visao = (page: Page, v: string) => page.getByTestId(`visao-${v}`);
const causa = (page: Page, c: string) => page.locator(`tr[data-causa="${c}"]`);
const lista = (page: Page, c: string) => page.locator(`tr[data-detalhe="${c}"] li`);
const botao = (page: Page, c: string) => causa(page, c).getByRole("button");
const largura = async (page: Page, seletor: string) => (await page.locator(seletor).first().boundingBox())!.width;
const semRolagem = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const cor = (page: Page, seletor: string) => page.locator(seletor).first().evaluate((e) => getComputedStyle(e).backgroundColor);
const apertada = async (page: Page, v: string) => {
  for (const x of ["tarefas", "causas", "licoes"]) await olha(visao(page, x)).toHaveAttribute("aria-pressed", String(x === v));
};

test("DC-1: o grupo de botões troca a visão pelo endereço; voltar e avançar funcionam", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/desempenho?visao=outra&periodo=mes"));
  await olha(visao(page, "causas")).toHaveText("Causas4");
  await apertada(page, "tarefas");
  await olha(visao(page, "tarefas")).toHaveText("Tarefas4");
  await olha(visao(page, "licoes")).toHaveText("Lições4");
  await olha(page.locator(".dc-causas, .dc-licoes")).toHaveCount(0);
  const b = (await visao(page, "causas").boundingBox())!;
  expect(Math.round(b.height)).toBe(30);
  expect(await visao(page, "causas").evaluate((e) => [getComputedStyle(e).letterSpacing, getComputedStyle(e).textRendering])).toEqual(["normal", "auto"]);
  await visao(page, "causas").click();
  await olha(page).toHaveURL(/[?&]visao=causas/);
  await olha(page).toHaveURL(/periodo=mes/);
  await olha(page.locator(".dc-causas")).toHaveCount(1);
  await visao(page, "licoes").click();
  await olha(page.locator(".dc-licoes")).toHaveCount(1);
  await olha(page.locator(".dc-causas")).toHaveCount(0);
  await page.goBack();
  await olha(page.locator(".dc-causas")).toHaveCount(1);
  await apertada(page, "causas");
  await page.goForward();
  await olha(page.locator(".dc-licoes")).toHaveCount(1);
  await apertada(page, "licoes");
  // clicar na visão atual não empilha histórico: um voltar basta
  await visao(page, "licoes").click();
  await page.goBack();
  await olha(page.locator(".dc-causas")).toHaveCount(1);
});

test("DC-2: Causas: barras desde zero, a linha abre as tarefas, o cartão abre a causa dele, a tarefa leva à linha aberta", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/desempenho?visao=causas&periodo=mes"));
  const linhas = page.locator("tr[data-causa]");
  await olha(linhas).toHaveCount(4);
  expect(await linhas.evaluateAll((es) => es.map((e) => e.getAttribute("data-causa")))).toEqual(["vaga", "escopo", "testes", "nada"]);
  await olha(page.locator(".desempenho-caixa h2")).toHaveText("Por que demorou");
  await olha(page.locator(".dc-causas th")).toHaveText(["Causa", "Tarefas", "Tempo perdido", "Parte", "Exemplo", "Detalhes"]);
  await olha(page.locator("tr[data-causa] td.k-qtas")).toHaveText(["3", "1", "2", "2"]);
  await olha(page.locator("tr[data-causa] td.k-parte")).toHaveText(["44%", "31%", "20%", "5%"]);
  await olha(page.locator("tr[data-causa] td.k-tempo b")).toHaveText(["2 h 07", "1 h 28", "58 min", "13 min"]);
  await olha(causa(page, "testes").locator(".k-nome")).toHaveText("Testes demaisRepetidos sem nada mudar, ou longos demais para o pedido.");
  await olha(causa(page, "nada").locator(".k-nome")).toHaveText("Sem explicaçãoMinutos sem registro.");
  await olha(causa(page, "vaga").locator(".k-ex")).toHaveText("312Trocar o texto do botão de compra");

  // a barra começa em zero: a largura é minutos sobre o maior
  const trilha = await largura(page, 'tr[data-causa="vaga"] .desempenho-proporcao');
  for (const [c, min] of [["vaga", 127], ["escopo", 88], ["testes", 58], ["nada", 13]] as const) {
    const t = (await causa(page, c).locator(".desempenho-proporcao").boundingBox())!;
    const i = (await causa(page, c).locator(".desempenho-proporcao i").boundingBox())!;
    expect(Math.abs(i.x - t.x), c).toBeLessThan(0.5);
    expect(Math.abs(i.width / t.width - min / 127), c).toBeLessThan(0.01);
    expect(Math.abs(t.width - trilha), "a mesma escala em todas").toBeLessThan(1);
    expect(Math.round(t.height)).toBe(8);
  }
  expect(await cor(page, 'tr[data-causa="vaga"] .desempenho-proporcao i')).toBe("rgb(160, 38, 138)");
  expect(await cor(page, 'tr[data-causa="escopo"] .desempenho-proporcao i')).toBe("rgb(82, 82, 91)");
  expect(await cor(page, 'tr[data-causa="escopo"] .desempenho-proporcao')).toBe("rgb(228, 228, 231)");
  for (const [n, w] of [["qtas", 76], ["tempo", 300], ["parte", 68], ["ex", 280], ["abre", 56]] as const) expect(Math.abs((await largura(page, `tr[data-causa="vaga"] td.k-${n}`)) - w), `coluna ${n}`).toBeLessThan(1);
  expect((await causa(page, "vaga").boundingBox())!.height).toBeGreaterThanOrEqual(64);

  // uma aberta por vez; a linha inteira abre; Esc fecha e devolve o foco
  await olha(botao(page, "vaga")).toHaveAttribute("aria-expanded", "false");
  await causa(page, "vaga").locator(".k-nome").click();
  await olha(lista(page, "vaga")).toHaveCount(3);
  await olha(lista(page, "vaga").locator("span")).toHaveText([/^1 h 18/, /^34 min$/, /^15 min$/]);
  await olha(lista(page, "vaga").first().locator("a")).toHaveText("312 · Trocar o texto do botão de compra");
  await botao(page, "testes").click();
  await olha(page.locator("tr[data-detalhe]")).toHaveCount(1);
  await olha(botao(page, "testes")).toHaveAttribute("aria-expanded", "true");
  await olha(botao(page, "testes")).toHaveAccessibleName("Fechar tarefas de Testes demais");
  await lista(page, "testes").first().locator("a").focus();
  await page.keyboard.press("Escape");
  await olha(page.locator("tr[data-detalhe]")).toHaveCount(0);
  await olha(botao(page, "testes")).toBeFocused();
  await botao(page, "nada").click();
  await olha(lista(page, "nada").locator("a")).toHaveText(["298 · Aviso de estoque baixo chega no celular", "312 · Trocar o texto do botão de compra"]);

  // 984: saem Parte e Exemplo, a parte vai para baixo da barra, o botão tem 44
  await page.setViewportSize({ width: 984, height: 662 });
  await olha(page.locator("tr[data-causa] td.k-parte").first()).toBeHidden();
  await olha(page.locator("tr[data-causa] td.k-ex").first()).toBeHidden();
  await olha(causa(page, "vaga").locator(".dc-junto")).toHaveText("44% do total · 3 tarefas");
  await olha(causa(page, "escopo").locator(".dc-junto")).toHaveText("31% do total · 1 tarefa");
  expect(Math.round((await botao(page, "vaga").boundingBox())!.width)).toBe(44);
  await page.setViewportSize({ width: 390, height: 800 });
  await olha(page.locator("tr[data-causa] td.k-qtas").first()).toBeHidden();
  await botao(page, "testes").click();
  await olha(lista(page, "testes")).toHaveCount(2);
  olha(await semRolagem(page)).toBe(true);
  expect(Math.round((await visao(page, "causas").boundingBox())!.height)).toBeGreaterThanOrEqual(38);

  // o cartão: abre Causas com a causa dele, com o foco na linha
  await page.setViewportSize({ width: 1248, height: 790 });
  await visao(page, "tarefas").click();
  await page.getByTestId("cartao-causa").click();
  await olha(page).toHaveURL(/visao=causas/);
  await olha(botao(page, "escopo")).toHaveAttribute("aria-expanded", "true");
  await olha(botao(page, "escopo")).toBeFocused();
  await olha(page.locator("tr[data-detalhe]")).toHaveCount(1);

  // a tarefa leva a /desempenho?tarefa=, com o período e a linha aberta
  await lista(page, "escopo").locator("a").click();
  await olha(page).toHaveURL(/\/desempenho\?(?=.*tarefa=298)(?=.*periodo=mes)/);
  olha(page.url()).not.toContain("visao=");
  await apertada(page, "tarefas");
  await olha(page.locator('tr[data-tarefa="298"] button[aria-expanded="true"]')).toHaveCount(1);

  await olha(page.locator('tr[data-tarefa="298"] .fac')).toHaveText(/Factory Horta$/);

  // a volta: o fim da Ficha abre a página da tarefa
  await page.getByRole("link", { name: "Abrir a tarefa 298", exact: true }).click();
  await olha(page).toHaveURL(/\/tarefas\/298$/);
});

test("DC-3: Lições com o antes e o depois, o que falta dito em texto, vazios e idiomas", async ({ page, start, context }) => {
  const app = await start();
  const c = await cena(page);
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/desempenho?visao=licoes"));
  const linhas = page.locator("tr[data-licao]");
  await olha(linhas).toHaveCount(4);
  await olha(page.locator(".desempenho-caixa h2")).toHaveText("O que a Factory aprendeu");
  await olha(page.locator(".dc-licoes th")).toHaveText(["Causa", "O que mudou", "Onde ficou", "Desde", "Minutos por tarefa"]);
  await olha(linhas.first().locator("td")).toContainText(["Esperou vaga ou memória", "Mudança só de texto roda só o teste do arquivo.", "factory", "20/12/2026", "antes"]);
  await olha(page.locator(".dc-valor")).toHaveText(["42 min", "15 min", "31 min", "", "", "21 min", "12 min", "12 min"]);
  await olha(page.locator(".dc-queda")).toHaveText(["64% a menos", "ainda sem tarefa depois da lição", "ainda sem tarefa antes da lição", "não diminuiu"]);
  for (const [i, min] of [[0, 42], [1, 15], [2, 31]] as const) {
    const barra = page.locator(".dc-ad .desempenho-proporcao").nth(i);
    const t = (await barra.boundingBox())!;
    const cheia = (await barra.locator("i").boundingBox())!;
    expect(Math.abs(cheia.x - t.x)).toBeLessThan(0.5);
    expect(Math.abs(cheia.width / t.width - min / 42)).toBeLessThan(0.01);
    expect(Math.round(t.height)).toBe(6);
  }
  // o papel vai em maiúsculas pelo texto, sem estilo que mexa nele
  const juiz = page.locator('tr[data-licao="juiz"] .desempenho-tit');
  await olha(juiz).toHaveText("JUIZ desnecessário");
  expect(await juiz.evaluate((e) => getComputedStyle(e).textTransform)).toBe("none");
  // sem tarefa: contorno tracejado de 40 px, nunca uma barra zero
  const vazia = page.locator(".dc-ad .sem i").first();
  expect(Math.round((await vazia.boundingBox())!.width)).toBe(40);
  expect(await vazia.evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("dashed");
  for (const [n, w] of [[1, 210], [3, 140], [4, 108], [5, 300]] as const) expect(Math.abs((await largura(page, `tr[data-licao] td:nth-child(${n})`)) - w), `coluna ${n}`).toBeLessThan(1);

  await page.setViewportSize({ width: 984, height: 662 });
  await olha(page.locator(".dc-licoes th.k-desde")).toBeHidden();
  olha(await semRolagem(page)).toBe(true);
  await page.setViewportSize({ width: 390, height: 800 });
  const [a, b] = [(await linhas.first().locator("td").nth(0).boundingBox())!, (await linhas.first().locator("td").nth(1).boundingBox())!];
  expect(b.y, "uma coluna").toBeGreaterThan(a.y + a.height - 1);
  olha(await semRolagem(page)).toBe(true);

  // os quatro números contam só as estimadas antes: o sem explicação também, e as partes fecham 100%
  await page.setViewportSize({ width: 1248, height: 790 });
  const comDepois = { ...resposta, tarefas: [...resposta.tarefas, ESTIMADA_DEPOIS] };
  c.corpo = comDepois;
  await page.goto(app.url("/desempenho?visao=causas"));
  await olha(page.locator("tr[data-causa] td.k-parte")).toHaveText(["44%", "31%", "20%", "5%"]);
  await olha(causa(page, "nada").locator("td.k-tempo b")).toHaveText("13 min");
  c.corpo = { ...comDepois, numeros: { ...resposta.numeros, base: "depois" }, causas: resposta.causas.map((x) => ({ ...x, parte: x.minutos / 346 })) };
  await page.reload();
  await olha(page.locator("tr[data-causa] td.k-parte")).toHaveText(["37%", "25%", "17%", "21%"]);
  await olha(causa(page, "nada").locator("td.k-tempo b")).toHaveText("1 h 13");

  // 1 min ao lado de 24.000; lição sem tarefa (0) e sem tempo perdido
  c.corpo = {
    ...VAZIA,
    causas: [{ causa: "vaga", tarefas: [312], minutos: 24_000, parte: 24_000 / 24_001 }, { causa: "pressa", tarefas: [298], minutos: 1, parte: 1 / 24_001 }],
    licoes: [{ causa: "pressa", licao: "Nada começa sem estimativa.", onde: "factory", desde: "2026-12-20T15:00:00.000Z", tarefa: 0, antesMin: 0, depoisMin: 0 }],
  };
  await page.reload();
  await olha(causa(page, "pressa").locator("td.k-parte")).toHaveText("<1%");
  expect((await causa(page, "pressa").locator(".desempenho-proporcao i").boundingBox())!.width).toBeGreaterThanOrEqual(2);
  await visao(page, "licoes").click();
  await olha(page.locator(".dc-queda")).toHaveText("sem tempo perdido");
  await olha(page.locator(".dc-licoes a")).toHaveCount(0);

  c.corpo = VAZIA;
  await page.reload();
  await olha(page.locator(".desempenho-vazio")).toHaveText("Ainda não há lição escrita.Quando houver, ela aparece aqui com os minutos antes e depois.");
  await olha(page.locator(".desempenho-caixa table")).toHaveCount(0);
  await visao(page, "causas").click();
  await olha(page.locator(".desempenho-vazio")).toHaveText("Nada passou do previsto.Quando passar, a causa aparece aqui com os minutos.");

  await context.addCookies([{ name: "obs-idioma-escolhido", value: "en", url: app.origin }]);
  await page.reload();
  await olha(visao(page, "licoes")).toContainText("Lessons");
  await olha(page.locator(".desempenho-caixa h2")).toHaveText("Why it took long");
  await context.addCookies([{ name: "obs-idioma-escolhido", value: "es", url: app.origin }]);
  await page.reload();
  await olha(page.locator(".desempenho-caixa h2")).toHaveText("Por qué tardó");
  await olha(page.locator(".desempenho-vazio b")).toHaveText("Nada se pasó de lo previsto.");
});
