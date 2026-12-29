import { expect, test } from "./app";
import { cena } from "./dashboard-cena";
import type { Locator } from "@playwright/test";

const destinos = { custo: "custo", tarefas: "tarefas", execucoes: "agentes", aceite: "aceite" };
const fontesDosDados = { pt: "Fontes dos Dados", en: "Data Sources", es: "Fuentes de datos" };
const rotasFontesDosDados = { pt: "/ingestao", en: "/ingestion", es: "/ingesta" };

async function confereFontesDosDados(meta: Locator, idioma: keyof typeof fontesDosDados = "pt") {
  const link = meta.getByRole("link", { name: fontesDosDados[idioma], exact: true });
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAttribute("href", rotasFontesDosDados[idioma]);
  const style = await link.evaluate((el) => {
    const linkBox = el.getBoundingClientRect();
    const regionBox = el.closest('[role="region"]')!.getBoundingClientRect();
    return {
      size: parseFloat(getComputedStyle(el).fontSize),
      offset: Math.abs(linkBox.left + linkBox.width / 2 - regionBox.left - regionBox.width / 2),
      height: linkBox.height,
    };
  });
  expect(style.size).toBeLessThanOrEqual(14);
  expect(style.offset).toBeLessThan(3);
  return style.height;
}

async function confereCalculoEHora(meta: Locator) {
  const calculo = meta.locator("dd").filter({ hasText: /Significado.*Regra/s });
  await expect(calculo.locator("p")).toHaveCount(1);
  await expect(calculo.locator("p")).toContainText(/Significado.+Regra/s);
  await expect(meta.getByText("Hora da leitura", { exact: true }).locator("+ dd")).toHaveText("22/12/2026 19:00:00");
}

test("A-1: cinco indicadores abrem metadados e a fonte correspondente no mesmo cartão", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  const pedidos: URLSearchParams[] = [];
  let liberaCusto!: () => void;
  const esperaCusto = new Promise<void>((resolve) => { liberaCusto = resolve; });
  await page.route(/\/api\/provenance\?.*amostra=1/, async (route) => {
    await esperaCusto;
    await route.continue();
  });
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/provenance") pedidos.push(url.searchParams);
  });
  await page.goto(app.url("/"));
  await expect(page.getByTestId("dashboard-periodo")).toContainText("dados de 22/12 19:00");
  for (const [id, lista] of Object.entries(destinos)) {
    const card = page.getByTestId(`indicador-${id}`);
    await expect(card.getByTestId("ver-fonte")).toHaveCount(0);
    await card.locator(".indicador-info").click();
    const meta = card.getByRole("region");
    await expect(meta.getByText("Fonte", { exact: true })).toBeVisible();
    if (id === "custo") {
      try {
        await expect(meta).toContainText("Registros de chamadas aos modelos no período");
        await expect(meta).toContainText("tokens × preço vigente");
        await expect(meta).not.toContainText("Carregando");
      } finally {
        liberaCusto();
      }
    } else if (id === "tarefas") {
      await expect(meta).toContainText("Cartões da coluna Concluída com término no período");
    } else if (id === "aceite") {
      await expect(meta).toContainText("Primeira tentativa de cada folha no período");
    }
    await confereCalculoEHora(meta);
    await expect(meta.locator("code")).toHaveCount(0);
    await expect(meta).not.toContainText("factory/runs.jsonl");
    const link = meta.getByRole("link", { name: "Abrir lista" });
    await expect(link).toHaveAttribute("href", new RegExp(`^/lista/${lista}[?]periodo=`));
    await expect(link).toHaveAttribute("href", (await card.locator(".indicador-numero a").getAttribute("href"))!);
    await confereFontesDosDados(meta);
    await page.keyboard.press("Escape");
  }
  expect(pedidos.map((q) => [q.get("field"), q.get("amostra")])).toEqual([["usd", "1"]]);
  const tempo = page.getByTestId("tempos-faixa");
  await expect(tempo.getByTestId("ver-fonte")).toHaveCount(0);
  await tempo.locator(".indicador-info").click();
  const meta = tempo.getByRole("region");
  await expect(meta).toHaveClass(/indicador-meta-acabamento/);
  await expect(meta).toContainText("Registros de trabalho de agentes e conversas");
  await confereCalculoEHora(meta);
  await expect(meta.getByRole("link", { name: "Abrir lista de Tempo dos agentes", exact: true })).toHaveAttribute("href", /\/lista\/horas\?parte=agentes(?:&|$)/);
  await confereFontesDosDados(meta);
  await page.keyboard.press("Escape");
  await expect(page.locator("footer").getByRole("link", { name: "De onde vêm os dados", exact: true })).toHaveAttribute("href", "/ingestao");
});

