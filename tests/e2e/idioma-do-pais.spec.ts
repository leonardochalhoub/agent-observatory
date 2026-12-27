// F55: o site abre no idioma do país do usuário, a escolha vence, e um clique no seletor não deixa as setas do teclado trocarem o idioma. F50: o ícone do painel na aba e ao lado do nome. Dados fictícios.
import type { Browser, Page } from "@playwright/test";
import { expect as base, test } from "./app";
import { LANG, type Idioma } from "./idiomas";

const expect = base.configure({ timeout: 15_000 });
const EXECUCOES: Record<Idioma, { rotulo: string; caminho: string }> = {
  pt: { rotulo: "Execuções", caminho: "/execucoes" },
  es: { rotulo: "Ejecuciones", caminho: "/ejecuciones" },
  en: { rotulo: "Runs", caminho: "/runs" },
};
const COOKIE = "obs-idioma-escolhido";
const radio = (page: Page, i: Idioma) => page.locator(`#idioma-lista input[value="${i}"]`);

const abre = async (browser: Browser, url: string, [width, height] = [1248, 790], cookies: Record<string, string> = {}, colorScheme: "dark" | "light" = "dark") => {
  const contexto = await browser.newContext({ colorScheme, viewport: { width, height } });
  await contexto.addCookies(Object.entries(cookies).map(([name, value]) => ({ name, value, url })));
  const page = await contexto.newPage();
  await page.goto(url);
  return page;
};
const emIdioma = async (page: Page, i: Idioma, r: string) => {
  await expect(page.locator("html"), r).toHaveAttribute("lang", LANG[i]);
  const { rotulo, caminho } = EXECUCOES[i];
  await expect(page.locator(`header.top nav a[href^="${caminho}"]`), r).toContainText(rotulo);
  await expect(radio(page, i), r).toBeChecked();
};

test("PA-3: a primeira visita abre no idioma do país, já no HTML que o servidor manda; a escolha do usuário vence", async ({ browser, start }) => {
  for (const [TZ, i, outro] of [["America/Sao_Paulo", "pt", "en"], ["America/Caracas", "es", "pt"], ["America/New_York", "en", "es"]] as const) {
    const app = await start({ env: { TZ } });
    expect(await (await fetch(app.url("/ingestao"))).text(), `${TZ}: sem JavaScript`).toContain(`<html lang="${LANG[i]}"`);
    // o cookie antigo podia guardar uma troca sem querer: não conta mais
    for (const cookies of [{}, { "obs-idioma": outro }] as Record<string, string>[]) {
      const page = await abre(browser, app.url("/ingestao"), undefined, cookies);
      await emIdioma(page, i, `${TZ} ${JSON.stringify(cookies)}`);
      await page.context().close();
    }
    const page = await abre(browser, app.url("/ingestao"));
    await radio(page, outro).click();
    await emIdioma(page, outro, `${TZ}: escolheu`);
    await page.reload();
    await emIdioma(page, outro, `${TZ}: a escolha fica`);
    await page.context().close();
  }
});

test("PA-4: depois de um clique no seletor as setas rolam a página e o idioma fica; pelo teclado as setas trocam o idioma", async ({ browser, start }) => {
  const app = await start();
  for (const largura of [1248, 984]) {
    const page = await abre(browser, app.url("/ingestao"), [largura, 420]);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    if (largura < 1200) await page.locator(".idioma-botao").click();
    await radio(page, "es").click();
    await emIdioma(page, "es", `${largura}: clique`);
    const antes = await page.evaluate(() => scrollY);
    for (let n = 0; n < 3; n++) await page.keyboard.press("ArrowDown");
    await expect.poll(() => page.evaluate(() => scrollY), { message: `${largura}: a página rola` }).toBeGreaterThan(antes);
    await emIdioma(page, "es", `${largura}: setas`);
    expect((await page.context().cookies()).find((c) => c.name === COOKIE)?.value).toBe("es");
    await page.context().close();
  }
  const page = await abre(browser, app.url("/ingestao"));
  await radio(page, "pt").focus();
  await page.keyboard.press("ArrowRight");
  await emIdioma(page, "es", "teclado");
  await expect(radio(page, "es")).toBeFocused();
});

test("IC-1: a aba do navegador tem o ícone do painel", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/ingestao"));
  const icone = page.locator('link[rel="icon"]');
  await expect(icone).toHaveCount(1);
  const r = await fetch(new URL((await icone.getAttribute("href"))!, app.url("/")));
  expect([r.status, r.headers.get("content-type")]).toEqual([200, "image/svg+xml"]);
  expect(await r.text()).toContain("prefers-color-scheme: dark");
});

