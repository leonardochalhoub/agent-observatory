// GIRO-E2: giro completo no celular (390x844), com a mesma rota falsa de GIRO-E1. Dados inventados.
// Vai para tests/e2e/giro.spec.ts (ou um arquivo irmão). Precisa de `npm run build` antes.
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
  id: "giro-e2e-1", palavra: "Aurora", em: "2026-12-27T10:00:00.000Z", estado: "concluido",
  etapas: IDS.map(etapa), totalMs: 90, totalUsd: 0.000123 + 0.000456,
};

test("GIRO-E2: no celular a tela do giro cabe em 390 px e os alvos de toque têm 44 px", async ({ page, start }) => {
  await page.setViewportSize({ width: 390, height: 844 });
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
  await page.getByLabel("Uma palavra", { exact: true }).fill("Aurora");
  await page.getByRole("button", { name: "Rodar giro", exact: true }).click();
  await expect(page.getByTestId("giro-mapa").locator('[data-etapa="release"]')).toHaveAttribute("data-estado", "feita");

  // nenhuma rolagem horizontal
  const largura = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(largura).toBeLessThanOrEqual(390);

  // alvos de toque: botão de envio, os dois botões de modo e o link do HTML
  const alvos = [
    page.getByRole("button", { name: "Rodar giro", exact: true }),
    page.getByRole("button", { name: "Pergunta", exact: true }),
    page.getByRole("button", { name: "Giro completo", exact: true }),
    page.getByRole("link", { name: "Abrir HTML" }).first(),
  ];
  for (const alvo of alvos) {
    const caixa = await alvo.boundingBox();
    expect(caixa, "alvo sem caixa visível").not.toBeNull();
    expect(caixa!.height).toBeGreaterThanOrEqual(44);
  }
});
