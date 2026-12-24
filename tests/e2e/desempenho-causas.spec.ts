// F58 desempenho-causas: a visão Causas de /desempenho, com a cena inventada. F73 aprendeu-causas: o DOM novo (a Lições e o trilho são da folha 2).
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { cena, ESTIMADA_DEPOIS, resposta, VAZIA } from "./desempenho-causas-cena";

test.describe.configure({ timeout: 90_000 });
const olha = expect.configure({ timeout: 15_000 });

const visao = (page: Page, v: string) => page.getByTestId(`visao-${v}`);
const causa = (page: Page, c: string) => page.locator(`[data-causa="${c}"]`);
const lista = (page: Page, c: string) => page.locator(`ul.dc-lista[data-detalhe="${c}"] li`);
const seta = (page: Page, c: string) => causa(page, c).locator(".dc-seta");
const apertada = async (page: Page, v: string) => {
  for (const x of ["tarefas", "causas", "licoes", "partida"]) await olha(visao(page, x)).toHaveAttribute("aria-pressed", String(x === v));
};

test("PG-4: o grupo de botões troca a visão pelo endereço; voltar e avançar funcionam", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.setViewportSize({ width: 1248, height: 790 });
  // valor desconhecido de visão abre Lições
  await page.goto(app.url("/desempenho?visao=outra&periodo=mes"));
  await olha(visao(page, "causas")).toHaveText("Causas4");
  await apertada(page, "licoes");
  await olha(visao(page, "tarefas")).toHaveText("Tarefas4");
  await olha(visao(page, "licoes")).toHaveText("Lições4");
  await olha(page.locator(".dc-causas")).toHaveCount(0);
  const b = (await visao(page, "causas").boundingBox())!;
  expect(Math.round(b.height)).toBe(30);
  expect(await visao(page, "causas").evaluate((e) => [getComputedStyle(e).letterSpacing, getComputedStyle(e).textRendering])).toEqual(["normal", "auto"]);
  await visao(page, "causas").click();
  await olha(page).toHaveURL(/[?&]visao=causas/);
  await olha(page).toHaveURL(/periodo=mes/);
  await olha(page.locator(".dc-causas")).toHaveCount(1);
  await visao(page, "licoes").click();
  await olha(page.getByTestId("licao-filtro-todas")).toHaveCount(1);
  await olha(page.locator(".dc-causas")).toHaveCount(0);
  await page.goBack();
  await olha(page.locator(".dc-causas")).toHaveCount(1);
  await apertada(page, "causas");
  await page.goForward();
  await olha(page.getByTestId("licao-filtro-todas")).toHaveCount(1);
  await apertada(page, "licoes");
  // clicar na visão atual não empilha histórico: um voltar basta
  await visao(page, "licoes").click();
  await page.goBack();
  await olha(page.locator(".dc-causas")).toHaveCount(1);
});

