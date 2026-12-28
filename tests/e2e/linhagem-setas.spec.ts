import { expect, test } from "./app";

test.describe.configure({ timeout: 60_000 });
expect.configure({ timeout: 15_000 });

const ABRE = async (page: import("@playwright/test").Page, url: string) => {
  await page.goto(url);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
};

const escolheIdioma = async (page: import("@playwright/test").Page, idioma: string) => {
  await page.setViewportSize({ width: 1272, height: 820 });
  await page.getByRole("radio", { name: idioma, exact: true }).click();
};

test("LS-1 (B-1, B-2): Origem mede altura automática mínima 44 px, padding vertical 8 px e entrelinha 16 px nos dois temas a 390 px; caminho longo quebra sem cortar a prova", async ({ page, start }) => {
  const app = await start();
  await ABRE(page, app.url("/linhagem"));
  const origem = page.locator('.lado[data-lado="o"] .no-linha.caminho');
  for (const tema of ["light", "dark"] as const) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: tema });
    await expect(origem).toBeVisible();
    await expect(origem.locator(".no-det")).toContainText("prova:");
    const medidas = await origem.evaluate((el) => {
      const cs = getComputedStyle(el);
      const prova = el.querySelector<HTMLElement>(".no-det")!;
      const provaStyle = getComputedStyle(prova);
      return {
        height: el.getBoundingClientRect().height,
        minHeight: cs.minHeight,
        paddingTop: cs.paddingTop,
        paddingBottom: cs.paddingBottom,
        lineHeight: provaStyle.lineHeight,
        proofWidth: prova.scrollWidth,
        proofClientWidth: prova.clientWidth,
        proofHeight: prova.scrollHeight,
        proofClientHeight: prova.clientHeight,
        proofLines: (() => {
          const range = document.createRange();
          range.selectNodeContents(prova);
          return range.getClientRects().length;
        })(),
        proofTextLength: prova.textContent?.trim().length ?? 0,
        clipped: provaStyle.overflow === "hidden" || provaStyle.textOverflow === "ellipsis",
      };
    });
    expect(medidas.height, `${tema}: altura mínima da linha de prova`).toBeGreaterThanOrEqual(44);
    expect(medidas.minHeight, `${tema}: altura automática`).toBe("44px");
    expect(medidas.paddingTop, `${tema}: padding superior`).toBe("8px");
    expect(medidas.paddingBottom, `${tema}: padding inferior`).toBe("8px");
    expect(medidas.lineHeight, `${tema}: entrelinha da prova`).toBe("16px");
    expect(medidas.proofWidth, `${tema}: prova sem overflow horizontal`).toBeLessThanOrEqual(medidas.proofClientWidth);
    expect(medidas.proofTextLength, `${tema}: caminho de prova longo`).toBeGreaterThan(20);
    expect(medidas.proofLines, `${tema}: prova quebra em linhas`).toBeGreaterThan(1);
    expect(medidas.proofHeight, `${tema}: prova sem recorte vertical`).toBeLessThanOrEqual(medidas.proofClientHeight);
    expect(medidas.clipped, `${tema}: prova sem truncamento`).toBe(false);
  }
});

