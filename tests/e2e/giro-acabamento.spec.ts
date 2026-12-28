// GIRO-E5 (acabamento): relatório HTML do giro sem quebra de linha nas células de quando e de estado (1440x900, sem rolagem lateral em 390x844),
// e o botão "Rodar giro" desabilitado com contraste, mais o marcador de abrir do resumo do plano.
// Dados inventados, mesma rota falsa do GIRO-E3. Precisa de `npm run build` antes (só o teste de tela).
// Esperado FALHAR hoje: htmlDoGiro ainda não põe a classe "estado-etapa" nas células de estado (o src não é deste worker);
// o botão desabilitado tem opacity .5 e o mesmo fundo do corpo; o summary não tem ::before.
import { expect, test } from "./app";
import { htmlDoGiro, type EtapaResumo, type GiroResumo, type UsoDoAgente } from "../../src/server/giro";

const IDS = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release"] as const;
const agenteFalso = (papel: "supervisor" | "worker", especialista: string, usd: number): UsoDoAgente => ({
  papel, especialista, modelo: "claude-haiku-5-5", sessao: "sessao-inventada", chamadas: 1,
  tokens: { entrada: 1000, escritaCurta: 100, escritaLonga: 200, leitura: 2000, saida: 100 },
  ms: 500, usd, semCusto: null,
} as UsoDoAgente);
// cada etapa tem um horário ISO próprio e uma prova com uma chave curta
const etapa = (id: (typeof IDS)[number], i: number): EtapaResumo => ({
  id, estado: "feita", em: new Date(Date.UTC(2026, 11, 27, 10, i, 0)).toISOString(), ms: 10,
  simulado: id === "pr" || id === "release", prova: { ok: true },
  agente: id === "plano" ? agenteFalso("supervisor", "giro-supervisor", 0.000123)
    : id === "implementa" ? agenteFalso("worker", "giro-worker", 0.000456) : null,
});
const giro: GiroResumo = {
  id: "giro-e5-1", palavra: "Aurora", em: "2026-12-27T10:00:00.000Z", estado: "concluido",
  etapas: IDS.map(etapa), totalMs: 90, totalUsd: 0.000123 + 0.000456,
};

test("GIRO-E5 (relatório): células de quando e de estado numa linha só, sem rolagem lateral", async ({ page }) => {
  const html = htmlDoGiro(giro);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.setContent(html);
  const celulas = page.locator("td.quando, td.estado-etapa");
  // 9 etapas com quando, 9 etapas com estado e a célula de estado do Total
  await expect(page.locator("td.quando")).toHaveCount(9);
  await expect(page.locator("td.estado-etapa")).toHaveCount(10);

  // o texto de cada célula ocupa uma linha só: os retângulos do Range têm o mesmo topo (até 2 px)
  const linhas = await celulas.evaluateAll((els) =>
    els.map((td) => {
      const r = document.createRange();
      r.selectNodeContents(td);
      return { texto: td.textContent?.trim() ?? "", tops: [...r.getClientRects()].map((x) => x.top) };
    }));
  for (const { texto, tops } of linhas) {
    expect(tops.length, `sem retângulo de texto: "${texto}"`).toBeGreaterThan(0);
    expect(Math.max(...tops) - Math.min(...tops), `quebra de linha em "${texto}"`).toBeLessThanOrEqual(2);
  }

  const larguraDesktop = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(larguraDesktop).toBeLessThanOrEqual(1440);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.setContent(html);
  const larguraCelular = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(larguraCelular).toBeLessThanOrEqual(390);
});

test("GIRO-E5 (tela): Rodar giro desabilitado com contraste e marcador no resumo do plano", async ({ page, start }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let giros: unknown[] = [];
  await page.route("**/api/teste-simples/giro*", async (route) => {
    if (route.request().method() === "POST") {
      giros = [giro];
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ giro }) });
    } else {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ giros }) });
    }
  });
  const app = await start();
  await page.goto(app.url("/teste-simples"));
  await page.getByRole("button", { name: "Giro completo", exact: true }).click();

  // sem palavra o botão fica desabilitado, mas precisa continuar legível e com cor própria
  const botao = page.getByRole("button", { name: "Rodar giro", exact: true });
  await expect(botao).toBeDisabled();
  const cores = await botao.evaluate((el) => ({
    opacidade: getComputedStyle(el).opacity,
    fundo: getComputedStyle(el).backgroundColor,
    fundoDoCorpo: getComputedStyle(document.body).backgroundColor,
  }));
  expect(parseFloat(cores.opacidade), "opacidade do botão desabilitado").toBeGreaterThanOrEqual(0.7);
  expect(["rgba(0, 0, 0, 0)", "transparent", "rgb(255, 255, 255)"], "fundo do botão desabilitado").not.toContain(cores.fundo);
  expect(cores.fundo, "fundo do botão igual ao do corpo").not.toBe(cores.fundoDoCorpo);

  // depois de um giro, o resumo do plano tem o marcador de abrir (::before com conteúdo)
  await page.getByLabel("Uma palavra", { exact: true }).fill("Aurora");
  await botao.click();
  await expect(page.getByTestId("giro-mapa").locator('[data-etapa="release"]')).toHaveAttribute("data-estado", "feita");
  const resumoDoPlano = page.getByTestId("giro-mapa").locator('li[data-etapa="plano"] details summary');
  await expect(resumoDoPlano).toHaveCount(1);
  const marcador = await resumoDoPlano.evaluate((el) => getComputedStyle(el, "::before").content);
  expect(marcador, "marcador de abrir do summary").not.toBe("none");
  expect(marcador, "marcador de abrir do summary").not.toBe("normal");
});
