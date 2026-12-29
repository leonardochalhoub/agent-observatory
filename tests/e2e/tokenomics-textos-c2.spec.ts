// F384, folha tokenomics-textos: respostas inventadas das fixtures da aba, sem dados reais.
// A janela exibida em Semana é 21–27/12/2026; DADOS cobre 18–24/12, então o recorte usa 21–24/12.
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { dashboardFalso, quadroFalso } from "./dashboard-cena";
import { DADOS_TRES, fabricasDe } from "./tokenomics-dados";
import { comFabricas, escolheNoTopo } from "./tokenomics-topo";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const DADOS_ESPARSO = {
  ...DADOS_TRES,
  // Em 22/12 a T1 registra zero minuto de relógio e mantém sua estimativa de 12 h;
  // a T9, em 23/12, não tem tempo nem estimativa; a T7, em 21/12, segue sem factory.
  tarefas: DADOS_TRES.tarefas.filter((t) => [1, 7, 9].includes(t.n)).map((t) => t.n === 1 ? { ...t, relogioMin: 0 } : t),
};

const vazia = {
  chamadas: 0, ferramentas: 0, nova: null, gravada: null, relida: null,
  sai: null, raciocinio: null, nanoUsd: null, semPreco: 0,
};

const semOrigem = { ms: 0, horas: 0, custoCentavos: null, semPreco: [], execucoes: 0 };
const dashboardDaJanela = (periodo: string) => dashboardFalso(periodo, {
  custo: { nanoUsd: 0, antes: null, semPreco: 0, modelosSemPreco: [] },
  tempo: { ms: 0, antes: null },
  origens: { agentes: semOrigem, conversasVinculadas: semOrigem, semVinculo: semOrigem, total: semOrigem },
  porFactory: {
    padaria: {
      custo: { nanoUsd: 0, antes: null, semPreco: 0, modelosSemPreco: [] },
      tempo: { ms: 0, antes: null },
      origens: { agentes: semOrigem, conversasVinculadas: semOrigem, semVinculo: semOrigem, total: semOrigem },
    },
  },
});

type Opcoes = { idioma?: "pt" | "es" | "en"; largura?: number; dados?: unknown };