const CORES = { light: "rgb(183, 121, 31)", dark: "rgb(255, 209, 102)" } as const;
test("IC-2: o ícone de 24 px fica 8 px à esquerda do nome, na cor do texto e com a estrela dourada; até 379 px fica só o ícone", async ({ browser, start }) => {
  const app = await start();
  for (const colorScheme of ["light", "dark"] as const) for (const largura of [1248, 984, 768, 390, 360]) {
    const page = await abre(browser, app.url("/ingestao"), [largura, 790], {}, colorScheme);
    const marca = page.locator("header.top .marca");
    await expect(marca).toBeVisible();
    await expect(marca.locator("a")).toHaveCount(0);
    await expect(marca.locator(".marca-nome")).toHaveText("Agent Observatory");
    const m = await marca.evaluate((a) => {
      const svg = a.querySelector(".marca-icone")!, nome = a.querySelector(".marca-nome")!;
      const [i, n, l] = [svg, nome, a].map((e) => e.getBoundingClientRect());
      return {
        icone: [i!.width, i!.height], vao: Math.round(n!.left - i!.right), centro: Math.abs((i!.top + i!.bottom) / 2 - (n!.top + n!.bottom) / 2) <= 1, nome: n!.width > 40, alvo: l!.width >= 24 && l!.height >= (innerWidth <= 600 ? 44 : 32),
        traco: getComputedStyle(svg).stroke === getComputedStyle(a).color, estrela: getComputedStyle(svg.querySelector(".estrela")!).fill, enfeite: svg.getAttribute("aria-hidden"),
      };
    });
    const comum = { icone: [24, 24], alvo: true, traco: true, estrela: CORES[colorScheme], enfeite: "true" };
    if (largura === 360) expect(m, `${colorScheme} ${largura}`).toMatchObject({ ...comum, nome: false });
    else expect(m, `${colorScheme} ${largura}`).toEqual({ ...comum, vao: largura <= 600 ? 14 : 8, centro: true, nome: true });
    await page.context().close();
  }
});

test("IC-3: com o ícone, a barra cabe inteira de 984 px para cima, com números grandes nas abas; mais estreita, só as abas rolam, e o idioma e o tema nunca ficam cortados", async ({ browser, start }) => {
  const app = await start();
  const abas = { tarefas: { href: "/tarefas?factory=horta", n: 113, por: "Factory Horta" }, execucoes: { href: "/execucoes?tarefa=10", n: 2251, por: "Tarefa" }, traces: { href: "/traces?tarefa=10", n: 11199, por: "Tarefa" } };
  const caminho = { passos: [{ tipo: "factory", nome: "Factory Horta", href: "/factories/horta" }, { tipo: "tarefa", nome: "Um título", href: "/tarefas/10" }], abas };
  const sobra: string[] = [];
  for (const i of ["pt", "es", "en"] as const) {
    const contexto = await browser.newContext({ viewport: { width: 1440, height: 790 } });
    await contexto.addCookies([{ name: COOKIE, value: i, url: app.url("/") }]);
    const page = await contexto.newPage();
    await page.route("**/api/caminho?*", (r) => r.fulfill({ json: caminho }));
    await page.goto(app.url("/tarefas/10"));
    await expect(page.locator("header.top .aba-n")).toHaveCount(3);
    for (const width of [1440, 1248, 1241, 1240, 1201, 1200, 1199, 984, 983, 900, 820, 768, 700, 601, 600, 390, 380, 379, 360]) {
      await page.setViewportSize({ width, height: 790 });
      const falta = await page.locator("header.top").evaluate((h) => {
        const abas = h.querySelector("nav")!;
        const alto = h.getBoundingClientRect().height, teto = innerWidth > 1099 ? 48 : innerWidth > 720 ? 92 : 144;
        return Math.max(alto - teto, h.scrollWidth - h.clientWidth, Math.ceil(h.querySelector('[data-testid="tema"]')!.getBoundingClientRect().right) - innerWidth, innerWidth >= 984 ? abas.scrollWidth - abas.clientWidth : 0);
      });
      if (falta > 0) sobra.push(`${i} ${width}: passa ${falta} px`);
    }
    await contexto.close();
  }
  expect(sobra).toEqual([]);
});
