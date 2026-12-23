// F34 painel-vivo: o navegador só dá seis conexões por site, somando todas as abas do painel. A aba escondida solta a dela, e a que está à vista nunca fica sem dados. Dados fictícios.
import { join } from "node:path";
import type { BrowserContext, Page } from "@playwright/test";
import { type App, asstRow, expect, test, writeRows } from "./app";

const linhas = (page: Page) => page.getByTestId("run-nome");
const sinal = (page: Page) => page.getByTestId("aviso-conexao").getByRole("status");
/** Uma linha nova na conversa: o servidor avisa quem está ligado. */
const dadoNovo = (app: App, id: string) => writeRows(join(app.dir, "claude", "f-sup", "sup-main.jsonl"), [asstRow("sup-main", "2026-12-12T13:21:00.000Z", id, 100_000, "claude-opus-5-5")]);
const listaNova = (page: Page) => page.waitForResponse((r) => r.url().includes("/api/runs?") && r.ok(), { timeout: 15_000 });

/** No Chromium sem janela toda aba conta como à vista: aqui o teste diz qual está escondida, com o mesmo evento do navegador. */
async function novaAba(contexto: BrowserContext, url: string): Promise<Page> {
  const page = await contexto.newPage();
  await page.addInitScript(() => Object.defineProperty(document, "visibilityState", { configurable: true, get: () => ((window as any).__escondida ? "hidden" : "visible") }));
  await page.goto(url, { waitUntil: "commit", timeout: 20_000 }); // sem conexão livre, a página nem começa a abrir
  return page;
}
const esconde = (page: Page, sim: boolean) =>
  page.evaluate((v) => {
    (window as any).__escondida = v;
    document.dispatchEvent(new Event("visibilitychange"));
  }, sim);

test("AB-1: com oito abas do painel abertas, a que está à vista recebe os dados e se atualiza sozinha; a primeira, ao voltar à vista, também", async ({ browser, start }) => {
  const app = await start();
  const contexto = await browser.newContext({ viewport: { width: 1248, height: 790 } });
  const abas: Page[] = [];
  for (let i = 1; i <= 8; i++) {
    if (abas.length) await esconde(abas.at(-1)!, true);
    abas.push(await novaAba(contexto, app.url("/execucoes")));
    await expect(linhas(abas.at(-1)!).first(), `a aba ${i} mostra a lista`).toBeVisible();
  }
  const [primeira, oitava] = [abas[0], abas[7]];
  await expect(sinal(oitava)).toHaveText(/^ao vivo/);
  const nova = listaNova(oitava);
  dadoNovo(app, "msg-nova");
  await nova;
  await esconde(oitava, true);
  const volta = listaNova(primeira);
  await esconde(primeira, false);
  await volta;
  await expect(sinal(primeira)).toHaveText(/^ao vivo/);
  await contexto.close();
});

const segundosDoDia = (hora: string) => {
  const [, h, m, s] = /(\d\d):(\d\d):(\d\d)$/.exec(hora) ?? [];
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
};
/** A hora do sinal e a de agora em Brasília, em segundos do dia. */
const horaDoSinal = async (page: Page) => segundosDoDia((await sinal(page).textContent()) ?? "");
const BRASILIA = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const agora = () => segundosDoDia(BRASILIA.format(new Date()));
/** Segundos de `a` até `b`, também na virada do dia. */
const passou = (a: number, b: number) => ((b - a + 129_600) % 86_400) - 43_200;
for (const caminho of ["/factories", "/factories/sem-factory"]) {
  test(`AB-2: ${caminho} diz de que hora são os números, e a hora anda sozinha quando chega dado novo`, async ({ page, start }) => {
    const app = await start();
    // a hora é a que o servidor diz, ou a da chegada: as duas são a de verdade, então o relógio da página parte dela
    await page.clock.install({ time: new Date() });
    await page.goto(app.url(caminho));
    await expect(page.getByTestId("factory-faixa")).toBeVisible();
    await expect(sinal(page)).toHaveText(/^ao vivo · dados de \d\d:\d\d:\d\d$/);
    const antes = await horaDoSinal(page);
    expect(Math.abs(passou(antes, agora())), "a hora de Brasília dos números, que acabaram de chegar").toBeLessThan(30);
    await page.waitForTimeout(1_100); // a conta nova começa em outro segundo
    // menos que os 35 s em que a conexão calada conta como morta
    await page.clock.fastForward(20_000);
    dadoNovo(app, "msg-hora");
    await expect.poll(async () => passou(antes, await horaDoSinal(page)), { timeout: 15_000 }).toBeGreaterThan(0);
    await expect(sinal(page)).toHaveText(/^ao vivo · dados de/);
  });
}

test("AB-3: o sinal fica na linha dos botões, à direita, e não empurra nada; a 390 px passa para baixo, sem rolar a página de lado", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, altura, junto] of [[1248, 790, true], [984, 662, true], [390, 800, false]] as const) {
    const page = await (await browser.newContext({ viewport: { width: largura, height: altura } })).newPage();
    await page.goto(app.url("/factories"));
    await expect(page.getByTestId("factory-faixa")).toBeVisible();
    await expect(sinal(page)).toHaveText(/^ao vivo · dados de/);
    const botoes = (await page.getByRole("group", { name: "Período" }).boundingBox())!;
    const aviso = (await page.getByTestId("aviso-conexao").boundingBox())!;
    const faixa = (await page.getByTestId("factory-faixa").boundingBox())!;
    if (junto) {
      expect(Math.abs(aviso.y + aviso.height / 2 - (botoes.y + botoes.height / 2)), `${largura}: no meio da linha`).toBeLessThanOrEqual(1);
      expect(aviso.x, `${largura}: depois dos botões`).toBeGreaterThan(botoes.x + botoes.width);
      expect(faixa.y - (botoes.y + botoes.height), `${largura}: os números não descem`).toBe(12);
    } else expect(aviso.y, `${largura}: embaixo dos botões`).toBeGreaterThanOrEqual(botoes.y + botoes.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${largura}: sem rolagem de lado`).toBe(true);
    await page.context().close();
  }
});

test("AB-4: quando o servidor diz de que hora são os números, o sinal mostra essa hora, e não a da chegada", async ({ page, start }) => {
  const app = await start();
  await page.route("**/api/factories?*", async (r) => {
    const resposta = await r.fetch();
    await r.fulfill({ response: resposta, headers: { ...resposta.headers(), "x-dados-de": "2026-12-12T10:20:30.000Z" } });
  });
  await page.goto(app.url("/factories"));
  await expect(page.getByTestId("factory-faixa")).toBeVisible();
  await expect(sinal(page)).toHaveText("ao vivo · dados de 07:20:30");
});