test("A-2: hover e foco mostram metadados, Esc fecha e restaura o foco, toque não navega e número mantém destino", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/"));
  const card = page.getByTestId("indicador-custo");
  const numero = card.locator(".indicador-numero").getByRole("link");
  const destino = await numero.getAttribute("href");
  await expect(numero).toHaveAttribute("href", /\/lista\/custo\?/);
  const info = card.locator(".indicador-info");
  await card.hover({ position: { x: 3, y: 3 } });
  await expect(card.getByText(/regra|rule/i)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card.getByText(/regra|rule/i)).toBeHidden();
  await expect(info).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.mouse.move(0, 0);
  await page.keyboard.press("Tab");
  await expect(info).toBeFocused();
  await expect(card.getByRole("region")).toBeVisible();
  await expect(numero).toHaveAttribute("href", destino!);
});

test("A-3: valor vazio de origem conhecida diz Sem dado e o link geral é pequeno e centralizado no cartão", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/"));
  await page.getByTestId("tempos-faixa").locator(".indicador-info").click();
  const meta = page.getByTestId("tempos-faixa").getByRole("region");
  await expect(meta.locator(".indicador-meta-valor")).toHaveText("Sem dado");
  await confereFontesDosDados(meta);
});

test("A-4: PT, EN e ES, claro e escuro, mantêm cartões e metadados legíveis; toque mede 44 px", async ({ browser, start }) => {
  const app = await start();
  for (const idioma of ["pt", "en", "es"] as const) for (const colorScheme of ["light", "dark"] as const) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme, hasTouch: true, locale: idioma });
    await context.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    const page = await context.newPage();
    await cena(page);
    await page.goto(app.url("/"));
    await expect(page.getByTestId("indicador-custo")).toBeVisible();
    const card = page.getByTestId("indicador-custo");
    const info = card.locator(".indicador-info");
    const url = page.url();
    await info.tap();
    await expect(page).toHaveURL(url);
    const meta = page.locator(`[id="${await info.getAttribute("aria-controls")}"]`);
    await expect(meta.getByText({ pt: "Regra", en: "Rule", es: "Regla" }[idioma], { exact: true })).toBeVisible();
    expect(await info.evaluate((e) => e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    const link = meta.getByRole("link", { name: idioma === "en" ? /^Open list for / : /^Abrir lista de / });
    expect(await link.evaluate((e) => e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    expect(await confereFontesDosDados(meta, idioma)).toBeGreaterThanOrEqual(44);
    await context.close();
  }
});

test("A-5: em 1272 × 649 os cartões abertos não aumentam a altura e listas preservam fontes", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await cena(page);
  await page.goto(app.url("/"));
  const before = await page.locator("html").evaluate((e) => e.scrollHeight);
  await page.getByTestId("indicador-custo").locator(".indicador-info").click();
  const meta = page.getByTestId("indicador-custo").getByRole("region");
  await expect(meta).toBeVisible();
  const after = await page.locator("html").evaluate((e) => e.scrollHeight);
  expect(before).toBeLessThanOrEqual(649);
  expect(after).toBe(before);
  await confereFontesDosDados(meta);
  await page.goto(app.url("/lista/custo?periodo=mes"));
  await expect(page.getByTestId("ver-fonte")).toBeVisible();
});

