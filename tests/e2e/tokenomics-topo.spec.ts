// F384: contas inventadas de tokenomics-dados e dashboard-cena; cada total fecha por dia e origem.
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS_TRES, fabricasDe } from "./tokenomics-dados";
import { cena, dashboardFalso } from "./dashboard-cena";
import { comFabricas, escolheNoTopo } from "./tokenomics-topo";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const top = (page: Page, id: string) => page.getByTestId(`tokenomics-topo-${id}`);

async function abre(page: Page, app: App, caminho = "/tokenomics?periodo=semana") {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.route(/\/api\/tokenomics(\?.*)?$/, (r) => r.fulfill({ json: DADOS_TRES }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  // Mesmo formato de dashboard-cena.ts: nanoUSD e ms correspondem à conta global inventada do topo.
  const dash = dashboardFalso("semana", {
    custo: { nanoUsd: 32_000_000_000, antes: null, semPreco: 0, modelosSemPreco: [] },
    tempo: { ms: 151_200_000, antes: null },
  });
  await cena(page, { dashboard: () => dash });
  await page.goto(app.url(caminho));
  await expect(page.locator("#b1 h1")).toBeVisible();
}

test("A-1: os quatro totais, os dias e as origens fecham na janela global e na Padaria", async ({ page, start }) => {
  const app = await comFabricas(start);
  for (const factory of [null, "padaria"] as const) {
    await abre(page, app);
    if (factory) await escolheNoTopo(page, factory);
    for (const [id, label] of [["equivalente", "Equivalente em API"], ["tokens", "Tokens processados"], ["atividade", "Tempo de atividade"], ["custo-tarefa", "Custo por tarefa"]]) {
      await expect(top(page, id)).toContainText(label);
    }
    if (!factory) {
      // Global: dias 5+7+9+11 = US$32 e 6+9+12+15 = 42 h (o dashboard arredonda a medida a 12 h na fixture).
      await expect(top(page, "equivalente")).toContainText("US$ 32,00");
      await expect(top(page, "atividade")).toContainText("12");
      await expect(top(page, "dia")).toContainText("32");
      await expect(top(page, "origem")).toContainText("32");
    } else {
      // Padaria: dias 4+5 = US$9 e 5+8 = 13 h; custo por tarefa 9 ÷ 3 concluídas com preço = US$3.
      await expect(top(page, "equivalente")).toContainText("US$ 9,00");
      await expect(top(page, "atividade")).toContainText("13");
      await expect(top(page, "dia")).toContainText("9");
      await expect(top(page, "origem")).toContainText("9");
    }
    await page.unrouteAll();
  }
});

test("A-1: clicar em Horas troca a série para a soma de atividade do Dashboard", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app);
  await page.getByRole("button", { name: "Horas" }).click();
  await expect(top(page, "dia")).toContainText("42"); // 6+9+12+15 horas agente nos dias globais.
});

test("A-2: a Oficina explica os dados ausentes e não repete o total geral", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app);
  await escolheNoTopo(page, "oficina");
  await expect(top(page, "sem-factory")).toContainText("fora");
  await expect(top(page, "sem-factory")).toContainText("US$ 0,20");
  await expect(top(page, "equivalente")).not.toContainText("US$ 32,00");
  await expect(top(page, "custo-tarefa")).toContainText(/sem dado|sem tarefa|ausente/i);
});
