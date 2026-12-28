// GIRO-E1 (B-4 e B-5): giro completo na tela, com a rota falsa. Dados inventados; nada real.
// Vai para tests/e2e/giro.spec.ts. Precisa de `npm run build` antes.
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

test("GIRO-E1: giro completo com as nove etapas, custo total e link do HTML", async ({ page, start }) => {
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
  await expect(page.getByRole("button", { name: "Giro completo", exact: true })).toHaveAttribute("aria-pressed", "true");

  // antes de rodar: nove etapas visíveis, todas sem registro
  const mapa = page.getByTestId("giro-mapa");
  await expect(mapa.locator("[data-etapa]")).toHaveCount(9);
  await expect(mapa.locator('[data-estado="sem-registro"]')).toHaveCount(9);

  // vazio não envia
  const botao = page.getByRole("button", { name: "Rodar giro", exact: true });
  await expect(botao).toBeDisabled();
  await page.getByLabel("Uma palavra", { exact: true }).fill("Aurora");
  await botao.click();

  // depois: todas feitas, em ordem
  for (const id of IDS) await expect(mapa.locator(`[data-etapa="${id}"]`)).toHaveAttribute("data-estado", "feita");
  // tokens e modelo na etapa de agente
  await expect(mapa.locator('[data-etapa="plano"]')).toContainText("claude-haiku-5-5");
  await expect(mapa.locator('[data-etapa="plano"]')).toContainText("1000");
  // PR simulado (o texto "simulado" também existe no rótulo; por isso a checagem é frouxa)
  await expect(mapa.locator('[data-etapa="pr"]')).toContainText("simulado");
  // total em US$ com seis casas
  await expect(page.getByTestId("giro-total")).toContainText(`US$ ${(0.000123 + 0.000456).toFixed(6)}`);
  // link do HTML
  const link = page.getByRole("link", { name: "Abrir HTML" }).first();
  await expect(link).toHaveAttribute("href", "/api/teste-simples/giro?html=giro-e2e-1");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", /noopener/);
});
