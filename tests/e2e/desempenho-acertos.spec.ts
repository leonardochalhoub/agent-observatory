// F58 desempenho-acertos: a linha com as horas de antes, a causa principal e os acabamentos. Nada real: Horta e Padaria.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { LICOES, RESPOSTA, TAREFAS } from "./aprendeu-cena";

test.describe.configure({ timeout: 90_000 });
expect.configure({ timeout: 15_000 });

const css = (page: Page, sel: string, p: string) => page.locator(sel).first().evaluate((e, k) => getComputedStyle(e).getPropertyValue(k), p);
const sobra = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const cabe = (page: Page, sel: string) => page.locator(sel).first().evaluate((e) => e.scrollWidth <= e.clientWidth);
const LINHA = 'tr[data-tarefa="330"]';
const VAGA = 'tr[data-causa="vaga"]';

// 330: estimada antes; a estimativa começou 4 h 37 depois de quando a tarefa de fato começou; 5 min de causa e 40 sem explicação
const TAREFA_330 = {
  ...TAREFAS[0]!,
  tarefa: 330,
  titulo: "Cesta da semana com troca de itens",
  causas: [{ causa: "vaga", minutos: 5, de: null, ate: null, origem: "anotada" }],
  semExplicacaoMin: 40,
  inicio: "2026-12-22T12:00:00.000Z",
  retomada: { desde: "2026-12-22T07:23:00.000Z", minutos: 277 },
};
const LICAO_LONGA = { ...LICOES[0]!, onde: "skills/horta/licoes/canteiroComRegaPropriaParaCadaLoteDaSemana.md" };

const TEXTOS = {
  pt: { antes: "+ 4 h 37 antes da estimativa", retomada: "estimada na retomada", sem: "Sem explicação", registro: "Minutos sem registro." },
  es: { antes: "+ 4 h 37 antes de estimar", retomada: "estimada al retomar", sem: "Sin explicación", registro: "Minutos sin registro." },
  en: { antes: "+ 4 h 37 before the estimate", retomada: "estimated on resuming", sem: "Unexplained", registro: "Minutes with no record." },
} as const;

test("DA-T1: a linha mostra as horas de antes, a causa principal e os acabamentos (pt, es, en; 1248 e 390)", async ({ page, start }) => {
  const app = await start();
  await page.route("**/api/desempenho?*", (r) => r.fulfill({ json: { ...RESPOSTA, tarefas: [TAREFA_330, ...RESPOSTA.tarefas], licoes: [LICAO_LONGA, ...LICOES.slice(1)] } }));
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 1248, height: 790 });

  for (const lingua of ["pt", "es", "en"] as const) {
    const x = TEXTOS[lingua];
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: lingua, url: app.url("/") }]);
    await page.goto(app.url("/desempenho?visao=tarefas"));
    await expect(page.locator(LINHA)).toHaveCount(1);

    // embaixo do título: a hora de começar de verdade (04:23 em São Paulo)
    await expect(page.locator(`${LINHA} .sub`)).toContainText("04:23");
    // embaixo do tempo real: a frase das horas de antes, cabendo na célula
    await expect(page.locator(`${LINHA} td.c-rr .nota`)).toHaveText(x.antes);
    expect(await cabe(page, `${LINHA} td.c-rr`)).toBe(true);
    expect(await cabe(page, `${LINHA} td.c-rr .nota`)).toBe(true);
    // três linhas de 16 px: mais que isso é palavra partida no meio
    expect(await page.locator(`${LINHA} td.c-rr .nota`).evaluate((e) => e.clientHeight)).toBeLessThanOrEqual(48);
    // a frase de baixo da barra some a 1248
    await expect(page.locator(`${LINHA} .desempenho-antes`)).toBeHidden();
    // causa principal: a sem explicação, com os 40 min
    await expect(page.locator(`${LINHA} td.c-c`)).toContainText(x.sem);
    await expect(page.locator(`${LINHA} td.c-c`)).toContainText("40 min");
    // selo
    await expect(page.locator(`${LINHA} td.c-s .nota`)).toHaveText(x.retomada);

    // a linha aberta: a Ficha com início e fim das horas de antes, e o minuto sem registro
    await page.locator(`${LINHA} .desempenho-abre`).click();
    const ficha = page.locator(".desempenho-det");
    const bloco = ficha.locator(".desempenho-ficha .bloco", { hasText: x.antes });
    await expect(bloco).toContainText("04:23");
    await expect(bloco).toContainText("09:00");
    await expect(ficha.locator("li", { hasText: x.sem })).toContainText(x.registro);
  }

  // volta ao português: as medidas abaixo são da tela em pt
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.url("/") }]);
  await page.goto(app.url("/desempenho?visao=tarefas"));
  await expect(page.locator(LINHA)).toHaveCount(1);

  // Causas: Tarefas e Parte à esquerda; a barra com a sua faixa
  await page.goto(app.url("/desempenho?visao=causas"));
  await expect(page.locator(VAGA)).toHaveCount(1);
  expect(await css(page, `${VAGA} td.k-qtas`, "text-align")).toBe("left");
  expect(await css(page, `${VAGA} td.k-parte`, "text-align")).toBe("left");
  expect(await css(page, ".dc-causas th.k-qtas", "text-align")).toBe("left");
  expect(await css(page, ".dc-causas th.k-parte", "text-align")).toBe("left");

  // Lições: o texto comprido da lição, aberto, não sai da linha
  await page.goto(app.url("/desempenho?visao=licoes"));
  const longa = page.locator('[data-licao-i="2"]');
  await longa.locator("button[aria-expanded]").click();
  await expect(longa.locator("dd").first()).toBeVisible();
  expect(await cabe(page, '[data-licao-i="2"] dd')).toBe(true);

  // 390: a frase aparece embaixo da barra, e nada rola para o lado
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(app.url("/desempenho?visao=tarefas"));
  await expect(page.locator(`${LINHA} .desempenho-antes`)).toBeVisible();
  await expect(page.locator(`${LINHA} .desempenho-antes`)).toHaveText(TEXTOS.pt.antes);
  expect(await sobra(page)).toBe(0);

  // 390, Causas: a célula da barra com 8 px à direita
  await page.goto(app.url("/desempenho?visao=causas"));
  await expect(page.locator(VAGA)).toHaveCount(1);
  expect(await css(page, `${VAGA} td.k-tempo`, "padding-right")).toBe("8px");
  expect(await sobra(page)).toBe(0);
});
