// Folha B, A-5, R-11, R-12 e R-13: cada situação da tabela do anexo B dá a frase e a marca certas; a leitura parada aparece sozinha; falha da busca tem Tentar de novo.
import { expect, test } from "./app";
import { abreEm, AGORA, ha, leitura } from "./fontes-leitura";

const CASOS = [
  { nome: "parada", situacao: { tipo: "parada" as const, desde: ha(150) }, frase: /A leitura parou em \d{2}:\d{2}\. Os números das outras abas podem estar menores que o real\./, marca: "⚠" },
  { nome: "sumiu", situacao: { tipo: "sumiu" as const, fonte: "claude" as const }, frase: /O painel não encontra mais a pasta do Claude Code\. O que ele fizer agora não aparece nas outras abas\./, marca: "⚠" },
  { nome: "nao-abriu", situacao: { tipo: "nao-abriu" as const, quantos: 4 }, frase: /4 arquivos não abriram\. O que está neles não aparece nas outras abas\./, marca: "⚠" },
  { nome: "orca", situacao: { tipo: "orca" as const, desde: ha(150) }, frase: /O Orca não responde desde \d{2}:\d{2}\. Tarefas e conversas dos bots estão paradas nesse ponto\./, marca: "◐" },
  { nome: "primeira", situacao: { tipo: "primeira" as const, quantos: 37 }, frase: /Lendo pela primeira vez: 37 arquivos até agora\. As outras abas ainda estão incompletas\./, marca: "◐" },
  { nome: "vazio", situacao: { tipo: "vazio" as const }, frase: /Nenhum registro encontrado ainda\. Quando um agente trabalhar neste computador, ele aparece aqui\./, marca: "○" },
  { nome: "em-dia", situacao: { tipo: "em-dia" as const, quando: ha(4) }, frase: /Tudo em dia\. A última novidade chegou há 4 segundos\./, marca: "✓" },
];

for (const caso of CASOS) {
  test(`A-5: situação ${caso.nome} dá a frase e a marca certas`, async ({ browser, start }) => {
    const app = await start();
    const page = await abreEm(browser, app.url("/ingestao"), "pt", { situacao: caso.situacao });
    const situacao = page.getByTestId("fontes-situacao");
    await expect(situacao).toContainText(caso.frase);
    await expect(situacao).toContainText(caso.marca);
    await page.context().close();
  });
}

test("R-12 (E-4): parada diz o que fazer, com npm run start em <code>, e a dica fica em 14/20", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt", { situacao: { tipo: "parada", desde: ha(150) } });
  const situacao = page.getByTestId("fontes-situacao");
  await expect(situacao).toContainText("Para voltar a ler, feche o painel e abra de novo com npm run start.");
  await expect(situacao.locator("code", { hasText: "npm run start" })).toHaveCount(1);
  const dica = page.locator("p", { hasText: "Para voltar a ler" });
  await expect(dica).toBeVisible();
  expect(await dica.evaluate((e) => { const x = getComputedStyle(e); return [parseFloat(x.fontSize), parseFloat(x.lineHeight)]; })).toEqual([14, 20]);
  await page.context().close();
});

test("A-5: a leitura parada aparece sozinha em até 20 s depois do limite, sem recarregar", async ({ browser, start }) => {
  const app = await start();
  const contexto = await browser.newContext({ colorScheme: "dark", viewport: { width: 1272, height: 649 } });
  await contexto.addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: new URL("/", app.url("/")).href }]);
  const page = await contexto.newPage();
  // relógio inventado: o navegador começa em AGORA e `avancado` anda junto com o relógio do navegador.
  // Regra do servidor (src/server/fontes.ts): parada quando agora - conferido > 120 000 ms. conferido = AGORA (última volta).
  let avancado = 0;
  await page.clock.install({ time: new Date(AGORA) });
  await page.route(/\/api\/ingest/, (route) => {
    const agora = new Date(Date.parse(AGORA) + avancado).toISOString();
    const parada = avancado > 120_000;
    return route.fulfill({ json: { leitura: leitura({ agora, conferido: AGORA, situacao: parada ? { tipo: "parada", desde: AGORA } : { tipo: "em-dia", quando: ha(4) } }) } });
  });
  await page.goto(app.url("/ingestao"));
  await expect(page.getByTestId("fontes-situacao")).toContainText("Tudo em dia");
  avancado = 121_000; // 121 s depois da última volta: passou do limite de 120 000 ms
  await page.clock.runFor(20_000); // a batida da página é de 15 s: em 20 s há pelo menos um pedido
  await expect(page.getByTestId("fontes-situacao")).toContainText("A leitura parou em");
  await contexto.close();
});

test("A-5: situação exclusiva: a página mostra só a frase da situação recebida, mesmo com avisos de outro motivo", async ({ browser, start }) => {
  const app = await start();
  // pela ordem do servidor a parada vence: o aviso de arquivo que não abriu não vira frase própria
  const page = await abreEm(browser, app.url("/ingestao"), "pt", { situacao: { tipo: "parada", desde: ha(150) }, avisos: [{ id: "nao-abriu", tipo: "nao-abriu", nome: null, linhas: 4, desde: ha(600), efeito: "mexe", exemplos: [] }] });
  const situacao = page.getByTestId("fontes-situacao");
  await expect(situacao).toContainText("A leitura parou em");
  await expect(situacao).not.toContainText("arquivos não abriram");
  await page.context().close();
});

test("R-13: falha da busca não mostra Tudo em dia; Tentar de novo refaz o pedido", async ({ browser, start }) => {
  const app = await start();
  let falhar = true;
  const page = await abreEm(browser, app.url("/ingestao"), "pt", () => ({}));
  await page.unroute(/\/api\/ingest/);
  await page.route(/\/api\/ingest/, (route) => (falhar ? route.fulfill({ status: 500, body: "x" }) : route.fulfill({ json: { leitura: leitura() } })));
  await page.reload();
  await expect(page.getByTestId("estado")).toHaveAttribute("data-tipo", "erro");
  await expect(page.getByText("Tudo em dia")).toHaveCount(0);
  falhar = false;
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByTestId("fontes-situacao")).toContainText("Tudo em dia");
  await page.context().close();
});