test("LS-2 (B-3, B-5): em 1272 px cada seta atravessa vão de 184 px, tem traço de 2 px, ponta na chegada e rótulo 4 px acima, preservando a prova", async ({ page, start }) => {
  const app = await start();
  await ABRE(page, app.url("/linhagem"));
  await page.setViewportSize({ width: 1272, height: 820 });
  const setas = page.getByTestId("lineage-edge");
  await expect(setas.first()).toBeVisible();
  const medicao = await page.locator(".colunas-3").evaluate((grid) => {
    const root = grid.querySelector<HTMLElement>(".raiz")!.getBoundingClientRect();
    const leftCard = grid.querySelector<HTMLElement>('.lado[data-lado="o"]')!.getBoundingClientRect();
    const rightCard = grid.querySelector<HTMLElement>('.lado[data-lado="d"]')!.getBoundingClientRect();
    const arrows = [...grid.querySelectorAll<HTMLElement>("[data-testid=lineage-edge]")].map((el) => {
      const svg = el.querySelector<SVGSVGElement>("svg.seta-ic")!;
      const path = svg.querySelector<SVGPathElement>("path")!;
      const label = el.querySelector<HTMLElement>(".seta-txt")!;
      const labelRect = label.getBoundingClientRect();
      const lineRect = svg.getBoundingClientRect();
      const rootRect = grid.querySelector<HTMLElement>(".raiz")!.getBoundingClientRect();
      const left = lineRect.left < rootRect.left;
      const cardRect = left ? leftCard : rightCard;
      const matrix = path.getScreenCTM()!;
      const start = new DOMPoint(3, 12).matrixTransform(matrix);
      const tip = new DOMPoint(19, 12).matrixTransform(matrix);
      const shaftY = (start.y + tip.y) / 2;
      const pathStyle = getComputedStyle(path);
      const strokeWidth = Number.parseFloat(pathStyle.strokeWidth);
      const renderedStroke =
        pathStyle.vectorEffect === "non-scaling-stroke"
          ? strokeWidth
          : strokeWidth * Math.hypot(matrix.c, matrix.d);
      const shaftTop = shaftY - renderedStroke / 2;
      return {
        side: left ? "left" : "right",
        renderedStroke,
        d: path.getAttribute("d"),
        gap: left ? rootRect.left - cardRect.right : cardRect.left - rootRect.right,
        lineStartError: Math.abs(start.x - (left ? cardRect.right : rootRect.right)),
        lineEndError: Math.abs(tip.x - (left ? rootRect.left : cardRect.left)),
        centerError: Math.abs(shaftY - (cardRect.top + cardRect.bottom) / 2),
        labelToShaftTop: shaftTop - labelRect.bottom,
      };
    });
    return { arrows };
  });
  const TOLERANCIA_SUBPIXEL_PX = 1;
  expect(medicao.arrows.some((arrow) => arrow.side === "left"), "há seta no vão esquerdo").toBe(true);
  expect(medicao.arrows.some((arrow) => arrow.side === "right"), "há seta no vão direito").toBe(true);
  for (const arrow of medicao.arrows) {
    expect(arrow.gap, `${arrow.side}: vão entre bordas`).toBeCloseTo(184, 0);
    expect(Math.abs(arrow.gap - 184), `${arrow.side}: tolerância de ${TOLERANCIA_SUBPIXEL_PX}px no vão`).toBeLessThanOrEqual(TOLERANCIA_SUBPIXEL_PX);
    expect(arrow.renderedStroke, `${arrow.side}: traço renderizado em px`).toBeCloseTo(2, 1);
    expect(arrow.d, `${arrow.side}: ponta à direita na chegada`).toBe("M3 12h16M13 6l6 6-6 6");
    expect(arrow.lineStartError, `${arrow.side}: início do traço junto à borda`).toBeLessThanOrEqual(TOLERANCIA_SUBPIXEL_PX);
    expect(arrow.lineEndError, `${arrow.side}: ponta junto à borda de chegada`).toBeLessThanOrEqual(TOLERANCIA_SUBPIXEL_PX);
    expect(arrow.centerError, `${arrow.side}: traço centrado no cartão lateral`).toBeLessThanOrEqual(TOLERANCIA_SUBPIXEL_PX);
    expect(arrow.labelToShaftTop, `${arrow.side}: distância do rótulo ao traço em px`).toBeCloseTo(4, 1);
  }
  await expect(page.locator(".escolha-txt")).toContainText(/(?:O valor vem de|El valor viene de|The value comes from)/);
});

test("LS-4 (B-4): pontuação de ‘O valor vem de…’ fica correta em pt, es e en a 390 e 1272 px", async ({ page, start }) => {
  const app = await start();
  await ABRE(page, app.url("/linhagem"));
  for (const idioma of ["Português (Brasil)", "Español (España)", "English (United States)"]) {
    await escolheIdioma(page, idioma);
    for (const largura of [390, 1272]) {
      await page.setViewportSize({ width: largura, height: 820 });
      const texto = await page.locator(".escolha-txt").innerText();
      expect(texto, `${idioma}, ${largura}px`).toMatch(/(?:O valor vem de|El valor viene de|The value comes from) .+\./);
      expect(texto, `${idioma}, ${largura}px: sem pontuação duplicada`).not.toMatch(/\.\./);
    }
  }
});