test("A-5: acabamento desktop reposiciona o painel de 425 px, rola só o corpo e deixa as ações no rodapé", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await cena(page);
  await page.route(/\/api\/provenance\?.*amostra=1/, (route) => route.fulfill({
    json: { rule: "Cada chamada entra uma vez. ".repeat(160), source: "Registros de chamadas aos modelos no período", items: [] },
  }));
  await page.goto(app.url("/"));
  const card = page.getByTestId("indicador-custo");
  const info = card.locator(".indicador-info");
  const altura = () => page.evaluate(() => document.documentElement.scrollHeight);
  const aceitas = page.getByTestId("indicador-aceite");
  await expect(aceitas.locator(".indicador-numero")).toContainText("81%");
  expect(await altura()).toBe(649);
  await aceitas.locator(".indicador-info").click();
  const curto = page.getByRole("region", { name: "Aceitas na 1ª tentativa" });
  await expect(curto).toContainText("Primeira tentativa de cada folha no período");
  expect((await curto.boundingBox())!.height).toBeLessThan(617);
  await page.keyboard.press("Escape");
  await info.press("Enter");
  const meta = page.getByRole("region", { name: "Equivalente em API" });
  await expect(meta.getByText("Regra", { exact: true })).toBeVisible();
  await expect(meta).toContainText("Cada chamada entra uma vez.");
  const box = (await meta.boundingBox())!;
  expect.soft(box.width).toBe(425);
  expect.soft(box.height).toBe(617);
  expect.soft(box.y).toBeGreaterThanOrEqual(16);
  expect.soft(box.y + box.height).toBeLessThanOrEqual(633);
  expect.soft(await altura()).toBe(649);
  await expect.soft(meta.getByRole("heading")).toHaveCSS("font-size", "18px");
  await expect.soft(meta.locator(".indicador-meta-valor")).toHaveCSS("font-size", "25px", { timeout: 1000 });
  const significado = meta.getByText("Significado", { exact: true });
  const regra = meta.getByText("Regra", { exact: true });
  await expect.soft(significado).toHaveCSS("font-size", "13px");
  await expect.soft(regra).toHaveCSS("font-size", "13px");
  const calculo = meta.locator("dd").filter({ has: page.getByText("Significado", { exact: true }) }).filter({ has: page.getByText("Regra", { exact: true }) });
  await expect.soft(calculo).toHaveCount(1, { timeout: 1000 });
  await expect.soft(calculo.locator("p")).toHaveCount(1, { timeout: 1000 });
  await expect.soft(calculo).toHaveCSS("font-size", "13px", { timeout: 1000 });
  expect.soft(await significado.evaluate((el) => (el.closest("p") ?? el.nextElementSibling)?.textContent)).toMatch(/chamadas/i);
  const lista = meta.getByRole("link", { name: /^Abrir lista/ });
  await expect.soft(lista).toHaveAccessibleName("Abrir lista de Equivalente em API");
  await expect(lista).toHaveAttribute("href", (await card.locator(".indicador-numero a").getAttribute("href"))!);
  const fonte = meta.getByRole("link", { name: "Fontes dos Dados", exact: true });
  await expect(fonte).toHaveCSS("font-size", "12px");
  await confereFontesDosDados(meta);
  expect.soft((await fonte.boundingBox())!.y - ((await lista.boundingBox())!.y + (await lista.boundingBox())!.height)).toBeCloseTo(8, 0);
  // só o corpo rola; as ações ficam no rodapé (A-7 mede o rodapé inteiro)
  const antes = (await lista.boundingBox())!.y;
  const corpo = meta.locator(".indicador-meta-rolagem");
  await corpo.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  expect.soft(await corpo.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect.soft((await lista.boundingBox())!.y).toBe(antes);
  await page.keyboard.press("Escape");
  await expect(meta).toBeHidden();
  await expect(info).toBeFocused();
  expect(await altura()).toBe(649);
});

