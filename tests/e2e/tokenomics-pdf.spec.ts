// Tokenomics em PDF (tarefa 325, folha tokenomics-pdf). Dados INVENTADOS (tokenomics-dados.ts).
// O diálogo de impressão não abre no teste: window.print é trocado por um contador, e o PDF sai por page.pdf() com o @page da página.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS_TRES, fabricasDe } from "./tokenomics-dados";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const TITULOS = DADOS_TRES.tarefas.map((t) => t.titulo);
const soma = { chamadas: 19, ferramentas: 4, nova: 10900, gravada: 500, relida: 109000, sai: 1090, raciocinio: 327, nanoUsd: 13, semPreco: 0 };
/** O nível de uma factory no bloco de camadas: as linhas têm o título das tarefas. */
const LINHAS = [1, 2, 3].map((id) => ({ id, nome: TITULOS[id - 1], ...soma }));

async function abre(page: Page, app: App, caminho = "/tokenomics?periodo=semana", o: { idioma?: "pt" | "es" | "en"; tema?: "claro" | "escuro"; largura?: number } = {}) {
  await page.addInitScript(() => {
    const w = window as unknown as { impressoes: number };
    w.impressoes = 0;
    window.print = () => void w.impressoes++;
  });
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: o.idioma ?? "pt", url: app.origin }]);
  if (o.tema) await page.context().addCookies([{ name: "obs-tema", value: o.tema === "escuro" ? "dark" : "light", url: app.origin }]);
  await page.emulateMedia({ colorScheme: o.tema === "escuro" ? "dark" : "light" });
  await page.setViewportSize({ width: o.largura ?? 1272, height: 662 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS_TRES }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.route(/\/api\/tokenomics\/camadas(\?.*)?$/, (r) =>
    r.fulfill({ json: { nivel: "factory", caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }, { nivel: "factory", id: "padaria", nome: "Padaria Aurora" }], total: soma, linhas: LINHAS, quantas: 3, pagina: null, paginas: null, noTempo: [] } }),
  );
  await page.goto(app.url(caminho));
  await expect(page.locator("#b1 h1")).toBeVisible();
  await page.locator(".exportar summary").click();
}

const baixar = (page: Page) => page.getByRole("button", { name: "Baixar PDF", exact: true });
const impressoes = (page: Page) => page.evaluate(() => (window as unknown as { impressoes: number }).impressoes);
/** Largura e altura da primeira página do PDF que a página imprimiria, pelo @page dela. */
async function folha(page: Page): Promise<[number, number]> {
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
  const m = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/.exec(pdf);
  return [Number(m![1]), Number(m![2])];
}
/** Os números da aba, na ordem do documento. */
const totais = (page: Page) => page.locator("#b3 [data-num] b, #beaba [data-num] b").allInnerTexts();

test("PDF-1 (B-1, B-2, B-3): o botão tem Retrato (marcado) e Paisagem; cada um imprime a folha certa e avisa", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=semana", { largura: 984 });
  const retrato = page.getByRole("radio", { name: "Retrato", exact: true });
  const paisagem = page.getByRole("radio", { name: "Paisagem", exact: true });
  await expect(retrato).toBeChecked();
  expect((await baixar(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await baixar(page).evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(12);
  const aviso = page.getByTestId("pdf-aviso");
  await expect(aviso).toHaveAttribute("aria-live", "polite");

  await baixar(page).click();
  await expect.poll(() => impressoes(page)).toBe(1);
  await expect(aviso).toContainText("PDF");
  let [l, a] = await folha(page);
  expect(a).toBeGreaterThan(l);

  await paisagem.check();
  await baixar(page).click();
  await expect.poll(() => impressoes(page)).toBeGreaterThanOrEqual(2);
  [l, a] = await folha(page);
  expect(l).toBeGreaterThan(a);
});

test("PDF-2 (B-4): na impressão saem menu, faixa, rodapé, filtros, quadro, diálogos e todo título de tarefa", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=semana&camada=fpadaria");
  await expect(page.locator("#camadas [data-linha]")).toHaveCount(3);
  // listas abertas na tela também não podem ir para o papel
  await page.locator(".tk details").evaluateAll((d) => d.forEach((e) => ((e as HTMLDetailsElement).open = true)));
  await page.emulateMedia({ media: "print" });
  for (const sel of ["header.top", '[data-testid="faixa"]', '[data-testid="rodape"]', ".tk .barra", ".tk .vivo", "#b2q", "#f-t"]) await expect(page.locator(sel).first(), sel).toBeHidden();
  await expect(baixar(page)).toBeHidden();
  const texto = await page.evaluate(() => document.body.innerText);
  for (const t of TITULOS) expect(texto, t).not.toContain(t);
  // o papel diz de que período é, sem título de tarefa
  const cabecalho = page.getByTestId("pdf-cabecalho");
  await expect(cabecalho).toBeVisible();
  await expect(cabecalho).toContainText("Tokenomics");
  await expect(cabecalho).toContainText("21/12");
  await expect(cabecalho).toContainText("24/12");
  await page.emulateMedia({ media: "screen" });
  await expect(cabecalho).toBeHidden();
});

test("PDF-3 (B-6): o papel traz os mesmos totais da tela", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expect(page.locator('#beaba [data-num="entrada"] b')).toHaveText("10.900");
  const tela = await totais(page);
  expect(tela.length).toBeGreaterThanOrEqual(9);
  await page.emulateMedia({ media: "print" });
  expect(await totais(page)).toEqual(tela);
  for (const b of await page.locator("#b3 [data-num] b, #beaba [data-num] b").all()) await expect(b).toBeVisible();
});

