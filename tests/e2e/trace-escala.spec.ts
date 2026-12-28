// Cobertura determinística da escala e da navegação com a cena inteiramente sintética.
import { expect, test } from "./app";
import { cena, TRACE_ID, passosDe58, ferramenta, trace } from "./trace-na-ordem-cena";

const url = (app: { url: (p: string) => string }) => app.url(`/traces/${TRACE_ID}`);

test("A-1: dois traces, curto e longo, conservam escala, ordem/hierarquia e recolhimento", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 900 });
  for (const [nome, inicio, duracao, janela] of [["curto", 100, 100, 1_000], ["longo", 10_000, 20_000, 100_000]] as const) {
    const dados = passosDe58();
    // Em cada trace, início/janela e duração/janela definem x e largura. Esperado: x=10%, largura=20%; tolerância 1 px.
    dados.passos = [{ id: nome, kind: "modelo", inicioMs: inicio, duracaoMs: duracao, erro: false, frase: { tipo: "texto", texto: nome }, tokens: 1, nanoUsd: 0, tem: { entrada: true, saida: true }, resumo: nome, filhos: [ferramenta(`filho-${nome}`, inicio + 10, { tipo: "leu", arquivo: "x.ts", pasta: "src" })] }];
    dados.total = 2;
    const traceDaCena = { ...trace, startedAt: "2026-12-13T12:00:00.000Z", endedAt: new Date(Date.parse("2026-12-13T12:00:00.000Z") + janela).toISOString(), durationMs: janela };
    await cena(page, { passos: dados, trace: traceDaCena });
    await page.goto(url(app));
    const linhas = page.getByTestId("passo");
    await expect(linhas).toHaveCount(2);
    await expect(linhas.nth(0)).toHaveAttribute("data-id", nome);
    await expect(linhas.nth(1)).toHaveAttribute("data-nivel", "1");
    const barra = await linhas.first().getByTestId("passo-barra").boundingBox();
    const pista = await linhas.first().getByTestId("passo-barra").locator("..").boundingBox();
    expect(barra && pista).not.toBeNull();
    expect(Math.abs(barra!.x - pista!.x - pista!.width * 0.1)).toBeLessThanOrEqual(1);
    expect(Math.abs(barra!.width - pista!.width * (duracao / janela))).toBeLessThanOrEqual(1);
    await linhas.first().getByRole("button", { name: /Ocultar.*passo dentro/ }).click();
    await expect(page.getByTestId("passo")).toHaveCount(1);
    await page.goto(url(app));
  }
});

test("A-2: detalhe navega pai, filho e volta à linha com clique e teclado", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(url(app));
  for (const meio of ["mouse", "keyboard"] as const) {
    if (meio === "keyboard") { await cena(page); await page.goto(url(app) + "?span=f3-1"); }
    else await page.goto(url(app) + "?span=f3-1");
    await expect(page).toHaveURL(/span=f3-1/);
    const linha = page.locator('[data-testid="passo"][data-id="f3-1"]');
    const paiLink = linha.getByTestId("span-pai");
    await expect(paiLink).toBeVisible();
    await expect(paiLink).toHaveAttribute("href", /span=m3/);
    if (meio === "mouse") await paiLink.click(); else { await paiLink.focus(); await page.keyboard.press("Enter"); }
    await expect(page).toHaveURL(/span=m3/);
    const linhaPai = page.locator('[data-testid="passo"][data-id="m3"]');
    const filhoLink = linhaPai.locator('[data-testid="span-filho"][href$="?span=f3-1"]');
    await expect(filhoLink).toBeVisible();
    await expect(filhoLink).toHaveAttribute("href", /span=f3-1/);
    if (meio === "mouse") await filhoLink.click(); else { await filhoLink.focus(); await page.keyboard.press("Enter"); }
    await expect(page).toHaveURL(/span=f3-1/);
    const voltar = linha.getByTestId("span-voltar");
    await expect(voltar).toBeVisible();
    if (meio === "mouse") {
      await voltar.click();
      await expect(page).toHaveURL(/#passo-f3-1$/);
      await expect(linha).toBeVisible();
    } else {
      await page.keyboard.press("Escape");
    }
    await expect(linha).toBeFocused();
  }
});

test("A-3: nomes extensos não criam rolagem horizontal em 390/1272 px nos três idiomas", async ({ page, start }) => {
  const app = await start();
  const dados = passosDe58();
  const nome = "Agente sintético com nome deliberadamente muito longo para exercitar quebra de linha e largura disponível";
  dados.passos[0].frase = { tipo: "texto", texto: nome };
  dados.passos[0].resumo = nome;
  await cena(page, { passos: dados });
  for (const width of [390, 1272]) {
    await page.setViewportSize({ width, height: 900 });
    for (const idioma of ["pt", "es", "en"]) {
      await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
      await page.goto(url(app));
      await expect(page.getByTestId("passo-nome").filter({ hasText: nome }).first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const titulo = await page.getByTestId("passo-nome").filter({ hasText: nome }).first().boundingBox();
      const resumo = await page.locator('[data-testid="passo"][data-id="m1"] [data-testid="passo-resumo"]').boundingBox();
      expect(titulo && resumo).not.toBeNull();
      expect(titulo!.y + titulo!.height).toBeLessThanOrEqual(resumo!.y + 1);
      const spans = page.locator('[data-testid="span-pai"], [data-testid="span-filho"]');
      if (await spans.count() > 1) {
        const caixas = await spans.evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; }));
        for (let i = 0; i < caixas.length; i++) for (let j = i + 1; j < caixas.length; j++) {
          const a = caixas[i]!, b = caixas[j]!;
          expect(a.bottom <= b.top || b.bottom <= a.top || a.right <= b.left || b.right <= a.left, "span pai/filho não colidem").toBeTruthy();
        }
      }
    }
  }
});

test("A-4: controles de conteúdo, metadados agregados e JSON do passo", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(url(app));
  const linha = page.locator('[data-testid="passo"][data-id="m1"]');
  await linha.getByRole("button", { name: "Entrada", exact: true }).click();
  await expect(linha.locator('[data-parte="entrada"]')).toContainText("Entrada do passo m1");
  await linha.getByRole("button", { name: "Tudo", exact: true }).click();
  await expect(linha.locator('[data-parte="saida"]')).toContainText("Saída do passo m1");
  const meta = linha.locator('[data-parte="metadados"]');
  await expect(meta.getByRole("button", { name: /^Dados brutos · JSON/ })).toBeVisible();
  await expect(meta.getByRole("link", { name: "Baixar JSON" })).toHaveAttribute("href", `/api/traces/${TRACE_ID}/json?passo=m1`);
});
