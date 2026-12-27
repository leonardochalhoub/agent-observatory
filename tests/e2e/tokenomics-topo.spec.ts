// F384: contas inventadas de tokenomics-dados e dashboard-cena; cada total fecha por dia e origem.
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS_TRES, fabricasDe } from "./tokenomics-dados";
import { dashboardFalso } from "./dashboard-cena";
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
  // A API dashboard é consultada com o mesmo período e factory. Mantém-se o envelope real da fixture vizinha.
  await page.route(/\/api\/dashboard(\?.*)?$/, (r) => {
    const q = new URL(r.request().url()).searchParams;
    const padaria = q.get("factory") === "padaria";
    const oficina = q.get("factory") === "oficina";
    // A mesma conta da fixture TD: centavos = nanoUSD / 10.000.000; horas vêm de ms / 3.600.000.
    const parte = (horas: number, centavos: number | null, execucoes = 1) => ({
      ms: horas * 3_600_000, horas, custoCentavos: centavos, semPreco: [], execucoes,
    });
    const global = {
      agentes: parte(30, 2400),
      conversasVinculadas: parte(11, 780),
      semVinculo: { ...parte(1, 20), cobertura: { estado: "sem-vinculo" } },
      total: parte(42, 3200),
    };
    const porFactory = {
      padaria: {
        custo: { nanoUsd: 9_000_000_000, antes: null, semPreco: 0, modelosSemPreco: [] },
        execucoes: { total: 3, antes: null }, tempo: { ms: 46_800_000, antes: null }, trabalho: { ms: 46_800_000 },
        aceite: { aceitas: 0, total: 0, antes: null },
        origens: {
          agentes: parte(13, 900),
          conversasVinculadas: parte(0, null, 0),
          semVinculo: { ...parte(0, null, 0), cobertura: { estado: "zero" } },
          total: parte(13, 900),
        },
      },
      oficina: {
        custo: { nanoUsd: 500_000_000, antes: null, semPreco: 0, modelosSemPreco: [] },
        execucoes: { total: 1, antes: null }, tempo: { ms: 1_800_000, antes: null }, trabalho: { ms: 1_800_000 },
        aceite: { aceitas: 0, total: 0, antes: null },
        origens: {
          agentes: parte(0, null, 0), conversasVinculadas: parte(0, null, 0),
          semVinculo: { ...parte(0, null, 0), cobertura: { estado: "zero" } }, total: parte(0, null, 0),
        },
      },
    };
    return r.fulfill({ json: dashboardFalso(q.get("periodo") ?? "semana", {
      periodo: { chave: "semana", de: "2026-12-18T03:00:00.000Z", ate: "2026-12-25T03:00:00.000Z", rotulo: "18/12/2026 a 24/12/2026" },
      custo: { nanoUsd: 32_000_000_000, antes: null, semPreco: 0, modelosSemPreco: [] },
      tempo: { ms: 151_200_000, antes: null }, trabalho: { ms: 151_200_000 }, origens: global, porFactory,
    }) });
  });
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
      // Global: USD 32; dias 5+7+9+11=32; horas 6+9+12+15=42 (=151.200.000 ms); sem factory excluídos no custo/tarefa: 31,8 ÷ 5 = 6,36.
      await expect(top(page, "equivalente")).toContainText("US$ 32,00");
      await expect(top(page, "tokens")).toContainText("0");
      await expect(top(page, "atividade")).toContainText("42");
      await expect(top(page, "custo-tarefa")).toContainText("US$ 6,36");
      await expect(top(page, "dia-item")).toContainText(["US$ 5,00", "US$ 7,00", "US$ 9,00", "US$ 11,00"]);
      await expect(top(page, "origem-item")).toContainText(["US$ 24,00", "US$ 7,80", "US$ 0,20"]);
    } else {
      // Padaria: dias 4+5=9; horas 5+8=13 (=46.800.000 ms); US$9 ÷ 3 tarefas concluídas com preço = US$3.
      await expect(top(page, "equivalente")).toContainText("US$ 9,00");
      await expect(top(page, "tokens")).toContainText("0");
      await expect(top(page, "atividade")).toContainText("13");
      await expect(top(page, "custo-tarefa")).toContainText("US$ 3,00");
      await expect(top(page, "dia-item")).toContainText(["US$ 4,00", "US$ 5,00"]);
      await expect(top(page, "origem-item")).toContainText(["US$ 9,00", "sem dado", "sem vínculo"]);
    }
    await page.unrouteAll();
  }
});

test("A-1: clicar em Horas troca a série para a soma de atividade do Dashboard", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app);
  await page.getByRole("button", { name: "Horas" }).click();
  await expect(top(page, "dia-item")).toContainText(["6 h", "9 h", "12 h", "15 h"]); // 6+9+12+15=42 h, igual ao Dashboard.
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
