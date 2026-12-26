// Tarefa 346 (relatorios-conta, B-2 e B-3): nenhuma linha de grade dos gráficos do FinOps passa atrás de um rótulo de valor,
// na tela e no PDF impresso. Critério geométrico no DOM: a grade horizontal não cai dentro da caixa de um `.rotulo-valor`
// que ela cruza na horizontal. Dados INVENTADOS (buckets sintéticos, loja fictícia).
// Mensagem esperada na base: "linha de grade dentro do rótulo" no gráfico em US$ (1248 × 790).
import type { Page } from "@playwright/test";
import { type App, expect, openFinops, test } from "./app";

const GRAFICOS = ["finops-grafico-usd", "finops-grafico-chamadas", "finops-grafico-tokens"] as const;

const balde = (key: string, calls: number, nano: number | null, t: [number, number, number, number]) => ({
  key,
  metric: { calls, missing: 0, nanoUsd: nano, startedAt: null, endedAt: null, durationMs: 1000, agents: 1, tokens: { input: t[0], output: t[1], cacheWriteShort: t[2], cacheWriteLong: 0, cacheRead: t[3], reasoning: 0, total: t[0] + t[1] + t[2] + t[3] } },
});
/** Doze dias de dezembro com valores que pousam perto das marcas da escala (onde a grade passa). */
const DIAS = Array.from({ length: 12 }, (_, i) => balde(`2026-12-${String(i + 1).padStart(2, "0")}`, (i % 5) * 900 + 40, ((i * 37) % 11) * 42e9 + 1e9, [1_000 * i, 400_000 * (i + 1), 2_000_000 * (i + 1), 90_000_000 * (i + 1)]));

async function comDias(page: Page, app: App) {
  await page.addInitScript(() => {
    const w = window as unknown as { impressoes: number };
    w.impressoes = 0;
    window.print = () => void w.impressoes++;
  });
  await page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
    const body = await (await route.fetch()).json();
    body.buckets = DIAS;
    await route.fulfill({ json: body }).catch(() => {});
  });
  await openFinops(page, app);
  await expect(page.getByTestId("finops-dias")).toBeVisible();
}

/** Rótulos de valor do gráfico e as linhas de grade horizontais que passam dentro da caixa de algum deles. */
async function atrasDosRotulos(page: Page, id: string) {
  await page.getByTestId(id).evaluate((el) => el.scrollIntoView({ block: "center" }));
  return page.getByTestId(id).evaluate((el) => {
    const rotulos = [...el.querySelectorAll(".rotulo-valor")].map((t) => ({ texto: t.textContent ?? "", box: t.getBoundingClientRect() }));
    const grades = [...el.querySelectorAll(".recharts-cartesian-grid line")].map((l) => l.getBoundingClientRect()).filter((r) => r.height < 1 && r.width > 0);
    // um `rect.fundo-rotulo` opaco, pintado depois da grade e cobrindo a caixa do texto, também tira a linha de trás do rótulo
    const fundos = [...el.querySelectorAll("rect.fundo-rotulo")]
      .filter((f) => {
        const s = getComputedStyle(f);
        const grade = el.querySelector(".recharts-cartesian-grid");
        const depois = !!grade && !!(grade.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING);
        return depois && s.fill !== "none" && !/rgba\(.*, 0\)|transparent/.test(s.fill) && Number(s.opacity) === 1 && Number(s.fillOpacity) === 1;
      })
      .map((f) => f.getBoundingClientRect());
    const coberto = (b: DOMRect) => fundos.some((f) => f.left <= b.left + 1 && f.right >= b.right - 1 && f.top <= b.top + 1 && f.bottom >= b.bottom - 1);
    const dentro = rotulos.filter((r) => !coberto(r.box)).flatMap((r) =>
      grades
        .filter((g) => g.top > r.box.top + 1 && g.top < r.box.bottom - 1 && g.left < r.box.right && g.right > r.box.left)
        .map((g) => `${r.texto} @ ${Math.round(g.top)} em [${Math.round(r.box.top)}, ${Math.round(r.box.bottom)}]`),
    );
    return { rotulos: rotulos.length, dentro };
  });
}

async function semGradeNoRotulo(page: Page) {
  for (const id of GRAFICOS) {
    const { rotulos, dentro } = await atrasDosRotulos(page, id);
    // o teste só vale se há rótulos para medir
    expect(rotulos, `${id}: sem rótulos para medir`).toBeGreaterThan(0);
    expect(dentro, `${id}: linha de grade passa atrás de rótulo`).toEqual([]);
  }
}

test("GR-1 (B-2): a 1248×790, nos três gráficos do dia a dia, nenhuma linha de grade cai dentro de um rótulo de valor", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1248, height: 790 });
  await comDias(page, app);
  await semGradeNoRotulo(page);
});

test("GR-2 (B-2): a 984×662, o mesmo critério na tela clara", async ({ page, start }) => {
  const app = await start();
  await page.context().addCookies([{ name: "obs-tema", value: "light", url: app.origin }]);
  await page.setViewportSize({ width: 984, height: 662 });
  await comDias(page, app);
  await semGradeNoRotulo(page);
});

test("GR-3 (B-3): no PDF impresso em retrato, o mesmo critério nos três gráficos (o clique em Baixar PDF prepara a folha)", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1272, height: 800 });
  await comDias(page, app);
  const antes = await page.evaluate(() => (window as unknown as { impressoes: number }).impressoes);
  await page.getByRole("button", { name: "Baixar PDF", exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { impressoes: number }).impressoes)).toBe(antes + 1);
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await page.emulateMedia({ media: "print" });
  await page.setViewportSize({ width: 688, height: 1000 });
  await semGradeNoRotulo(page);
});
