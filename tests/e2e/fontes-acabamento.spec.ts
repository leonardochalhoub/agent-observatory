// Folha E (ingestao-acabamento): casos novos. Títulos com prefixo AC-. Caminhos e nomes inventados (fx/, loja-aurora).
import type { Aviso } from "../../src/lib/fontes";
import { expect, test } from "./app";
import { abreEm, AGORA, caixa, ha, leitura } from "./fontes-leitura";

const LONGO = "~/.claude/projects/loja-aurora-vitrine/a1b2c3d4-0000-4000-8000-0000000610e8.jsonl";
const aviso = (over: Partial<Aviso>): Aviso => ({ id: "quebrada", tipo: "quebrada", nome: null, linhas: 1, desde: null, efeito: "sem-dado", exemplos: [{ arquivo: LONGO, linha: 3 }], ...over });

test("AC-1 (E-1): o caminho sai inteiro, em letra de código de 12 px, e Copiar copia arquivo:linha", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt", { avisos: [aviso({})] }, { largura: 1272, altura: 649 });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByTestId("fontes-avisos").locator("summary").click();
  await page.getByRole("button", { name: "Ver arquivo e linha" }).click();
  const linha = page.getByTestId("fontes-exemplo").first();
  const codigo = linha.locator("code");
  await expect(codigo).toHaveText(`${LONGO}:3`);
  // 12 px da letra de código; overflow-wrap: anywhere para o caminho quebrar sem estourar a coluna
  expect(await codigo.evaluate((e) => { const x = getComputedStyle(e); return [x.fontSize, x.overflowWrap]; })).toEqual(["12px", "anywhere"]);
  // Copiar: 24 × 24 no mínimo; a 1272 px (≥ 1200) o piso de 44 não vale
  const copiar = linha.getByRole("button", { name: "Copiar" });
  const b = await copiar.boundingBox();
  expect(b!.width).toBeGreaterThanOrEqual(24);
  expect(b!.height).toBeGreaterThanOrEqual(24);
  await copiar.click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`${LONGO}:3`);
  await page.context().close();
});

test("AC-2 (E-2): novo e consumo mostram o tipo em <code> depois do título, ou 'sem tipo' quando não há nome", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt", {
    avisos: [
      aviso({ id: "novo:tipo-x", tipo: "novo", nome: "tipo-x", efeito: "nao-mexe", linhas: 7 }),
      aviso({ id: "novo", tipo: "novo", nome: null, efeito: "nao-mexe", linhas: 5 }),
      aviso({ id: "consumo:tipo-y", tipo: "consumo", nome: "tipo-y", efeito: "mexe", linhas: 2 }),
      aviso({ id: "quebrada", tipo: "quebrada", nome: null, efeito: "sem-dado", linhas: 1 }),
    ],
  });
  await page.getByTestId("fontes-avisos").locator("summary").click();
  await expect(page.locator('[data-testid="fontes-aviso"][data-tipo="novo"] p code')).toHaveCount(1);
  await expect(page.locator('[data-testid="fontes-aviso"][data-tipo="novo"] p code')).toHaveText("tipo-x");
  const semNome = page.locator('[data-testid="fontes-aviso"][data-tipo="novo"]').filter({ hasNotText: "tipo-x" });
  await expect(semNome.locator("p").first()).toContainText("sem tipo"); // o 1.º p é o título
  await expect(semNome.locator("p code")).toHaveCount(0);
  await expect(page.locator('[data-testid="fontes-aviso"][data-tipo="consumo"] p code')).toHaveText("tipo-y");
  await expect(page.locator('[data-testid="fontes-aviso"][data-tipo="quebrada"] p code')).toHaveCount(0); // quebrada não leva tipo
  await page.context().close();
});

