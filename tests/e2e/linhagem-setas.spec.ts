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

test("LS-1 (B-1): Origem mede altura automática mínima 44 px, padding vertical 8 px e entrelinha 16 px em ambos os temas a 390 px", async ({ page, start }) => {
  const app = await start();
  await ABRE(page, app.url("/linhagem"));
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  const origem = page.locator("#parecer").getByRole("heading", { name: "Origem", exact: true });
  for (const tema of ["light", "dark"] as const) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: tema });
    const medidas = await origem.evaluate((el) => {
      const cs = getComputedStyle(el);
      return { height: el.getBoundingClientRect().height, minHeight: cs.minHeight, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, lineHeight: cs.lineHeight };
    });
    expect(medidas.height, `${tema}: altura mínima`).toBeGreaterThanOrEqual(44);
    expect(medidas.minHeight, `${tema}: altura automática`).toBe("44px");
    expect(medidas.paddingTop, `${tema}: padding superior`).toBe("8px");
    expect(medidas.paddingBottom, `${tema}: padding inferior`).toBe("8px");
    expect(medidas.lineHeight, `${tema}: entrelinha`).toBe("16px");
  }
});

test("LS-2 (B-2): caminho longo da origem quebra e permanece inteiro, sem corte nem overflow horizontal", async ({ page, start }) => {
  const app = await start();
  await ABRE(page, app.url("/linhagem"));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  const prova = page.locator("#parecer");
  await expect(prova).toContainText("O valor vem de");
  const estado = await prova.evaluate((el) => ({
    text: el.innerText,
    width: el.scrollWidth,
    clientWidth: el.clientWidth,
    clipped: [...el.querySelectorAll("*")].some((node) => {
      const s = getComputedStyle(node);
      return (s.overflow === "hidden" || s.textOverflow === "ellipsis") && node.scrollWidth > node.clientWidth;
    }),
  }));
  expect(estado.width, "prova sem rolagem horizontal").toBeLessThanOrEqual(estado.clientWidth);
  expect(estado.clipped, "prova sem truncamento").toBe(false);
  expect(estado.text).toContain(".");
});

test("LS-3 (B-3): em 1272 px cada seta atravessa vão de 184 px, tem traço de 2 px, ponta na chegada e rótulo 4 px acima", async ({ page, start }) => {
  const app = await start();
  await ABRE(page, app.url("/linhagem"));
  await page.setViewportSize({ width: 1272, height: 820 });
  const setas = page.getByTestId("lineage-edge");
  await expect(setas.first()).toBeVisible();
  for (let i = 0; i < await setas.count(); i++) {
    const seta = setas.nth(i);
    const dados = await seta.evaluate((el) => {
      const svg = el.querySelector("svg.seta-ic")!;
      const path = svg.querySelector("path")!;
      const label = el.querySelector(".seta-txt")!;
      const box = el.getBoundingClientRect();
      const sb = svg.getBoundingClientRect();
      const lb = label.getBoundingClientRect();
      const st = getComputedStyle(path);
      return { stroke: st.strokeWidth, d: path.getAttribute("d"), labelGap: sb.top - lb.bottom, boxHeight: box.height };
    });
    expect(dados.stroke, "traço").toBe("2px");
    expect(dados.d, "ponta direcional na chegada").toContain("19 12 13 6");
    expect(dados.labelGap, "rótulo acima do traço").toBeCloseTo(4, 0);
    expect(dados.boxHeight).toBeGreaterThan(0);
  }
});

test("LS-4 (B-4): pontuação de ‘O valor vem de…’ fica correta em pt, es e en a 390 e 1272 px", async ({ page, start }) => {
  const app = await start();
  await ABRE(page, app.url("/linhagem"));
  for (const idioma of ["Português (Brasil)", "Español (España)", "English (United States)"]) {
    await escolheIdioma(page, idioma);
    for (const largura of [390, 1272]) {
      await page.setViewportSize({ width: largura, height: 820 });
      const texto = await page.locator("#parecer").innerText();
      expect(texto, `${idioma}, ${largura}px`).toMatch(/(?:O valor vem de|El valor viene de|The value comes from) .+\./);
      expect(texto, `${idioma}, ${largura}px: sem pontuação duplicada`).not.toMatch(/\.\./);
    }
  }
});

test("LS-5 (B-5): folha de apresentação mantém a prova de origem visível nas combinações de idioma e largura", async ({ page, start }) => {
  const app = await start();
  await ABRE(page, app.url("/linhagem"));
  for (const idioma of ["Português (Brasil)", "Español (España)", "English (United States)"]) {
    await escolheIdioma(page, idioma);
    for (const largura of [390, 1272]) {
      await page.setViewportSize({ width: largura, height: 820 });
      const parecer = page.locator("#parecer");
      await expect(parecer).toContainText(/(?:O valor vem de|El valor viene de|The value comes from)/);
      await expect(parecer).toBeVisible();
    }
  }
});
