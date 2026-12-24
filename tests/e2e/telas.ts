// Apoio das folhas da F6a: as 7 telas, os 4 combos de tamanho e tema e as medidas de cor.
import type { Browser, Page } from "@playwright/test";
import { expect, node, openRun, type App } from "./app";

export const TELAS = ["Execuções", "Execução", "Tabela", "Linha do tempo", "Detalhe", "FinOps", "Ingestão"] as const;
export const COMBOS = [[1440, "light"], [1440, "dark"], [390, "light"], [390, "dark"]] as const;

export async function abreTela(page: Page, app: App, tela: (typeof TELAS)[number]) {
  const id = app.runId("sup-main");
  if (tela === "Execuções") {
    await page.goto(app.url("/execucoes"));
    await expect(page.getByTestId("run-list")).toBeVisible();
  } else if (tela === "Execução") await openRun(page, app, "sup-main");
  else if (tela === "Tabela") {
    await page.goto(app.url(`/?run=${id}`));
    await page.getByTestId("tab-tabela").click();
    await expect(page.getByTestId("tabela-rolagem")).toBeVisible();
  } else if (tela === "Linha do tempo") {
    await page.goto(app.url(`/?run=${id}`));
    await page.getByTestId("tab-linha").click();
    await expect(page.getByTestId("tab-linha")).toHaveAttribute("aria-selected", "true");
  } else if (tela === "Detalhe") {
    await openRun(page, app, "sup-main");
    await node(page, "sup-main").click();
    await expect(page.getByTestId("detail")).toBeVisible();
  } else if (tela === "FinOps") {
    await page.goto(app.url("/finops"));
    await expect(page.getByTestId("finops-filtros")).toBeVisible();
  } else {
    await page.goto(app.url("/ingestao"));
    await expect(page.getByTestId("fontes-situacao")).toBeVisible();
  }
  // o mouse fica parado onde o último clique caiu e o conteúdo novo pode parar embaixo dele (hover): tira-o da tela antes de medir
  await page.mouse.move(0, 0);
}

export async function cada(browser: Browser, app: App, fn: (page: Page, rotulo: string) => Promise<void>) {
  for (const [w, scheme] of COMBOS) {
    const context = await browser.newContext({ colorScheme: scheme, viewport: { width: w, height: 900 } });
    const page = await context.newPage();
    for (const tela of TELAS) {
      await abreTela(page, app, tela);
      await fn(page, `${tela} ${w} ${scheme}`);
    }
    await context.close();
  }
}

/** a cor computada de um token (`var(--x)`), resolvida pelo navegador no tema da página */
export const token = (page: Page, nome: string, prop: "backgroundColor" | "color" = "backgroundColor") =>
  page.evaluate(([n, p]) => {
    const e = document.createElement("i");
    e.style.cssText = p === "color" ? `color: var(${n})` : `background: var(${n})`;
    document.body.append(e);
    const v = getComputedStyle(e)[p as "color"];
    e.remove();
    return v;
  }, [nome, prop] as const);

export const luz = (c: string) => {
  const [r, g, b] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const razao = (a: string, b: string) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