test("DC-2: Causas: barras desde zero, a linha abre as tarefas, Esc fecha, 390 com a lista", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/desempenho?visao=causas&periodo=mes"));
  const linhas = page.locator("[data-causa]");
  await olha(linhas).toHaveCount(4);
  expect(await linhas.evaluateAll((es) => es.map((e) => e.getAttribute("data-causa")))).toEqual(["vaga", "escopo", "testes", "nada"]);
  await olha(page.locator(".desempenho-caixa h2")).toHaveText("Por que demorou");
  await olha(page.locator(".dc-cab")).toContainText("Custou");
  await olha(page.locator("[data-causa] .dc-custou")).toHaveText(["2 h 7 min", "1 h 28 min", "58 min", "13 min"]);
  await olha(page.locator("[data-causa] .dc-parte")).toHaveText(["44%", "31%", "20%", "5%"]);
  await olha(causa(page, "testes").locator(".dc-nome small")).toHaveText("Repetidos ou longos demais.");
  await olha(causa(page, "nada").locator(".dc-nome b")).toHaveText("Sem explicação");
  await olha(causa(page, "nada").locator(".dc-nome small")).toHaveText("Minutos sem registro.");
  await olha(causa(page, "vaga").locator(".dc-lic")).toHaveText("voltou em 2 de 4");
  await olha(causa(page, "escopo").locator(".dc-lic")).toHaveText("cedo para dizer");
  await olha(causa(page, "testes").locator(".dc-lic")).toHaveText("não voltou");
  await olha(causa(page, "nada").locator(".dc-lic")).toHaveText("—");

  // a barra começa em zero: a largura é minutos sobre o maior (127, a primeira)
  const pista = (await causa(page, "vaga").locator(".dc-barra").boundingBox())!;
  for (const [c, min] of [["vaga", 127], ["escopo", 88], ["testes", 58], ["nada", 13]] as const) {
    const t = (await causa(page, c).locator(".dc-barra").boundingBox())!;
    const i = (await causa(page, c).locator(".dc-barra > i").boundingBox())!;
    expect(Math.abs(i.x - t.x), c).toBeLessThan(0.5);
    expect(Math.abs(i.width / t.width - min / 127), c).toBeLessThan(0.01);
    expect(Math.abs(t.width - pista.width), "a mesma escala em todas").toBeLessThan(1);
  }

  // uma aberta por vez; a linha inteira abre; Esc fecha e devolve o foco
  await olha(seta(page, "vaga")).toHaveAttribute("aria-expanded", "false");
  await causa(page, "vaga").locator(".dc-nome").click();
  await olha(lista(page, "vaga")).toHaveCount(3);
  await olha(lista(page, "vaga").locator("span")).toHaveText(["1 h 18 min", "34 min", "15 min"]);
  await olha(lista(page, "vaga").first().locator("a")).toHaveText("312 · Trocar o texto do botão de compra");
  await seta(page, "testes").click();
  await olha(page.locator("ul.dc-lista")).toHaveCount(1);
  await olha(seta(page, "testes")).toHaveAttribute("aria-expanded", "true");
  await olha(seta(page, "testes")).toHaveAccessibleName("Fechar tarefas de Testes demais");
  await lista(page, "testes").first().locator("a").focus();
  await page.keyboard.press("Escape");
  await olha(page.locator("ul.dc-lista")).toHaveCount(0);
  await olha(seta(page, "testes")).toBeFocused();
  await seta(page, "nada").click();
  await olha(lista(page, "nada").locator("a")).toHaveText(["298 · Aviso de estoque baixo chega no celular", "312 · Trocar o texto do botão de compra"]);

  // 390: a lista abre com dois itens e nada rola para o lado
  await page.setViewportSize({ width: 390, height: 800 });
  await olha(page.locator(".dc-cab")).toBeHidden();
  await seta(page, "testes").click();
  await olha(lista(page, "testes")).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1248, height: 790 });
  await seta(page, "testes").click();
});

test("PG-5: a faixa abre Causas com a causa aberta e foco; o link da tarefa leva à linha dela", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.setViewportSize({ width: 1248, height: 790 });
  // a faixa: abre Causas com a primeira causa aberta e o foco nela, com o período (folha 2)
  await page.goto(app.url("/desempenho?periodo=mes"));
  await page.getByTestId("pesa-causa").click();
  await olha(page).toHaveURL(/visao=causas/);
  await olha(seta(page, "vaga")).toBeFocused();
  await olha(lista(page, "vaga")).toHaveCount(3);

  // a tarefa leva a /desempenho?tarefa=, com o período e a linha aberta
  await causa(page, "escopo").locator(".dc-nome").click();
  await olha(seta(page, "vaga")).toHaveAttribute("aria-expanded", "false");
  await lista(page, "escopo").locator("a").click();
  await olha(page).toHaveURL(/\/desempenho\?(?=.*tarefa=298)(?=.*periodo=mes)/);
  expect(page.url()).not.toContain("visao=");
  await apertada(page, "tarefas");
  await olha(page.locator('tr[data-tarefa="298"] button[aria-expanded="true"]')).toHaveCount(1);
  await olha(page.locator('tr[data-tarefa="298"] .fac')).toHaveText(/Factory Horta$/);

  // a volta: o fim da Ficha abre a página da tarefa
  await page.getByRole("link", { name: "Abrir a tarefa 298", exact: true }).click();
  await olha(page).toHaveURL(/\/tarefas\/298$/);
});

