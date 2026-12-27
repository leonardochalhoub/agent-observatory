import { expect, test } from "./app";

const idiomas = ["pt", "es", "en"] as const;

test("MENU-378 A-1: menu centralizado a 360 e 390 em pt/es/en e claro/escuro", async ({ browser, start }) => {
  const app = await start();
  for (const width of [360, 390]) for (const idioma of idiomas) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: "light" });
    await context.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    const page = await context.newPage();
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto(app.url("/"));
      const medicao = await page.locator("header.top nav").evaluate((nav) => {
        const estiloNav = getComputedStyle(nav);
        const els = [...nav.querySelectorAll(":scope > a, :scope > button")].filter((e) => (e as HTMLElement).checkVisibility());
        const rs = els.map((e) => {
          const r = e.getBoundingClientRect();
          return { x: r.left, right: r.right, y: (r.top + r.bottom) / 2, top: r.top, bottom: r.bottom, w: r.width };
        });
        const linhas: typeof rs[] = [];
        for (const r of rs) { let linha = linhas.find((l) => Math.abs(l[0]!.y - r.y) <= 2); if (!linha) { linha = []; linhas.push(linha); } linha.push(r); }
        const nr = nav.getBoundingClientRect();
        const returnLinhas = linhas.map((l) => {
          const first = Math.min(...l.map((r) => r.x));
          const last = Math.max(...l.map((r) => r.right));
          const ordered = [...l].sort((a, b) => a.x - b.x);
          return { left: first - nr.left, right: nr.right - last, spacing: ordered.slice(1).map((r, i) => r.x - ordered[i]!.right), lastX: ordered.at(-1)!.x, lastWidth: ordered.at(-1)!.w };
        });
        const dots = els.findIndex((e) => e.matches(".mais"));
        const neighbor = rs[dots - 1];
        const dotsOnNeighborLine = neighbor && Math.abs(neighbor.y - rs[dots]!.y) <= 2;
        const dotsStyle = els[dots] ? getComputedStyle(els[dots]!) : null;
        return {
          linhas: returnLinhas,
          top: Math.min(...rs.map((r) => r.top)) - nr.top,
          bottom: nr.bottom - Math.max(...rs.map((r) => r.bottom)),
          scroll: document.documentElement.scrollWidth - innerWidth,
          navScroll: nav.scrollWidth - nav.clientWidth,
          dotsLast: els[dots]?.matches(".mais") && dots === els.length - 1,
          dotsSpacing: dotsOnNeighborLine ? rs[dots]!.x - neighbor.right : null,
          columnGap: Number.parseFloat(estiloNav.columnGap),
          dotsMarginLeft: dotsStyle?.marginLeft,
        };
      });
      const efetivo = await page.evaluate(() => ({ idioma: document.documentElement.lang, tema: getComputedStyle(document.documentElement).colorScheme }));
      expect(efetivo.idioma.toLowerCase(), "idioma efetivo").toContain(idioma);
      expect(efetivo.tema, "esquema computado").toContain(colorScheme);
      expect(medicao.dotsLast, "três pontos no fim do fluxo").toBe(true);
      if (medicao.dotsSpacing !== null) {
        expect(Math.abs(medicao.dotsSpacing - medicao.columnGap), "vão antes dos três pontos igual ao column-gap").toBeLessThanOrEqual(2);
      }
      expect(medicao.dotsMarginLeft, "três pontos sem margem automática").not.toBe("auto");
      expect(medicao.navScroll, "faixa sem rolagem própria").toBeLessThanOrEqual(0);
      for (const [i, linha] of medicao.linhas.entries()) expect(Math.abs(linha.left - linha.right), `${width}/${idioma}/${colorScheme} linha ${i + 1}: ${JSON.stringify(linha)}`).toBeLessThanOrEqual(2);
      expect(Math.abs(medicao.top - medicao.bottom), `${width}/${idioma}/${colorScheme}: sobras verticais nav`).toBeLessThanOrEqual(2);
      expect(medicao.scroll, "sem rolagem lateral").toBeLessThanOrEqual(0);
      console.log(`MENU-378 ${width}/${idioma}/${colorScheme} ${JSON.stringify(medicao)}`);
    }
    await context.close();
  }
});