test("A-6: em 390 × 844, tocar em cada ⓘ rola até o painel ficar a 16 px do topo, leva o foco a ele e o devolve ao ⓘ ao fechar", async ({ browser, start }) => {
  const app = await start();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await context.addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.url("/") }]);
  try {
    const page = await context.newPage();
    await cena(page);
    await page.goto(app.url("/"));
    for (const cartao of ["indicador-custo", "indicador-tarefas", "indicador-execucoes", "indicador-aceite", "tempos-faixa"]) {
      const info = page.getByTestId(cartao).locator(".indicador-info");
      await info.tap();
      const meta = page.locator(`[id="${await info.getAttribute("aria-controls")}"]`);
      await expect(meta).toBeFocused();
      await expect.poll(() => meta.evaluate((el) => el.getBoundingClientRect().top)).toBeCloseTo(16, 0);
      await expect(meta.getByRole("heading", { level: 3 })).toBeInViewport({ ratio: 1 });
      const fechar = meta.getByRole("button", { name: "Fechar", exact: true });
      await expect(fechar).toBeInViewport({ ratio: 1 });
      await fechar.tap();
      await expect(meta).toBeHidden();
      await expect(info).toBeFocused();
    }
    // Esc também fecha e devolve o foco ao ⓘ da faixa de tempo
    const faixa = page.getByTestId("tempos-faixa");
    const infoTempo = faixa.locator(".indicador-info");
    await infoTempo.tap();
    const metaTempo = faixa.getByRole("region");
    await expect(metaTempo).toBeFocused();
    await expect.poll(() => metaTempo.evaluate((el) => el.getBoundingClientRect().top)).toBeCloseTo(16, 0);
    await page.keyboard.press("Escape");
    await expect(metaTempo).toBeHidden();
    await expect(infoTempo).toBeFocused();
  } finally {
    await context.close();
  }
});

test("A-8: em 390 × 844, Custo e Tempo: ao fechar por Esc, por Fechar ou pelo segundo toque, a rolagem volta à de antes e o ⓘ fica inteiro à vista com o foco", async ({ browser, start }) => {
  const app = await start();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await context.addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.url("/") }]);
  try {
    const page = await context.newPage();
    await cena(page);
    await page.goto(app.url("/"));
    // como o A-4: só mede depois que os números chegam; antes disso a tela ainda pode trocar o ⓘ
    await expect(page.getByTestId("indicador-custo").locator(".indicador-numero a")).toBeVisible();
    const infos = { custo: page.getByTestId("indicador-custo").locator(".indicador-info"), tempo: page.getByTestId("tempos-faixa").locator(".indicador-info") };
    await expect(infos.tempo).toBeVisible();
    for (const [cartao, info] of Object.entries(infos)) {
      for (const fecho of ["Esc", "Fechar", "segundo toque"]) {
        const caso = `${cartao} por ${fecho}`;
        // ⓘ inteiro à vista antes de abrir: essa rolagem é a que o fechamento tem de devolver
        await info.scrollIntoViewIfNeeded();
        const antes = await page.evaluate(() => window.scrollY);
        await info.tap();
        const meta = page.locator(`[id="${await info.getAttribute("aria-controls")}"]`);
        await expect(meta, caso).toBeFocused();
        if (fecho === "Esc") await page.keyboard.press("Escape");
        else if (fecho === "Fechar") await meta.getByRole("button", { name: "Fechar", exact: true }).tap();
        else await info.tap();
        await expect(meta, caso).toBeHidden();
        await expect(info, caso).toBeFocused();
        await expect(info, caso).toBeInViewport({ ratio: 1 });
        expect(await page.evaluate(() => window.scrollY), caso).toBeCloseTo(antes, 0);
      }
    }
  } finally {
    await context.close();
  }
});

