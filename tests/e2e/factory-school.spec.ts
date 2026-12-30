// T-20261230-factory-school-rota: a aula abre pelo endereço, o índice leva à parte e a abre, e a página não rola para o lado.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CAMADAS, CASOS, CREDITOS, DATA_AULA, PARTES, PERCURSO, ROTULOS, VERSAO_AULA } from "../../src/lib/factory-school";
import { expect, test } from "./app";

/** As tabelas de src/i18n somadas, lidas do disco: o Playwright não importa o JSON de `lib/idioma`. */
const I18N = join(process.cwd(), "src", "i18n");
const TEXTOS: Record<string, string[]> = Object.assign({}, ...readdirSync(I18N).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(I18N, f), "utf8"))));

test.use({ viewport: { width: 1272, height: 649 } });

test("FS-1 a aula abre pelo endereço, com as partes em ordem, o índice, a versão e a data", async ({ page, start }) => {
  const app = await start();
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.goto(app.url("/factory-school"));
  const aula = page.locator(".aula");
  await expect(aula.getByRole("heading", { level: 1, name: "Factory School" })).toBeVisible();
  await expect(aula.getByText(`Versão ${VERSAO_AULA}`)).toBeVisible();
  await expect(aula.locator(`time[datetime="${DATA_AULA}"]`)).toBeVisible();
  expect(await aula.locator(":scope > section[id]").evaluateAll((s) => s.map((x) => x.id))).toEqual(PARTES.map((p) => p.id));
  expect(await aula.locator("nav a").evaluateAll((a) => a.map((x) => x.getAttribute("href")))).toEqual(PARTES.map((p) => `#${p.id}`));
});

test("FS-2 o índice leva à camada e a abre; Enter e Espaço fecham e abrem", async ({ page, start }) => {
  const app = await start();
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.goto(app.url("/factory-school"));
  const detalhe = (id: string) => page.locator(`section#${id} > details`);
  const [primeira, quarta] = [CAMADAS[0]!.id, CAMADAS[3]!.id];
  await expect(detalhe(primeira)).toHaveAttribute("open", "");
  await expect(detalhe(quarta)).not.toHaveAttribute("open", "");
  const link = page.locator(`.aula nav a[href="#${quarta}"]`);
  await link.click();
  await expect(detalhe(quarta)).toHaveAttribute("open", "");
  await expect(detalhe(quarta).locator("summary")).toBeInViewport();
  const titulo = detalhe(quarta).locator("summary");
  await titulo.focus();
  await page.keyboard.press("Enter");
  await expect(detalhe(quarta)).not.toHaveAttribute("open", "");
  await page.keyboard.press("Space");
  await expect(detalhe(quarta)).toHaveAttribute("open", "");
  // o mesmo link, já no endereço, abre de novo a parte que a pessoa fechou
  await page.keyboard.press("Enter");
  await link.click();
  await expect(detalhe(quarta)).toHaveAttribute("open", "");
  // o endereço direto da camada já a abre
  await page.goto(app.url(`/factory-school#${CAMADAS[6]!.id}`));
  await page.reload();
  await expect(detalhe(CAMADAS[6]!.id)).toHaveAttribute("open", "");
});

test("FS-3 em 1272 e em 390, com tudo aberto, a página não rola para o lado", async ({ page, start }) => {
  const app = await start();
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  for (const width of [1272, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 649 });
    await page.goto(app.url("/factory-school"));
    await page.locator(".aula details").evaluateAll((d) => d.forEach((x) => x.setAttribute("open", "")));
    await expect(page.locator(".aula table")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width} px`).toBeLessThanOrEqual(width);
  }
});

test("FS-4 pelo menu de três pontos, nos três idiomas, a aula sai inteira, com os créditos, e cabe em 1272 e em 390", async ({ page, start }) => {
  const app = await start();
  // o estado em `small` de cada etapa; as etapas sem estado não têm texto
  const estado: Record<string, string> = { spec: ROTULOS.decisao, entrega: ROTULOS.validada };
  for (const [i, idioma] of (["pt", "es", "en"] as const).entries()) {
    await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.origin }]);
    const em = (texto: string) => (i === 0 ? texto : TEXTOS[texto]![i - 1]!);
    for (const width of [1272, 390]) {
      const onde = `${idioma} ${width} px`;
      await page.setViewportSize({ width, height: width === 390 ? 844 : 649 });
      await page.goto(app.url("/"));
      const link = page.locator('#mais-paginas a[href^="/factory-school"]');
      // o primeiro clique pode chegar antes de a página estar pronta
      await expect(async () => {
        if (!(await link.isVisible())) await page.locator("header.top button.mais").click();
        await expect(link).toBeVisible({ timeout: 1000 });
      }).toPass();
      await link.click();
      const aula = page.locator(".aula");
      await expect(aula.getByRole("heading", { level: 1, name: "Factory School" }), onde).toBeVisible();
      await expect(page.locator("header.top button.mais"), onde).toHaveAttribute("aria-label", /^Factory School\. /);
      // cada texto no seu elemento e com igualdade exata: o rótulo é o texto direto do `span`; o estado é o `small` dentro dele
      await expect(aula.locator("ol li"), onde).toHaveCount(PERCURSO.length);
      const rotulos = await aula.locator("ol li > span").evaluateAll((spans) => spans.map((s) => Array.from(s.childNodes).filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? "").join("")));
      expect(rotulos, onde).toEqual(PERCURSO.map((p) => em(p.rotulo)));
      const estados = await aula.locator("ol li").evaluateAll((itens) => itens.map((li) => li.querySelector(":scope > span > small")?.textContent ?? ""));
      expect(estados, onde).toEqual(PERCURSO.map((p) => (p.id in estado ? em(estado[p.id]!) : "")));
      await expect(aula.locator('ol li[data-etapa="prova"] .aula-volta'), onde).toHaveText(em(ROTULOS.corrigir));
      await expect(aula.locator('ol li[data-etapa="licao"] .aula-proximo'), onde).toHaveText(em(ROTULOS.proximo));
      await aula.locator("details").evaluateAll((d) => d.forEach((x) => x.setAttribute("open", "")));
      for (const p of PARTES) await expect(aula.locator(`section#${p.id} h2`), `${onde} ${p.id}`).toContainText(em(p.titulo));
      for (const c of CASOS) await expect(aula.locator(`article#${c.id} h3`), `${onde} ${c.id}`).toHaveText(em(c.titulo));
      await expect(aula.locator("section#creditos"), onde).toContainText(em(CREDITOS.texto));
      await expect(aula.getByRole("link", { name: CREDITOS.nome }), onde).toHaveAttribute("href", CREDITOS.url);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), onde).toBeLessThanOrEqual(width);
    }
  }
});
