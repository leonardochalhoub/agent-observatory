// GIRO-E3 (tela 2): resumo do giro antes do fluxo, medidas do agente em <details>, alvos de 44 px a 1440x900.
// Dados inventados, mesma rota falsa do GIRO-E1. Precisa de `npm run build` antes.
// Forma assumida do texto: "90 ms", "US$ 0.000579", "6800" (tokens: 2 agentes x 3400), "2 chamadas".
// Esperado FALHAR hoje: a tela ainda não tem giro-resumo nem details.
import { expect, test } from "./app";

const IDS = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release"];
const agenteFalso = (papel: string, especialista: string, usd: number) => ({
  papel, especialista, modelo: "claude-haiku-5-5", sessao: "sessao-inventada", chamadas: 1,
  tokens: { entrada: 1000, escritaCurta: 100, escritaLonga: 200, leitura: 2000, saida: 100 },
  ms: 500, usd, semCusto: null,
});
const etapa = (id: string) => ({
  id, estado: "feita", em: "2026-12-27T10:00:00.000Z", ms: 10,
  simulado: id === "pr" || id === "release", prova: {},
  agente: id === "plano" ? agenteFalso("supervisor", "giro-supervisor", 0.000123)
    : id === "implementa" ? agenteFalso("worker", "giro-worker", 0.000456) : null,
});
const giro = {
  id: "giro-e3-1", palavra: "Aurora", em: "2026-12-27T10:00:00.000Z", estado: "concluido",
  etapas: IDS.map(etapa), totalMs: 90, totalUsd: 0.000123 + 0.000456,
};

test("GIRO-E3: resumo com tempo, custo, tokens e chamadas antes do fluxo; medidas do agente em details", async ({ page, start }) => {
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

  // (3) antes de rodar: sem registro, nunca zero
  const resumo = page.getByTestId("giro-resumo");
  await expect(resumo).toContainText("sem registro");
  await expect(resumo).not.toContainText("0 ms");

  await page.getByLabel("Uma palavra", { exact: true }).fill("Aurora");
  await page.getByRole("button", { name: "Rodar giro", exact: true }).click();
  await expect(page.getByTestId("giro-mapa").locator('[data-etapa="release"]')).toHaveAttribute("data-estado", "feita");

  // (1) números do giro no resumo: tempo, custo em 6 casas, tokens somados e chamadas
  await expect(resumo).toContainText("90 ms");
  await expect(resumo).toContainText(`US$ ${(0.000123 + 0.000456).toFixed(6)}`);
  await expect(resumo).toContainText("6800");
  await expect(resumo).toContainText(/\b2 chamadas\b/);

  // (2) o resumo vem antes do fluxo e tem o link do HTML
  const antesDoFluxo = await page.evaluate(() => {
    const r = document.querySelector('[data-testid="giro-resumo"]');
    const f = document.querySelector('[data-testid="fluxo"]');
    return !!r && !!f && (r.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  });
  expect(antesDoFluxo).toBe(true);
  await expect(resumo.getByRole("link", { name: "Abrir HTML" })).toHaveCount(1);

  // (4) etapas sem agente têm altura de uma linha (<= 44 px); o plano abre com <details> fechado
  const mapa = page.getByTestId("giro-mapa");
  const semAgente = mapa.locator('li[data-etapa]:not([data-etapa="plano"]):not([data-etapa="implementa"])');
  await expect(semAgente).toHaveCount(7);
  for (const li of await semAgente.all()) {
    const caixa = await li.boundingBox();
    expect(caixa, "etapa sem caixa visível").not.toBeNull();
    expect(caixa!.height).toBeLessThanOrEqual(44);
  }
  const detalhes = mapa.locator('li[data-etapa="plano"] details');
  await expect(detalhes).toHaveCount(1);
  await expect(detalhes).toHaveJSProperty("open", false);
  await expect(detalhes.locator("summary")).toContainText("claude-haiku-5-5");
  await expect(detalhes.locator("summary")).toContainText("US$ 0.000123");
  await detalhes.locator("summary").click();
  await expect(detalhes).toHaveJSProperty("open", true);
  await expect(detalhes).toContainText("1000");
});
