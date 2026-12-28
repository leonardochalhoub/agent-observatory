// GIRO-E6 (automático): no giro, a esteira diz que a spec é aprovada sozinha e que PR e release são simulados;
// o aviso fica acima do botão "Rodar giro"; no Pergunta a esteira segue com "humano decide".
// Dados inventados, mesma rota falsa do GIRO-E3. Precisa de `npm run build` antes.
// Esperado FALHAR hoje: a esteira do giro ainda diz "humano decide" e "Gate humano"; não há giro-aviso.
import { expect, test } from "./app";

const IDS = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release"];
const etapa = (id: string) => ({
  id, estado: "feita", em: "2026-12-27T10:00:00.000Z", ms: 10,
  simulado: id === "pr" || id === "release", prova: {}, agente: null,
});
const giro = {
  id: "giro-e6-1", palavra: "Aurora", em: "2026-12-27T10:00:00.000Z", estado: "concluido",
  etapas: IDS.map(etapa), totalMs: 90, totalUsd: null,
};

for (const [largura, altura] of [[1440, 900], [390, 844]] as const) {
  test(`GIRO-E6 (${largura}x${altura}): giro sem aprovação humana, com aviso acima do botão; Pergunta segue com humano decide`, async ({ page, start }) => {
    await page.setViewportSize({ width: largura, height: altura });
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

    // Pergunta (modo padrão): a esteira segue com "humano decide" e "Gate humano 1"
    const fluxo = page.getByTestId("fluxo");
    await expect(fluxo).toContainText("humano decide");
    await expect(fluxo).toContainText("Gate humano 1");

    await page.getByRole("button", { name: "Giro completo", exact: true }).click();
    await page.getByLabel("Uma palavra", { exact: true }).fill("Aurora");
    await page.getByRole("button", { name: "Rodar giro", exact: true }).click();
    await expect(page.getByTestId("giro-mapa").locator('[data-etapa="release"]')).toHaveAttribute("data-estado", "feita");

    // giro: a esteira não tem aprovação humana nem gate humano
    await expect(fluxo.getByTestId("fluxo-etapa-aprova")).toContainText("automática neste giro");
    await expect(fluxo.getByTestId("fluxo-etapa-pr")).toContainText("simulado, aprovação automática");
    await expect(fluxo.getByTestId("fluxo-etapa-release")).toContainText("simulado");
    await expect(fluxo).toContainText("Gate 1 automático");
    await expect(fluxo).toContainText("Gate 2 automático");
    await expect(fluxo).not.toContainText("humano decide");
    await expect(fluxo).not.toContainText("Gate humano");

    // aviso visível e acima do botão
    const aviso = page.getByTestId("giro-aviso");
    await expect(aviso).toHaveText("Neste giro ninguém aprova: a spec é aprovada automaticamente, e o PR e o release são simulados.");
    const [caixaAviso, caixaBotao] = [await aviso.boundingBox(), await page.getByRole("button", { name: "Rodar giro", exact: true }).boundingBox()];
    expect(caixaAviso, "aviso sem caixa visível").not.toBeNull();
    expect(caixaBotao, "botão sem caixa visível").not.toBeNull();
    expect(caixaAviso!.y + caixaAviso!.height).toBeLessThanOrEqual(caixaBotao!.y);
  });
}