test("PDF-4 (B-5): mesmo com a tela escura, o papel é claro, legível, com 10 pt ou mais e sem bloco cortado", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=semana", { tema: "escuro" });
  await page.emulateMedia({ media: "print", colorScheme: "dark" });
  const r = await page.evaluate(() => {
    const luz = (c: string) => {
      const [r, g, b] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map((x) => {
        const s = Number(x) / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const pequenos: string[] = [];
    for (const e of Array.from(document.querySelectorAll("main *"))) {
      if (e.closest("svg") || !e.checkVisibility({ visibilityProperty: true })) continue;
      if (!Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
      const px = parseFloat(getComputedStyle(e).fontSize);
      // 10 pt = 13,33 px; o que só o leitor de tela lê (1 px de largura) não vai ao papel
      if (px > 0 && px < 13.3 && e.getBoundingClientRect().width > 1) pequenos.push(`${px}px ${e.textContent!.trim().slice(0, 30)}`);
    }
    const blocos = Array.from(document.querySelectorAll(".tk .card, .tk .num[data-num]")).filter((e) => e.checkVisibility());
    const quebras = Array.from(document.querySelectorAll("main *")).filter((e) => {
      const s = getComputedStyle(e);
      return [s.breakBefore, s.breakAfter].some((v) => ["page", "always", "left", "right"].includes(v));
    });
    const est = getComputedStyle(document.querySelector("#b3 .num.est")!);
    return {
      fundo: luz(getComputedStyle(document.body).backgroundColor),
      pequenos,
      blocos: blocos.length,
      cortaveis: blocos.filter((e) => getComputedStyle(e).breakInside !== "avoid").map((e) => e.className),
      quebras: quebras.length,
      estilo: est.borderTopStyle,
      borda: 1.05 / (luz(est.borderTopColor) + 0.05),
    };
  });
  expect(r.fundo).toBeGreaterThan(0.85);
  expect(r.pequenos).toEqual([]);
  expect(r.blocos).toBeGreaterThanOrEqual(5);
  expect(r.cortaveis).toEqual([]);
  expect(r.quebras).toBe(0);
  expect(r.estilo).toBe("dashed");
  // a borda da estimativa sai escura no papel: 7:1 ou mais contra o branco
  expect(r.borda).toBeGreaterThanOrEqual(7);
  const axe = await new AxeBuilder({ page }).include("main").withRules(["color-contrast"]).analyze();
  expect(axe.violations.flatMap((v) => v.nodes.map((n) => n.target.join(" ")))).toEqual([]);
});

test("PDF-5 (B-7): em espanhol e inglês o botão e as orientações saem traduzidos", async ({ page, start }) => {
  const app = await start();
  for (const [idioma, botao, em, deitado] of [["es", "Descargar PDF", "Vertical", "Horizontal"], ["en", "Download PDF", "Portrait", "Landscape"]] as const) {
    await abre(page, app, "/tokenomics?periodo=semana", { idioma });
    await expect(page.getByRole("button", { name: botao, exact: true })).toBeVisible();
    await expect(page.getByRole("radio", { name: em, exact: true })).toBeChecked();
    await expect(page.getByRole("radio", { name: deitado, exact: true })).toBeVisible();
    await page.unrouteAll();
  }
});
