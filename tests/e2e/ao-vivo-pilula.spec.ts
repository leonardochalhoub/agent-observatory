// Ao vivo, pílula na busca (tarefa 243): a pílula não pula enquanto a busca anda, e sem hora diz "atualizando…".
// Relógio falso do Playwright; a resposta da lista fica presa 3 s depois de uma que chegou. Dados inventados (Loja Aurora).
import type { Page, Route } from "@playwright/test";
import { type App, expect, test } from "./app";

const FACTORIES = /\/api\/factories(\?|$)/;
const H1 = "2027-01-02T14:59:00.000Z"; // 11:59:00 em Brasília
const RELOGIO = new Date("2027-01-02T15:00:00.000Z");
const pilula = (page: Page) => page.locator(".ao-pilula");

// EventSource falso: o teste manda os avisos
async function prepara(page: Page) {
  await page.addInitScript(() => {
    const w = window as any;
    w.__fontes = [];
    w.EventSource = class extends EventTarget {
      constructor() {
        super();
        w.__fontes.push(this);
      }
      close() {}
    };
  });
  await page.clock.install({ time: RELOGIO });
}

// a primeira resposta da lista chega; as seguintes (ou todas, com `segura`) ficam presas até o teste soltar
function prende(page: Page, segura: { on: boolean }) {
  const presas: Route[] = [];
  let corpo: unknown = null;
  const ok = page.route(FACTORIES, async (route) => {
    if (corpo === null) corpo = await (await route.fetch()).json();
    if (!segura.on) return route.fulfill({ json: corpo, headers: { "x-dados-de": H1 } });
    presas.push(route);
  });
  return {
    ok,
    solta: () => {
      for (const r of presas.splice(0)) void r.fulfill({ json: corpo, headers: { "x-dados-de": H1 } });
    },
  };
}

const manda = (page: Page, n: number) =>
  page.evaluate((ts) => (window as any).__fontes.at(-1)?.dispatchEvent(Object.assign(new Event("change"), { data: JSON.stringify({ ts, runIds: [1] }) })), `aviso-${n}`);

test.describe("ao vivo: a pílula na busca", () => {
  for (const largura of [1272, 390]) {
    // AP-1 [R-2]: com a busca presa, o texto e a largura da pílula são os mesmos de antes
    test(`AP-1 a ${largura} px: a pílula não muda de texto nem de largura durante a busca`, async ({ page, start }) => {
      const app: App = await start();
      await prepara(page);
      await page.setViewportSize({ width: largura, height: 800 });
      const segura = { on: false };
      prende(page, segura);
      await page.goto(app.url("/factories"));
      await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
      await expect(page.locator(".ao-hora")).toBeVisible({ visible: largura > 0 }); // a hora chegou: só então se mede o "antes"
      const antes = { texto: await pilula(page).innerText(), largura: (await pilula(page).boundingBox())!.width };
      segura.on = true;
      await manda(page, 1);
      await page.clock.runFor(3_000);
      await expect(pilula(page)).toHaveAttribute("data-estado", "buscando");
      const durante = { texto: await pilula(page).innerText(), largura: (await pilula(page).boundingBox())!.width };
      expect(durante.texto).toBe(antes.texto);
      expect(Math.abs(durante.largura - antes.largura), "largura").toBeLessThanOrEqual(0.5);
    });
  }

  // AP-2 [R-2]: primeira carga sem hora: "atualizando…" e nenhuma hora
  test("AP-2 na primeira carga, sem hora, a pílula diz \"atualizando…\"", async ({ page, start }) => {
    const app = await start();
    await prepara(page);
    // A pílula recebe a hora de qualquer busca da tela. Nesta cena nenhuma resposta chegou ainda.
    await page.route("**/api/**", () => {});
    const segura = { on: true };
    prende(page, segura);
    await page.goto(app.url("/factories"));
    await page.clock.runFor(3_000);
    await expect(pilula(page)).toHaveAttribute("data-estado", "buscando");
    await expect(page.locator(".ao-texto")).toHaveText("atualizando…");
    await expect(page.locator(".ao-hora")).toHaveCount(0);
    await expect(page.locator(".ao-vivo > button")).toHaveAccessibleName(/atualizando…/);
  });

  // AP-3 [R-2, A-5]: com menos movimento, a busca mostra o ponto cheio e não o arco
  test.describe("com menos movimento", () => {
    test.use({ reducedMotion: "reduce" });
    test("AP-3 a busca com menos movimento: o arco não aparece e o ponto aparece", async ({ page, start }) => {
      const app = await start();
      await prepara(page);
      const segura = { on: false };
      prende(page, segura);
      await page.goto(app.url("/factories"));
      await expect(pilula(page)).toHaveAttribute("data-estado", "vivo");
      segura.on = true;
      await manda(page, 1);
      await page.clock.runFor(3_000);
      await expect(pilula(page)).toHaveAttribute("data-estado", "buscando");
      await expect(page.locator(".ao-sinal svg.arco")).toBeHidden();
      await expect(page.locator(".ao-sinal .ponto")).toBeVisible();
    });
  });
});
