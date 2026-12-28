// GIRO-E2E (mapa acende só pelo giro): o Fluxo do giro completo mostra o percurso do giro mais recente. Dados inventados; nada real.
// Vai para tests/e2e/giro-mapa.spec.ts (baseado em tests/e2e/giro.spec.ts). Precisa de `npm run build` antes.
import { expect, test } from "./app";

const IDS = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release"];
const etapa = (id: string) => ({
  id, estado: "feita", em: "2026-12-27T10:00:00.000Z", ms: 10, simulado: false, prova: {}, agente: null,
});
const giro = {
  id: "giro-e2e-mapa", palavra: "Aurora", em: "2026-12-27T10:00:00.000Z", estado: "concluido",
  etapas: IDS.map(etapa), totalMs: 90, totalUsd: 0,
};

// o Fluxo pede o mapa da Factory: todas as etapas sem dado, para o desenho aparecer sem pergunta de Factory
const etapaVazia = { n: null, parcial: false, itens: [] };
const fluxoVazio = {
  periodo: { chave: "hoje", rotulo: "Hoje" },
  registro: "ausente",
  // TODO: confirmar em src/lib/fluxo.ts a lista de IdEtapa (supervisor e retorno são lidos pelo Fluxo)
  etapas: Object.fromEntries([...IDS, "supervisor", "retorno"].map((id) => [id, etapaVazia])),
};

test("GIRO-E2E: o mapa acende só as nove etapas do giro mais recente", async ({ page, start }) => {
  let giros: unknown[] = [];
  await page.route("**/api/teste-simples/giro*", async (route) => {
    if (route.request().method() === "POST") {
      giros = [giro];
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ giro }) });
    } else {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ giros }) });
    }
  });
  await page.route("**/api/factories/fluxo*", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(fluxoVazio) }));

  const app = await start();
  await page.goto(app.url("/teste-simples"));
  await page.getByRole("button", { name: "Giro completo", exact: true }).click();

  // só as fichas do mapa contam: o seletor exclui a resposta (data-testid="percurso-respondida")
  const fichas = page.getByTestId("fluxo").locator('button[data-testid^="fluxo-etapa-"][data-percurso]');

  // antes de rodar: nenhuma ficha acesa
  await expect(page.getByTestId("fluxo")).toBeVisible();
  await expect(fichas).toHaveCount(0);

  await page.getByLabel("Uma palavra", { exact: true }).fill("Aurora");
  await page.getByRole("button", { name: "Rodar giro", exact: true }).click();

  // depois: nove fichas acesas, a última é "aqui" e as outras "passou"
  await expect(fichas).toHaveCount(9);
  await expect(page.getByTestId("fluxo").locator('[data-testid="fluxo-etapa-release"]')).toHaveAttribute("data-percurso", "aqui");
  await expect(page.getByTestId("fluxo").locator('[data-testid="fluxo-etapa-pedido"]')).toHaveAttribute("data-percurso", "passou");
});