test("AC-3 (E-3): só a troca de situação fica em aria-live; a frase com 'há N segundos' fica fora dele", async ({ browser, start }) => {
  const app = await start();
  const contexto = await browser.newContext({ colorScheme: "dark", viewport: { width: 1272, height: 649 } });
  await contexto.addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: new URL("/", app.url("/")).href }]);
  const page = await contexto.newPage();
  // relógio inventado, como em fontes-situacoes: parada quando agora - conferido > 120 000 ms
  let avancado = 0;
  await page.clock.install({ time: new Date(AGORA) });
  await page.route(/\/api\/ingest/, (route) => {
    const parada = avancado > 120_000;
    const agora = new Date(Date.parse(AGORA) + avancado).toISOString();
    return route.fulfill({ json: { leitura: leitura({ agora, conferido: AGORA, situacao: parada ? { tipo: "parada", desde: AGORA } : { tipo: "em-dia", quando: ha(4) } }) } });
  });
  await page.goto(app.url("/ingestao"));
  const viva = page.locator("main").locator(`[role="status"]:not(.ao-vivo *), [aria-live]:not(.ao-vivo *)`); // a barra de cima tem o aviso dela (idioma); a pílula, o dela (só fala em falha e na volta)
  await expect(viva).toHaveCount(1); // o único aviso ao leitor de tela
  await expect(viva).toHaveText("Tudo em dia."); // sem o contador
  await expect(page.getByTestId("fontes-situacao")).toContainText("há 4 segundos"); // a frase visível segue com o contador
  await expect(viva.getByText("há 4 segundos")).toHaveCount(0);
  avancado = 121_000; // 121 s: passou do limite
  await page.clock.runFor(20_000); // a batida da página é de 15 s
  await expect(viva).toContainText("A leitura parou em");
  await expect(viva).toHaveCount(1);
  await contexto.close();
});

test("AC-4 (E-4): parada: npm run start em <code>, e Copiar copia o comando", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt", { situacao: { tipo: "parada", desde: ha(150) } });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const situacao = page.getByTestId("fontes-situacao");
  await expect(situacao.locator("code")).toHaveText("npm run start");
  await expect(situacao).toContainText("Para voltar a ler, feche o painel e abra de novo com npm run start.");
  await situacao.getByRole("button", { name: "Copiar" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("npm run start");
  await page.context().close();
});

test("AC-5 (E-5, E-6): 'Como o painel lê' tem no máximo 720 px, e o passo 4 novo nos três idiomas", async ({ browser, start }) => {
  const app = await start();
  for (const [idioma, passo] of [["pt", "Substitui senhas e chaves conhecidas por um aviso"], ["es", "Sustituye contraseñas y claves conocidas por un aviso"], ["en", "Replaces known passwords and keys with a notice"]] as const) {
    const page = await abreEm(browser, app.url("/ingestao"), idioma);
    await expect(page.getByTestId("fontes-caminho").locator("ol li").nth(3)).toHaveText(passo); // o 4.º dos 5 passos
    const larguras = await page.getByTestId("fontes-como").locator("ul").evaluateAll((us) => us.map((u) => getComputedStyle(u).maxWidth));
    expect(larguras.length, idioma).toBeGreaterThan(0);
    expect(larguras, idioma).toEqual(larguras.map(() => "720px")); // 720 px: teto do E-5
    await page.context().close();
  }
});

test("AC-6 (E-4, A-3): parada a 1272 × 649 cabe: a tabela das fontes termina antes de 649 e o rodapé fica na rolagem, nos três idiomas", async ({ browser, start }) => {
  const app = await start();
  // a janela tem 649 px: y + altura da tabela e da quarta fonte ≤ 649; o rodapé começa em y ≥ 649. A dica da parada soma o Copiar; a prova é a caixa medida.
  for (const idioma of ["pt", "es", "en"] as const) {
    const page = await abreEm(browser, app.url("/ingestao"), idioma, { situacao: { tipo: "parada", desde: ha(150) } }, { largura: 1272, altura: 649 });
    for (const id of ["fontes-lista", "fonte-orca"]) {
      const b = await caixa(page, id);
      expect(b.y + b.height, `${idioma} ${id}`).toBeLessThanOrEqual(649);
    }
    expect((await caixa(page, "rodape")).y, `${idioma} rodapé`).toBeGreaterThanOrEqual(649);
    await page.context().close();
  }
});

test("AC-7 (E-1): a 390 px o Copiar tem 44 px de altura, e a página não rola para o lado", async ({ browser, start }) => {
  const app = await start();
  const page = await abreEm(browser, app.url("/ingestao"), "pt", { avisos: [aviso({})] }, { largura: 390, altura: 844 });
  await page.getByTestId("fontes-avisos").locator("summary").click();
  await page.getByRole("button", { name: "Ver arquivo e linha" }).click();
  const copiar = page.getByTestId("fontes-exemplo").first().getByRole("button", { name: "Copiar" });
  const b = await copiar.boundingBox();
  expect(b!.height, "altura do Copiar a 390").toBeGreaterThanOrEqual(44); // 44 px abaixo de 1200 px
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "rolagem para o lado").toBe(true);
  await page.context().close();
});
