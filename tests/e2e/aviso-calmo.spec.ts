// F34 aviso-calmo: o painel que fica fora do ar por uns segundos não assusta ninguém; passados 20 s, a tela diz de que horário são os números. Relógio da página na mão do teste; dados fictícios.
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { type App, asstRow, expect, test, writeRows } from "./app";

const LISTA = "**/api/runs?*";
const ABRIU = "2026-12-23T15:15:00.000Z";
const aviso = (page: Page) => page.locator(".stale");
const linhas = (page: Page) => page.getByTestId("run-nome");
/** Uma linha nova na conversa: o servidor avisa, e a tela pede a lista de novo. */
const dadoNovo = (app: App, id: string) => writeRows(join(app.dir, "claude", "f-sup", "sup-main.jsonl"), [asstRow("sup-main", "2026-12-12T13:21:00.000Z", id, 100_000, "claude-opus-5-5")]);

/** A tela de execuções carregada às 12:15 de Brasília, no relógio da página e no do servidor, que é quem diz de que hora são os números; `fora(true)` derruba a lista. */
async function abrir(page: Page, app: App) {
  await page.clock.install({ time: new Date(ABRIU) });
  let caida = false;
  let pedidos = 0;
  // A hora exibida é a da busca mais recente da tela, inclusive das buscas auxiliares.
  await page.route("**/api/**", async (r) => {
    if (r.request().url().includes("/api/stream")) return r.fallback();
    const resposta = await r.fetch().catch(() => null);
    if (resposta) await r.fulfill({ response: resposta, headers: { ...resposta.headers(), "x-dados-de": ABRIU } });
  });
  await page.route(LISTA, async (r) => {
    pedidos++;
    if (caida) return r.abort();
    const resposta = await r.fetch().catch(() => null); // null: a página fechou no meio
    if (resposta) await r.fulfill({ response: resposta, headers: { ...resposta.headers(), "x-dados-de": ABRIU } });
  });
  await page.goto(app.url("/execucoes"));
  await expect(linhas(page).first()).toBeVisible();
  return { fora: (v: boolean) => void (caida = v), pedidos: () => pedidos };
}

test("AV-1: o painel fora do ar por 11 s, como ao se atualizar, não mostra aviso, e a tela volta a se atualizar sozinha", async ({ page, start }) => {
  const app = await start();
  const lista = await abrir(page, app);
  lista.fora(true);
  const antes = lista.pedidos();
  dadoNovo(app, "msg-calma");
  await expect.poll(lista.pedidos).toBeGreaterThan(antes);
  for (let s = 0; s < 11; s += 2) {
    const n = lista.pedidos();
    await page.clock.runFor(2_100);
    await expect.poll(lista.pedidos, "segue pedindo a cada 2 s").toBeGreaterThan(n);
    await expect(aviso(page), `${s + 2} s fora do ar`).toHaveCount(0);
  }
  await expect(linhas(page).first(), "a lista continua à vista").toBeVisible();
  lista.fora(false);
  const volta = page.waitForResponse((r) => r.url().includes("/api/runs?") && r.ok());
  await page.clock.runFor(2_100);
  await volta;
  await expect(aviso(page)).toHaveCount(0);
});

test("AV-2: com 20 s sem resposta, a pílula diz de que horário são os números, sem a faixa, e volta quando a resposta volta", async ({ page, start }) => {
  const app = await start();
  const lista = await abrir(page, app);
  lista.fora(true);
  const antes = lista.pedidos();
  dadoNovo(app, "msg-velha");
  await expect.poll(lista.pedidos).toBeGreaterThan(antes);
  await page.clock.fastForward(21_000);
  // /execucoes tem pílula: duas falhas seguidas já são "parado" (F45 item 3), e a faixa .stale não aparece
  const pilula = page.locator(".ao-pilula");
  await expect(pilula).toHaveAttribute("data-estado", "parado");
  await expect(pilula).toContainText("Sem atualizar");
  await expect(page.locator(".ao-hora")).toHaveText("12:15:00");
  await expect(aviso(page)).toHaveCount(0);
  await expect(linhas(page).first(), "os números de antes continuam à vista").toBeVisible();
  lista.fora(false);
  await page.clock.runFor(2_100);
  await expect(pilula).toHaveAttribute("data-estado", "vivo");
  await expect(aviso(page)).toHaveCount(0);
});

test("AV-3: uma resposta que leva 12 s chega à tela, sem ser jogada fora nem pedida de novo", async ({ page, start }) => {
  const app = await start();
  await page.clock.install({ time: new Date("2026-12-23T15:15:00.000Z") });
  await page.route("**/api/stream", () => {}); // sem aviso ao vivo: notícia nova pediria a lista outra vez, com razão
  let solta = () => {};
  const presa = new Promise<void>((ok) => (solta = ok));
  let pedidos = 0;
  await page.route(LISTA, async (r) => {
    pedidos++;
    await presa;
    await r.continue().catch(() => {});
  });
  await page.goto(app.url("/execucoes"));
  await expect.poll(() => pedidos).toBeGreaterThan(0);
  const primeira = pedidos;
  await page.clock.fastForward(12_000);
  await page.clock.runFor(3_000);
  solta();
  await expect(linhas(page).first()).toBeVisible();
  expect(pedidos, "nenhum pedido repetido").toBe(primeira);
  await expect(aviso(page)).toHaveCount(0);
});