test("DC-3: Causas com a base, o tempo, vazios e idiomas", async ({ page, start, context }) => {
  const app = await start();
  const c = await cena(page);
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 1248, height: 790 });
  await page.goto(app.url("/desempenho?visao=causas"));
  await olha(page.locator("[data-causa] .dc-parte")).toHaveText(["44%", "31%", "20%", "5%"]);
  await olha(causa(page, "nada").locator(".dc-custou")).toHaveText("13 min");

  // os quatro números contam só as estimadas antes: o sem explicação também, e as partes fecham 100%
  const comDepois = { ...resposta, tarefas: [...resposta.tarefas, ESTIMADA_DEPOIS] };
  c.corpo = comDepois;
  await page.goto(app.url("/desempenho?visao=causas"));
  await olha(page.locator("[data-causa] .dc-parte")).toHaveText(["44%", "31%", "20%", "5%"]);
  await olha(causa(page, "nada").locator(".dc-custou")).toHaveText("13 min");
  c.corpo = { ...comDepois, numeros: { ...resposta.numeros, base: "depois" }, causas: resposta.causas.map((x) => ({ ...x, parte: x.minutos / 346 })) };
  await page.reload();
  await olha(page.locator("[data-causa] .dc-parte")).toHaveText(["37%", "25%", "17%", "21%"]);
  await olha(causa(page, "nada").locator(".dc-custou")).toHaveText("1 h 13 min");

  // 1 min ao lado de 24.000; causa sem lição
  c.corpo = {
    ...VAZIA,
    causas: [
      { causa: "vaga", tarefas: [312], minutos: 24_000, parte: 24_000 / 24_001, licao: null },
      { causa: "pressa", tarefas: [298], minutos: 1, parte: 1 / 24_001, licao: null },
    ],
  };
  await page.reload();
  await olha(causa(page, "pressa").locator(".dc-parte")).toHaveText("<1%");
  await olha(causa(page, "vaga").locator(".dc-custou")).toHaveText("400 h");
  await olha(causa(page, "pressa").locator(".dc-custou")).toHaveText("1 min");
  await olha(causa(page, "pressa").locator(".dc-lic")).toHaveText("sem lição");
  await olha(page.locator(".dc-lic a")).toHaveCount(0);

  c.corpo = VAZIA;
  await page.reload();
  await olha(page.locator(".desempenho-vazio")).toHaveText("Nada passou do previsto.Quando passar, a causa aparece aqui com os minutos.");
  await olha(page.locator(".desempenho-caixa table")).toHaveCount(0);

  await context.addCookies([{ name: "obs-idioma-escolhido", value: "en", url: app.origin }]);
  await page.reload();
  await olha(page.locator(".desempenho-caixa h2")).toHaveText("Why it took long");
  await context.addCookies([{ name: "obs-idioma-escolhido", value: "es", url: app.origin }]);
  await page.reload();
  await olha(page.locator(".desempenho-caixa h2")).toHaveText("Por qué tardó");
  await olha(page.locator(".desempenho-vazio b")).toHaveText("Nada se pasó de lo previsto.");
});

test("PG-6: a nota da caixa diz quantas tarefas com a base (props comparadas e base da folha 2)", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page);
  await page.setViewportSize({ width: 1248, height: 790 });
  c.corpo = { ...resposta, numeros: { ...resposta.numeros, base: "depois" } };
  await page.goto(app.url("/desempenho?visao=causas"));
  await olha(page.locator(".dc-pe > span")).toContainText("Custo: as 4 tarefas comparadas, com estimativas feitas depois.");
});
