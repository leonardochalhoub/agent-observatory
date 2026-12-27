import { appendFileSync } from "node:fs";
// Teca, especialista-telas: FinOps, o bloco "Quanto leva e quanto custa" (body.md, B-1 a B-13). Dados inventados (cena em tempo-e-custo-cena.ts).
// Contas em comentário ao lado de cada número esperado. Os hooks (data-testid, data-medida, data-papel, data-conta) estão no body.md, "Hooks".
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { expect, openFinops, test } from "./app";
import { comBloco } from "./tempo-e-custo-cena";

const bloco = (page: Page) => page.getByTestId("finops-tempo");
const medida = (page: Page, nome: string) => bloco(page).locator(`li[data-medida="${nome}"]`);
/** o número grande de uma medida (botão de 22 px; a 390 px, de 24 px) */
const grande = (page: Page, nome: string) => medida(page, nome).locator(".grande").first();
/** a quantidade ("N tarefas"): botão na tela larga, texto a 390 px */
const conta = (page: Page, nome: string) => medida(page, nome).locator("[data-conta]").first();
const papel = (page: Page, nome: string) => bloco(page).locator(`li[data-papel="${nome}"]`);

/** texto abaixo de 12 px dentro do bloco: quem tem texto próprio e está visível */
const pequenos = (raiz: Locator) =>
  raiz.evaluate((e) =>
    [...e.querySelectorAll<HTMLElement>("*")]
      .filter((x) => [...x.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "") && x.checkVisibility())
      .map((x) => ({ texto: (x.textContent ?? "").trim().slice(0, 30), px: parseFloat(getComputedStyle(x).fontSize) }))
      .filter((x) => x.px < 12),
  );

