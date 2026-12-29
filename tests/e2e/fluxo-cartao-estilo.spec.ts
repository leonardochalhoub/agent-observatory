// o cartão do fluxo usa só tokens (fundo, borda e raio). Sem app: CSS-fonte numa página vazia (sem build). Dados inventados.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

const GLOBALS = fileURLToPath(new URL("../../src/app/globals.css", import.meta.url));
const FLUXO = fileURLToPath(new URL("../../src/components/fluxo.css", import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.setContent(`<!doctype html><html><head></head><body>
    <section class="fluxo"><article class="fluxo-cartao" data-testid="fluxo-cartao"><h3 class="fluxo-cartao-titulo">Loja Aurora 7</h3><p>sem PR</p></article></section>
  </body></html>`);
  await page.addStyleTag({ path: GLOBALS });
  await page.addStyleTag({ path: FLUXO });
});

/** O cartão e um elemento de prova que recebe o token: os dois têm de ter a mesma cor. */
async function comProva(page: Page, propriedade: "background" | "border-top-color", token: string) {
  return page.evaluate(
    ({ propriedade, token }) => {
      const card = document.querySelector('[data-testid="fluxo-cartao"]') as HTMLElement;
      const prova = document.createElement("i");
      prova.style.setProperty(propriedade, `var(${token})`);
      document.body.append(prova);
      const lido = propriedade === "background" ? "backgroundColor" : "borderTopColor";
      return { cartao: getComputedStyle(card)[lido], token: getComputedStyle(prova)[lido] };
    },
    { propriedade, token },
  );
}

test("B-1 o fundo do cartão é o token --fluxo-caixa, claro e escuro", async ({ page }) => {
  const claro = await comProva(page, "background", "--fluxo-caixa");
  expect(claro.cartao).toBe(claro.token);
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  const escuro = await comProva(page, "background", "--fluxo-caixa");
  expect(escuro.cartao).toBe(escuro.token);
  expect(escuro.cartao).not.toBe(claro.cartao);
});

test("B-2 a borda do cartão é o token --color-border", async ({ page }) => {
  const { cartao, token } = await comProva(page, "border-top-color", "--color-border");
  expect(cartao).toBe(token);
});

test("B-3 o raio do cartão é o token --run-raio (12 px)", async ({ page }) => {
  const raio = await page.evaluate(() => getComputedStyle(document.querySelector('[data-testid="fluxo-cartao"]') as HTMLElement).borderRadius);
  expect(raio).toBe("12px");
});

test("B-4 nenhuma regra do cartão tem cor ou número copiado: só tokens", () => {
  const blocos = readFileSync(FLUXO, "utf8").match(/\.fluxo-cartao[^{]*\{[^}]*\}/g) ?? [];
  expect(blocos.length).toBeGreaterThan(0);
  for (const bloco of blocos) expect(bloco).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
});