test("A-7: em 1272 × 649 as duas ações do painel ficam num rodapé de 96 px; só o corpo rola e o rodapé não cobre a última linha", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 649 });
  await cena(page);
  await page.route(/\/api\/provenance\?.*amostra=1/, (route) => route.fulfill({
    json: { rule: "Cada chamada entra uma vez. ".repeat(160), source: "Registros de chamadas aos modelos no período", items: [] },
  }));
  await page.goto(app.url("/"));
  const card = page.getByTestId("indicador-custo");
  const info = card.locator(".indicador-info");
  await info.click();
  const meta = card.getByRole("region");
  const topo = meta.locator(".indicador-meta-topo");
  const corpo = meta.locator(".indicador-meta-rolagem");
  const acoes = meta.locator(".indicador-meta-acoes");
  const lista = acoes.getByRole("link", { name: /^Abrir lista/ });
  const fonte = acoes.getByRole("link", { name: "Fontes dos Dados", exact: true });
  const caixa = (alvo: Locator) => alvo.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { y: r.top, bottom: r.bottom, h: r.height };
  });
  // espera a resposta da fonte: ela muda a altura do corpo e o rodapé
  await expect(corpo).toContainText("Cada chamada entra uma vez.");
  const [l, f, r] = [await caixa(lista), await caixa(fonte), await caixa(acoes)];
  expect(l.h).toBeCloseTo(44, 0);
  expect(f.h).toBeCloseTo(44, 0);
  expect(f.y - l.bottom).toBeCloseTo(8, 0);
  expect(r.h).toBeCloseTo(96, 0);
  // a roda do mouse sobre o texto rola o corpo; topo e rodapé ficam no lugar
  const topoAntes = (await caixa(topo)).y;
  await corpo.hover();
  await page.mouse.wheel(0, 240);
  await expect.poll(() => corpo.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect((await caixa(topo)).y).toBe(topoAntes);
  expect((await caixa(acoes)).y).toBe(r.y);
  expect((await caixa(lista)).y).toBe(l.y);
  expect((await caixa(fonte)).y).toBe(f.y);
  // no fim do corpo, a última linha fica inteira acima do rodapé
  await corpo.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  expect(await corpo.evaluate((el) => el.scrollTop + el.clientHeight - el.scrollHeight)).toBeCloseTo(0, 0);
  const ultima = await caixa(corpo.locator(":scope > *").last());
  const corpoCaixa = await caixa(corpo);
  expect(ultima.bottom).toBeLessThanOrEqual(corpoCaixa.bottom + 0.5);
  expect(ultima.bottom).toBeLessThanOrEqual(r.y + 0.5);
  await page.keyboard.press("Escape");
  await expect(meta).toBeHidden();
  await expect(info).toBeFocused();
});

for (const idioma of ["pt", "en", "es"] as const) {
  test(`A-4: acabamento móvel ${idioma} ocupa a linha da grade e devolve o foco`, async ({ browser, start }) => {
    const app = await start();
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    await context.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    try {
      const page = await context.newPage();
      await cena(page);
      await page.goto(app.url("/"));
      const grade = page.getByTestId("indicadores");
      const card = page.getByTestId("indicador-custo");
      const vizinho = page.getByTestId("indicador-tarefas");
      const proximaLinha = page.getByTestId("indicador-execucoes");
      const info = card.locator(".indicador-info");
      await expect(card.locator(".indicador-numero a")).toBeVisible();
      await info.tap();
      const id = await info.getAttribute("aria-controls");
      const meta = grade.locator(`[id="${id}"]`);
      await expect(meta).toBeVisible();
      const [a, b, painel, abaixo] = await Promise.all([card, vizinho, meta, proximaLinha].map((el) => el.boundingBox()));
      expect.soft(painel!.x).toBeCloseTo(a!.x, 0);
      expect.soft(painel!.x + painel!.width).toBeCloseTo(b!.x + b!.width, 0);
      expect.soft(painel!.y - Math.max(a!.y + a!.height, b!.y + b!.height)).toBeCloseTo(8, 0);
      expect.soft(abaixo!.y).toBeGreaterThanOrEqual(painel!.y + painel!.height);
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
      const fechar = meta.getByRole("button", { name: { pt: "Fechar", en: "Close", es: "Cerrar" }[idioma], exact: true });
      await expect.soft(fechar).toBeVisible({ timeout: 1000 });
      for (const alvo of [info, fechar]) {
        const box = await alvo.boundingBox({ timeout: 1000 }).catch(() => null);
        expect.soft(box?.width ?? 0).toBeGreaterThanOrEqual(44);
        expect.soft(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      }
      const abrir = { pt: /^Abrir lista de /, en: /^Open list for /, es: /^Abrir lista de / }[idioma];
      await expect.soft(meta.getByRole("link", { name: abrir })).toBeVisible({ timeout: 1000 });
      await confereFontesDosDados(meta, idioma);
      await page.keyboard.press("Escape");
      await expect(meta).toBeHidden();
      await expect(info).toBeFocused();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    } finally {
      await context.close();
    }
  });
}
