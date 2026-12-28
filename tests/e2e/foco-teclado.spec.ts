// F7c foco-teclado: em 8 telas, cada parada do Tab tem anel visível (>= 2 px, contraste >= 3:1 contra o fundo) e nunca cai em elemento escondido ou fora da tela.
import type { Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type App } from "./app";
import { abreTela, TELAS } from "./telas";
import { abrirRaiz } from "./grupos";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
function prepare(dir: string) {
  const b = { sessionId: "p390", timestamp: at(0), cwd: "/r", uuid: "q0", isSidechain: false };
  mkdirSync(join(dir, "claude", "p"), { recursive: true });
  writeFileSync(join(dir, "claude", "p", "p390.jsonl"), JSON.stringify({ ...b, type: "user", message: { role: "user", content: "vai" } }) + "\n");
}
const passo = (id: string, depth: number, kind: string, extra: object = {}) => ({ id, depth, kind, name: `${kind} ${id}`, startMs: null, durationMs: 1500, status: "ok", ...extra });
const SPANS = [passo("r", 0, "agente", { run: 1, durationMs: 60000 }), ...Array.from({ length: 70 }, (_, i) => passo(`f${i}`, 1, "ferramenta"))];

async function abrePassos(page: Page, app: App) {
  const id = app.runId("p390");
  await page.route(`**/api/runs/${id}/spans`, async (route) => {
    const data = await (await route.fetch()).json();
    await route.fulfill({ json: { ...data, spans: SPANS } });
  });
  await page.goto(app.url(`/?run=${id}`));
  await expect(page.getByRole("table", { name: "Passos da execução" })).toBeVisible();
  await abrirRaiz(page);
  await page.mouse.move(0, 0);
}

// uma parada do Tab: o que o navegador pinta no elemento focado
const medida = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body || el === document.documentElement) return null;
    const rgba = (c: string) => {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (!m) return [0, 0, 0, 0];
      const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
    };
    const lum = ([r, g, b]: number[]) => {
      const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    // fundo contra o qual o anel aparece: o do pai quando o anel fica fora do elemento (offset >= 0), o do próprio elemento quando fica dentro; compõe até um opaco
    const fundo = (alvo: HTMLElement) => {
      let acc = [0, 0, 0, 0];
      for (let n: Element | null = parseFloat(getComputedStyle(alvo).outlineOffset) >= 0 ? alvo.parentElement : alvo; n; n = n.parentElement) {
        const c = rgba(getComputedStyle(n).backgroundColor);
        const a = c[3] * (1 - acc[3]);
        const t = acc[3] + a;
        if (t > 0) acc = [(acc[0] * acc[3] + c[0] * a) / t, (acc[1] * acc[3] + c[1] * a) / t, (acc[2] * acc[3] + c[2] * a) / t, t];
        if (acc[3] >= 0.99) break;
      }
      return acc;
    };
    const cr = (a: number[], b: number[]) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    // F6b lista-densa: o anel do título da lista vai na linha inteira (o link se estica sobre ela), como o V8 do visual-geral
    // o anel de button.tema é desenhado no filho .tema-trilho, e o de button.mais no ::before de .pontos (mais-paginas.css): mede onde o anel está
    const alvo = el.matches(".run-nome")
      ? (el.closest(".run-item") as HTMLElement | null) ?? el
      : el.matches("button.tema")
        ? (el.querySelector(".tema-trilho") as HTMLElement | null) ?? el
        : el.matches("button.mais")
          ? (el.querySelector(".pontos") as HTMLElement | null) ?? el
          : el;
    const bg = fundo(alvo);
    // no ::before de .pontos o anel é a sombra do pseudo-elemento, então o estilo lido é o dele
    const cs = getComputedStyle(alvo, el.matches("button.mais") ? "::before" : null);
    const anel = { largura: 0, contraste: 0, tipo: "nenhum" };
    if (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) {
      anel.largura = parseFloat(cs.outlineWidth);
      anel.contraste = cr(rgba(cs.outlineColor), bg);
      anel.tipo = "outline";
    }
    const sombra = cs.boxShadow.match(/(rgba?\([^)]+\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px\s+([\d.]+)px(?!\s*inset)/);
    if (sombra && !cs.boxShadow.includes("inset") && parseFloat(sombra[5]) > anel.largura) {
      anel.largura = parseFloat(sombra[5]);
      anel.contraste = cr(rgba(sombra[1]), bg);
      anel.tipo = "box-shadow";
    }
    const r = el.getBoundingClientRect();
    let escondido = r.width <= 0 || r.height <= 0;
    for (let n: Element | null = el; n && !escondido; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.display === "none" || s.visibility === "hidden" || s.opacity === "0") escondido = true;
    }
    const dentro = r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
    return { id: `${el.tagName.toLowerCase()}${el.getAttribute("data-testid") ? `[${el.getAttribute("data-testid")}]` : ""}.${String(el.getAttribute("class") ?? "").split(" ")[0]} "${(el.textContent ?? "").trim().slice(0, 24)}"`, ...anel, escondido, dentro };
  });