test("TC-1 (B-1, B-13): o bloco fica entre os gráficos e as Últimas operações; cabe na altura de 1272, 984 e 390, sem rolagem lateral e sem letra abaixo de 12 px", async ({ page, start }) => {
  const app = await start();
  await comBloco(page);
  await openFinops(page, app);
  // ordem na página: .barras-par antes do bloco, Últimas operações depois
  const ordem = await page.evaluate(() => {
    const b = document.querySelector('[data-testid="finops-tempo"]')!;
    return [
      Boolean(document.querySelector(".barras-par")!.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING),
      Boolean(b.compareDocumentPosition(document.querySelector('[data-testid="finops-operacoes"]')!) & Node.DOCUMENT_POSITION_FOLLOWING),
    ];
  });
  expect(ordem, "gráficos antes, Últimas operações depois").toEqual([true, true]);
  // teto de altura (B-13): 520 a 1272, 560 a 984, 950 a 390
  for (const [w, h, teto] of [[1272, 649, 520], [984, 662, 560], [390, 844, 950]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await expect(bloco(page)).toBeVisible();
    const altura = (await bloco(page).boundingBox())!.height;
    expect(altura, `${w} px: altura do bloco (teto ${teto})`).toBeLessThanOrEqual(teto);
    // medição para o contrato (decisão 3): uma linha por largura, no arquivo que o script não apaga
    appendFileSync("/tmp/alturas-tempo-e-custo.txt", `${w}x${h} altura=${Math.round(altura)} teto=${teto}\n`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${w} px: rolagem lateral da página`).toBe(true);
    expect(await bloco(page).evaluate((e) => e.scrollWidth <= e.clientWidth + 1), `${w} px: rolagem lateral do bloco`).toBe(true);
    expect(await pequenos(bloco(page)), `${w} px: texto abaixo de 12 px`).toEqual([]);
  }
});

test("TC-2 (B-3, B-5): cada medida mostra típico, 9 em cada 10, média e quantidade; a média nunca é o número grande", async ({ page, start }) => {
  const app = await start();
  await comBloco(page);
  await openFinops(page, app, "/finops?periodo=mes");
  // Tempo: 10 tarefas. Típico = 60 min = 1,0 h. 9 em cada 10 = 240 min = 4,0 h. Média = 1.185 / 10 = 118,5 min = 2,0 h.
  await expect(grande(page, "tempo")).toHaveText("1,0 h");
  await expect(medida(page, "tempo")).toContainText("9 em cada 10 até 4,0 h");
  await expect(medida(page, "tempo")).toContainText("média 2,0 h");
  await expect(conta(page, "tempo")).toHaveText("10 tarefas");
  await expect(grande(page, "tempo"), "a média não é o número grande").not.toHaveText("2,0 h");
  // Custo: 10 tarefas. Típico US$ 6,00. 9 em cada 10 US$ 17,63. Média = 101,20 / 10 = US$ 10,12.
  await expect(grande(page, "custo")).toHaveText("US$ 6,00");
  await expect(medida(page, "custo")).toContainText("9 em cada 10 até US$ 17,63");
  await expect(medida(page, "custo")).toContainText("média US$ 10,12");
  await expect(conta(page, "custo")).toHaveText("10 tarefas");
  // Execução por papel: SUPERVISOR 45 min (10 execuções); WORKER 20 min (24); SUB-WORKER 5 min com 3, que é pouco
  await expect(papel(page, "SUPERVISOR").locator(".grande")).toHaveText("45 min");
  await expect(papel(page, "WORKER").locator(".grande")).toHaveText("20 min");
  await expect(papel(page, "SUB-WORKER").locator(".grande")).toHaveText("5 min");
  await expect(papel(page, "SUB-WORKER"), "3 execuções são poucas").toContainText("poucas execuções");
  await expect(bloco(page).getByText("SUB-WORKER", { exact: true }), "o papel em maiúsculas").toBeVisible();
});

test("TC-3 (B-4, B-10, B-11, B-2): o gasto nas dez mais caras e a conta; sem registro de tempo; a frase do tempo em Como contamos", async ({ page, start }) => {
  const app = await start();
  await comBloco(page);
  await openFinops(page, app, "/finops?periodo=mes");
  // 49,59 de 101,20 = 49%; a frase de execução que serve a duas tarefas aparece em Como contamos
  await expect(grande(page, "top10")).toHaveText("49%");
  await expect(medida(page, "top10")).toContainText("US$ 49,59 de US$ 101,20");
  // a conta: 101,20 + 10,00 = 111,20, igual ao total do FinOps (111,20 na página), diferença zero
  await expect(bloco(page).getByTestId("tempo-conta")).toContainText("✓ A conta fecha: tarefas US$ 101,20 + fora de tarefa US$ 10,00 = US$ 111,20, igual ao total do FinOps");
  await expect(page.getByTestId("finops-total")).toContainText("111,20");
  // Sem registro de tempo: 2 tarefas (ver), o número abre a lista; nunca 0
  await expect(bloco(page).getByTestId("tempo-semtempo")).toContainText("Sem registro de tempo: 2 tarefas (ver)");
  await expect(bloco(page).getByTestId("tempo-semtempo")).not.toContainText("0 tarefas");
  // B-2 e B-4 no texto: "Como contamos" tem a regra das pausas e a frase das execuções que servem a duas tarefas
  await bloco(page).locator('details[data-testid="tempo-como"] > summary').click();
  await expect(bloco(page).getByTestId("tempo-como")).toContainText("com pausas de até 10 minutos; noite e dia parado não entram");
  await expect(bloco(page).getByTestId("tempo-como")).toContainText("Uma execução que serviu a duas tarefas conta nas duas.");
  await expect(bloco(page).getByTestId("tempo-como").locator("dt")).toHaveText(["Tempo de uma tarefa", "Custo de uma tarefa", "Gasto nas dez mais caras", "Quanto dura uma execução", "Abertas agora", "Sem registro de tempo", "A conta"]);
});

test("TC-3b (B-10): com diferença de US$ 0,50 a conta diz que não fecha, com o valor", async ({ page, start }) => {
  const app = await start();
  // a cena põe US$ 0,50 a mais no fora de tarefa: 101,20 + 10,50 = 111,70, contra 111,20 do total; diferença 0,50
  await comBloco(page, { muda: (b) => ({ ...b, atual: { ...b.atual, soma: { ...b.atual.soma, foraNano: 10.5e9, diferencaNano: 0.5e9 } } }) });
  await openFinops(page, app);
  await expect(bloco(page).getByTestId("tempo-conta")).toContainText("✕ A conta não fecha: diferença US$ 0,50");
});

test("TC-4 (B-6, B-8, A-4): uma linha por factory, Sem factory por último, poucas tarefas uma vez; as tarefas das linhas somam o número de cima", async ({ page, start }) => {
  const app = await start();
  await comBloco(page);
  await openFinops(page, app);
  const fab = bloco(page).locator('details[data-testid="tempo-fabricas"]');
  await expect(fab, "1272 px: Por factory começa aberto").toHaveAttribute("open", "");
  const linhas = fab.locator(".fab:not(.cab)");
  // sem prefixo "Factory"; Sem factory por último, mesmo tendo 0 concluídas
  await expect(linhas.locator(".nome b")).toHaveText(["Aurora", "Delta", "Sem factory"]);
  // A-4: concluídas por factory = tempo.n + sem registro: Aurora 6 + 0; Delta 4 + 1; Sem factory 0 + 1 → 6 + 5 + 1 = 12,
  // e o total de cima é 10 com tempo + 2 sem registro = 12. A última célula de cada linha é a de concluídas.
  const feitas = await linhas.evaluateAll((ls) => ls.map((l) => parseInt(l.lastElementChild!.textContent ?? "", 10)));
  expect(feitas, "concluídas por factory").toEqual([6, 5, 1]);
  expect(feitas.reduce((a, b) => a + b, 0), "soma das factories = 10 com tempo + 2 sem registro").toBe(12);
  // Delta: 4 tarefas com tempo, poucas; típico do tempo 80 min = 1,3 h; custo típico US$ 7,00; a frase uma vez na linha
  await expect(linhas.nth(1).locator(".grande").first()).toHaveText("1,3 h");
  await expect(linhas.nth(1).locator(".grande").nth(1)).toHaveText("US$ 7,00");
  expect(await linhas.nth(1).getByText("poucas tarefas", { exact: true }).count(), "poucas tarefas uma vez na linha").toBe(1);
  // Aurora: 6 tarefas, típico 50 min
  await expect(linhas.nth(0).locator(".grande").first()).toHaveText("50 min");
  // a 390 px o bloco "Por factory" começa fechado, e a frase continua uma vez na linha
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(fab, "390 px: Por factory começa fechado").not.toHaveAttribute("open", "");
  await fab.locator("> summary").click();
  expect(await linhas.nth(1).getByText("poucas tarefas", { exact: true }).count(), "390 px: uma vez").toBe(1);
});

test("TC-5 (B-7, A-5): abertas com a idade da mais antiga em dias; a tarefa aberta de 300 h não mexe no típico nem na média", async ({ page, start }) => {
  const app = await start();
  await comBloco(page);
  await openFinops(page, app, "/finops?periodo=mes");
  // 3 abertas; a mais antiga há 40 dias; a de 18.000 min (300 h) não entra em tempo: típico 1,0 h e média 2,0 h, como antes
  await expect(grande(page, "abertas")).toHaveText("3");
  await expect(medida(page, "abertas")).toContainText("a mais antiga há 40 dias");
  await expect(grande(page, "tempo")).toHaveText("1,0 h");
  await expect(medida(page, "tempo")).toContainText("média 2,0 h");
  await expect(bloco(page), "300 h não aparece como tempo").not.toContainText("300 h");
});

test("TC-5b (B-11, legado): resposta sem o bloco: cada número mostra sem dado, nunca zero", async ({ page, start }) => {
  const app = await start();
  await comBloco(page, { semBloco: true });
  await openFinops(page, app);
  const numeros = await bloco(page).locator(".grande").allTextContents();
  expect(numeros.length, "as medidas estão lá").toBeGreaterThan(0);
  expect(numeros.every((x) => x.trim() === "sem dado"), numeros.join(" | ")).toBe(true);
});

test("TC-7 (B-13): contraste por axe no bloco aberto, claro e escuro, sem violação", async ({ page, start }) => {
  const app = await start();
  await comBloco(page);
  await openFinops(page, app);
  for (const colorScheme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme });
    const r = await new AxeBuilder({ page }).include('[data-testid="finops-tempo"]').withRules(["color-contrast"]).analyze();
    expect(r.passes.length + r.violations.length, `${colorScheme}: axe avaliou o texto`).toBeGreaterThan(0);
    expect(r.violations, colorScheme).toEqual([]);
  }
});
