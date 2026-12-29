// F384: contas inventadas de tokenomics-dados e dashboard-cena; cada total fecha por dia e origem.
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS_TRES, fabricasDe } from "./tokenomics-dados";
import { dashboardFalso } from "./dashboard-cena";
import { comFabricas, escolheNoTopo } from "./tokenomics-topo";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const top = (page: Page, id: string) => page.getByTestId(`tokenomics-topo-${id}`);
const valor = (page: Page, id: string) => top(page, id).locator("dd").first();
const somaVazia = { chamadas: 0, ferramentas: 0, nova: null, gravada: null, relida: null, sai: null, raciocinio: null, nanoUsd: null, semPreco: 0 };
const amanha = (dia: string) => {
  const [ano, mes, numero] = dia.split("-").map(Number);
  return new Date(Date.UTC(ano!, mes! - 1, numero! + 1)).toISOString().slice(0, 10);
};

// Cópia local coerente com a semana do Dashboard (21–27/12): 20→21, 21→22, 22→23 e 23→24.
// Global: 5+7+9+11=32 USD e 6+9+12+15=42 h continuam fechando dentro do período.
/** Os minutos de cada hora de um dia com `h` horas de agente, para a soma do mapa fechar com as horas do resumo. */
const minutos = (h: number) => Array.from({ length: 24 }, (_, i) => Math.max(0, Math.min(1, h - i)) * 60);
// Global 42 h: Padaria 5+8=13, Horta 6+9+7,5+6=28,5 e Oficina 0,5.
const DADOS_TOPO = {
  ...DADOS_TRES,
  horasDoDia: {
    padaria: { "2026-12-23": minutos(5), "2026-12-24": minutos(8) },
    horta: { "2026-12-21": minutos(6), "2026-12-22": minutos(9), "2026-12-23": minutos(7.5), "2026-12-24": minutos(6) },
    oficina: { "2026-12-21": minutos(0.5) },
  },
  dias: DADOS_TRES.dias.map((d) => ({ ...d, dia: amanha(d.dia) })),
};

async function abre(page: Page, app: App, caminho = "/tokenomics?periodo=semana") {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.setViewportSize({ width: 1272, height: 649 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS_TOPO }));
  await page.route(/\/api\/tokenomics\/camadas(\?.*)?$/, (r) => r.fulfill({ json: {
    nivel: "tudo", caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }], total: somaVazia,
    linhas: [], quantas: 0, pagina: null, paginas: null, noTempo: [],
  } }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  // A API dashboard é consultada com o mesmo período e factory. Mantém-se o envelope real da fixture vizinha.
  await page.route(/\/api\/dashboard(\?.*)?$/, (r) => {
    const q = new URL(r.request().url()).searchParams;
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
    for (const [id, label] of [["equivalente", "Equivalente em API"], ["tokens", "Tokens processados"], ["horas", "Horas de execução"], ["custo-tarefa", "Custo por tarefa"]]) {
      await expect(top(page, id)).toContainText(label);
    }
    if (!factory) {
      // Global: USD 32; dias 5+7+9+11=32; horas 6+9+12+15=42 (=151.200.000 ms); sem factory excluídos no custo/tarefa: 31,8 ÷ 5 = 6,36.
      await expect(valor(page, "equivalente")).toHaveText("US$ 32,00");
      await expect(valor(page, "tokens")).toHaveText("0");
      await expect(top(page, "horas").locator("li b").first()).toHaveText("42,0 h");
      await expect(valor(page, "custo-tarefa")).toHaveText("US$ 6,36");
      await expect(top(page, "dia-item").locator(".topo-dia-valor")).toHaveText(["US$ 5,00", "US$ 7,00", "US$ 9,00", "US$ 11,00"]);
      await expect(top(page, "origem-item").locator(".topo-origem-valor")).toHaveText(["30 h · US$ 24,00", "11 h · US$ 7,80", "1 h · US$ 0,20"]);
    } else {
      // Padaria: dias 4+5=9; horas 5+8=13 (=46.800.000 ms); US$9 ÷ 3 tarefas concluídas com preço = US$3.
      await expect(valor(page, "equivalente")).toHaveText("US$ 9,00");
      await expect(valor(page, "tokens")).toHaveText("0");
      await expect(top(page, "horas").locator("li b").first()).toHaveText("13,0 h");
      await expect(valor(page, "custo-tarefa")).toHaveText("US$ 3,00");
      await expect(top(page, "dia-item").locator(".topo-dia-valor")).toHaveText(["US$ 4,00", "US$ 5,00"]);
      await expect(top(page, "origem-item").locator(".topo-origem-valor")).toHaveText(["13 h · US$ 9,00", "0 h · sem dado", "0 h · sem dado"]);
    }
    await page.unrouteAll();
  }
});

test("A-1: clicar em Horas troca a série para a soma de atividade do Dashboard", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app);
  await page.getByRole("button", { name: "Horas de execução" }).click();
  await expect(top(page, "dia-item").locator(".topo-dia-valor")).toHaveText(["6 h", "9 h", "12 h", "15 h"]); // 6+9+12+15=42 h, igual ao Dashboard.
});

test("A-2: a Oficina explica os dados ausentes e não repete o total geral", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app);
  await escolheNoTopo(page, "oficina");
  await expect(top(page, "sem-factory")).toContainText("fora desta factory");
  await expect(top(page, "sem-factory")).toContainText("US$ 0,20");
  await expect(valor(page, "equivalente")).toHaveText("US$ 0,50");
  await expect(valor(page, "tokens")).toHaveText("0");
  await expect(top(page, "horas").locator("li b").first()).toHaveText("0,5 h");
  await expect(top(page, "equivalente")).not.toContainText("US$ 32,00");
  await expect(top(page, "custo-tarefa")).toContainText(/sem dado|sem tarefa|ausente/i);
});
