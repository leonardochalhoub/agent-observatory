// o cartão do Kanban em andamento lê --run-raio, e o brilho do fluxo fica em 1,25 vez o dele. CSS-fonte numa página vazia (sem build). Dados inventados.
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

const fonte = (arquivo: string) => fileURLToPath(new URL(`../../src/${arquivo}`, import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.setContent(`<!doctype html><html><head></head><body>
    <div class="quadro-cartao" data-estado="andamento" data-testid="cartao">Loja Aurora 7</div>
    <section class="fluxo"><div class="fluxo-no"><span class="fluxo-brilho" data-testid="brilho" style="--ganho: 1; --mix: #46efff"></span><span class="fluxo-papel"></span></div></section>
  </body></html>`);
  await page.addStyleTag({ path: fonte("app/globals.css") });
  await page.addStyleTag({ path: fonte("components/quadro.css") });
  await page.addStyleTag({ path: fonte("components/fluxo.css") });
});

/** Raio (desfoque) do cartão, em px: o box-shadow é "cor deslocx deslocy desfoque espalhamento". */
const raioDoCartao = (sombra: string) => Number((sombra.match(/-?[\d.]+px/g) ?? [])[2]?.replace("px", ""));
/** Desfoque do brilho do fluxo, em px: "blur(15px)". */
const desfoqueDoFluxo = (filtro: string) => Number(filtro.replace(/blur\(|px\)/g, ""));

async function medidas(page: Page, raio?: string) {
  if (raio) await page.evaluate((valor) => document.documentElement.style.setProperty("--run-raio", valor), raio);
  return page.evaluate(() => ({
    sombra: getComputedStyle(document.querySelector('[data-testid="cartao"]') as HTMLElement).boxShadow,
    filtro: getComputedStyle(document.querySelector('[data-testid="brilho"]') as HTMLElement).filter,
  }));
}

test("B-1 com o token de 12 px, o cartão em andamento tem 12 px e o fluxo 15 px, claro e escuro", async ({ page }) => {
  const claro = await medidas(page);
  expect(raioDoCartao(claro.sombra)).toBe(12);
  expect(desfoqueDoFluxo(claro.filtro)).toBe(15);
  expect(claro.sombra).toContain("rgba(8, 145, 200, 0.28)");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  const escuro = await medidas(page);
  expect(escuro.sombra).toContain("rgba(127, 216, 255, 0.4)");
});

test("B-2 mudar --run-raio muda o cartão em andamento", async ({ page }) => {
  const mudou = await medidas(page, "20px");
  expect(raioDoCartao(mudou.sombra)).toBe(20);
});

test("B-3 para qualquer valor do token, o fluxo fica em 1,25 vez o raio do cartão", async ({ page }) => {
  for (const raio of ["9px", "20px"]) {
    const m = await medidas(page, raio);
    expect(desfoqueDoFluxo(m.filtro), raio).toBeCloseTo(raioDoCartao(m.sombra) * 1.25, 3);
  }
});