async function abre(page: Page, app: App, o: Opcoes = {}) {
  await page.unrouteAll();
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: o.idioma ?? "pt", url: app.origin }]);
  await page.setViewportSize({ width: o.largura ?? 1272, height: 844 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: o.dados ?? DADOS_TRES }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.route(/\/api\/dashboard(\?.*)?$/, (r) => r.fulfill({ json: dashboardDaJanela(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.route(/\/api\/quadro(\?.*)?$/, (r) => r.fulfill({ json: quadroFalso(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.route(/\/api\/tokenomics\/camadas(\?.*)?$/, (r) => {
    const q = new URL(r.request().url()).searchParams;
    const nivel = q.get("camada") ?? (q.get("factory") ? `f${q.get("factory")}` : "tudo");
    return r.fulfill({ json: {
      nivel, caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }], total: vazia,
      linhas: [], quantas: 0, pagina: null, paginas: null, noTempo: [],
    } });
  });
  await page.goto(app.url("/tokenomics?periodo=semana"));
  await expect(page.locator("#b1 h1")).toBeVisible();
  await expect(page.locator("#b3 h2")).toBeVisible();
}

const feitas = (page: Page) => page.locator('#b3 [data-num="feitas"] b');
const tempo = (page: Page) => page.locator('#b3 [data-num="tempo"] b');
const horas = (page: Page) => page.locator('#b3 [data-num="horas"]');

test("A-1: os textos e as contas das seções seguem o mesmo recorte global e Padaria", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app);

  // Global no recorte da semana: T1–T5 e T9 são 6 tarefas de produto concluídas;
  // cinco estimativas somam 12+24+36+10+20=102 h (faixa 84–120); T6 é manutenção e T7 é sem factory.
  await expect(feitas(page)).toHaveText("6");
  await expect(tempo(page)).toHaveText("4 h"); // mediana de 120, 300, 480, 60 e 240 min = 240 min; T9 não tem tempo.
  await expect(horas(page)).toContainText("cerca de 102 h");
  await expect(horas(page)).toContainText("estimativa");
  await expect(horas(page)).toContainText("84 h a 120 h (parcial: 5 de 6)");
  await expect(page.locator("#b3")).toContainText("sem factory registrada");

  // Com Padaria: só T1,T2,T3,T9; estimativas 12+24+36=72 h, faixa 60–84 h, parcial 3/4.
  // T7 (0,5 h e US$0,20) e as tarefas da Horta/Oficina não podem aparecer como números da Padaria.
  await escolheNoTopo(page, "padaria");
  await expect(feitas(page)).toHaveText("4");
  await expect(tempo(page)).toHaveText("5 h"); // mediana de 120, 300 e 480 min = 300 min; T9 não tem tempo.
  await expect(horas(page)).toContainText("cerca de 72 h");
  await expect(horas(page)).toContainText("estimativa");
  await expect(horas(page)).toContainText("60 h a 84 h (parcial: 3 de 4)");
  await expect(page.locator("#b3")).toContainText("sem factory");
  await expect(page.locator("#b3")).not.toContainText("0,5 h");
  await expect(page.locator("#b3")).not.toContainText("US$ 0,20");
  await expect(page.locator("#b3")).not.toContainText("102 h");
  await expect(page.locator("#b3")).not.toContainText("5 de 6");

  // Linhas de seção continuam no recorte, e a estimativa de equipe sem atribuição por factory explica o limite.
  await expect(page.locator("#b6")).toContainText("Suas mensagens não dizem de qual factory são");
  await expect(page.locator("#b6")).toContainText("Este número só vale para tudo junto.");
  await expect(page.locator("#centavo")).toContainText("sem dado");
});

test("A-2: zero medido, estimativa e ausência têm estados e motivos distintos", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app, { dados: DADOS_ESPARSO });
  await escolheNoTopo(page, "padaria");

  // Padaria na fixture esparsa contém somente T1 e T9: uma estimativa (12 h; faixa 10–14) entre duas tarefas.
  await expect(feitas(page)).toHaveText("2");
  await expect(horas(page)).toContainText("cerca de 12 h");
  await expect(horas(page)).toContainText("estimativa");
  await expect(horas(page)).toContainText("parcial: 1 de 2");

  // T1 tem medição real de 0 min (zero é dado); T9 não tem registro de tempo (ausência, não zero).
  await page.locator("#f-t").fill("Loja Aurora: tela de pedidos · Padaria Aurora #1");
  await page.locator("#f-t").press("Tab");
  await expect(page.locator("#b3")).toContainText("0 min");
  await expect(page.locator("#b3")).toContainText("(medido)");
  await page.locator("#f-t").fill("Loja Aurora: exportação · Padaria Aurora #9");
  await page.locator("#f-t").press("Tab");
  await expect(page.locator("#b3")).toContainText("Não há registro de tempo desta tarefa.");
  await expect(page.locator("#b3")).not.toContainText("0 min");
  await expect(page.locator("#b3")).not.toContainText("12 h");
});

test("A-2b (Bordas tempo, A-1): o motivo de ausência permanece no período alternativo", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app, { dados: DADOS_ESPARSO });
  await page.getByRole("group", { name: "Período" }).getByRole("button", { name: "Mês" }).click();
  await expect(page).toHaveURL(app.url("/tokenomics?periodo=mes"));
  await expect(page.getByTestId("periodo-mes")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#f-t").fill("Loja Aurora: exportação · Padaria Aurora #9");
  await page.locator("#f-t").press("Tab");
  await expect(page.locator("#b3")).toContainText("Não há registro de tempo desta tarefa.");
  await expect(page.locator("#b3")).not.toContainText("0 min");
});

test("A-3: textos sem corte e seções de hoje presentes em 390 e 1272 px nos três idiomas", async ({ page, start }) => {
  const app = await comFabricas(start);
  const secoes = ["#b1", "#b2q", "#b3", "#b4", "#b5", "#b6", "#b7", "#b8", "#centavo"];
  for (const idioma of ["pt", "es", "en"] as const) {
    for (const largura of [390, 1272] as const) {
      await abre(page, app, { idioma, largura });
      const rotulo = `${idioma} ${largura}px`;
      for (const seletor of secoes) {
        await expect(page.locator(seletor), `${rotulo}: seção ${seletor}`).toBeVisible();
        await expect(page.locator(seletor).locator("h1, h2, h3").first(), `${rotulo}: título ${seletor}`).toBeVisible();
      }
      const motivos = page.locator("main .quadro-motivo");
      for (const motivo of await motivos.all()) {
        const texto = (await motivo.textContent())?.trim();
        await expect(motivo, `${rotulo}: motivo acessível por title`).toHaveAttribute("title", texto ?? "");
      }
      const cortes = await page.locator("main *").evaluateAll((els) => els.flatMap((el) => {
        const e = el as HTMLElement;
        if (!e.textContent?.trim() || e.children.length || e.classList.contains("sr-only") || e.classList.contains("quadro-motivo")) return [];
        const s = getComputedStyle(e);
        const resumoOcultoIntencional = e.matches('.quadro-coluna[data-coluna="erro"][data-vazia] .quadro-resumo')
          && matchMedia("(min-width: 901px)").matches
          && s.position === "absolute" && s.width === "1px" && s.height === "1px"
          && s.whiteSpace === "nowrap" && s.clipPath === "inset(50%)";
        if (resumoOcultoIntencional) return [];
        const r = e.getBoundingClientRect();
        const clips = /hidden|clip/.test(`${s.overflow} ${s.overflowX} ${s.overflowY}`);
        return clips && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)
          ? [`${e.tagName}.${e.className}: ${e.textContent.trim().slice(0, 48)}`] : [];
      }));
      expect(cortes, `${rotulo}: texto cortado`).toEqual([]);
      const resumosVisiveis = await page.locator("main .quadro-resumo").evaluateAll((els) => els.filter((el) => {
        const e = el as HTMLElement;
        const s = getComputedStyle(e);
        const ocultoIntencional = e.matches('.quadro-coluna[data-coluna="erro"][data-vazia] .quadro-resumo')
          && matchMedia("(min-width: 901px)").matches
          && s.position === "absolute" && s.width === "1px" && s.height === "1px"
          && s.whiteSpace === "nowrap" && s.clipPath === "inset(50%)";
        return !ocultoIntencional;
      }).map((el) => {
        const e = el as HTMLElement;
        const r = e.getBoundingClientRect();
        return { text: e.textContent?.trim(), width: r.width, height: r.height };
      }));
      for (const resumo of resumosVisiveis) {
        expect(resumo.text, `${rotulo}: resumo visível com texto`).toBeTruthy();
        expect(resumo.width, `${rotulo}: largura do resumo visível`).toBeGreaterThan(1);
        expect(resumo.height, `${rotulo}: altura do resumo visível`).toBeGreaterThan(1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${rotulo}: rolagem lateral`).toBe(true);
    }
  }
});