async function percorre(page: Page, rotulo: string): Promise<string[]> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const ruins: string[] = [];
  let paradas = 0;
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    let m = await medida(page);
    // a página ainda monta (dados chegando): a 1ª parada tenta de novo antes de dar a tela por sem foco
    for (let t = 0; !m && i === 0 && t < 5; t++) {
      await page.waitForTimeout(300);
      await page.keyboard.press("Tab");
      m = await medida(page);
    }
    if (!m) break;
    paradas++;
    if (m.escondido || !m.dentro) ruins.push(`${m.id}: escondido/fora da tela`);
    else if (m.largura < 2 || m.contraste < 3) ruins.push(`${m.id}: ${m.tipo} ${m.largura}px contraste ${m.contraste.toFixed(2)}`);
  }
  expect(paradas, `${rotulo}: o Tab para em algum elemento`).toBeGreaterThan(0);
  return ruins.map((r) => `${rotulo} | ${r}`);
}

for (const scheme of ["light", "dark"] as const) {
  test(`FT-1 ${scheme}: as 8 telas têm anel de foco visível a 1440 em cada parada do Tab`, async ({ browser, start }) => {
    const app = await start({ prepare });
    const context = await browser.newContext({ colorScheme: scheme, viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const ruins: string[] = [];
    for (const tela of TELAS) {
      await abreTela(page, app, tela);
      ruins.push(...(await percorre(page, `${tela} ${scheme}`)));
    }
    await abrePassos(page, app);
    ruins.push(...(await percorre(page, `Passos ${scheme}`)));
    await context.close();
    expect(ruins).toEqual([]);
  });
}

test("FT-2: a 390 os Passos têm anel de foco visível em cada parada do Tab", async ({ browser, start }) => {
  const app = await start({ prepare });
  const context = await browser.newContext({ colorScheme: "light", viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await abrePassos(page, app);
  const ruins = await percorre(page, "Passos 390");
  await context.close();
  expect(ruins).toEqual([]);
});

test("FT-3: o botão Mostrar mais tem 36 px de altura, como os outros botões, e fica à esquerda", async ({ page, start }) => {
  const app = await start({ prepare });
  await page.setViewportSize({ width: 1440, height: 900 });
  await abrePassos(page, app);
  const mais = page.getByRole("button", { name: /^Mostrar mais/ });
  await expect(mais).toBeVisible();
  const h = (await mais.boundingBox())!.height;
  expect(Math.abs(h - 36), `altura do Mostrar mais ${h}`).toBeLessThanOrEqual(1);
  const tabela = (await page.getByRole("table", { name: "Passos da execução" }).boundingBox())!;
  expect(Math.abs((await mais.boundingBox())!.x - tabela.x)).toBeLessThanOrEqual(2);
});
