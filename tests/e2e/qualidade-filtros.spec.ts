// F6f qualidade-filtros: aviso do cost-state com uma ação só; filtros valem ao mudar (sem Atualizar), com espera curta.
import { expect, int, openFinops, painelPersonalizado, setProject, setRange, test } from "./app";

const FINOPS = /\/api\/finops\?(?!.*more=)/;

const comCostState = (page: import("@playwright/test").Page) =>
  page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
    const body = await (await route.fetch()).json();
    body.quality.costState = {
      over: { runs: 0, usd: 0, tokens: 0 },
      behind: { runs: 0, usd: 0 },
      above: { runs: 1, usd: -20.3282 },
      rows: [{ id: "x", project: "p", models: [], usd: -20.3282, tokens: -5, live: false, costState: "x.jsonl:2", transcript: null }],
      rowsTotal: 1,
    };
    await route.fulfill({ json: body }).catch(() => {});
  });

test("QF-1: não existe botão Atualizar no FinOps", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  await expect(page.getByRole("button", { name: /^Atualizar$/ })).toHaveCount(0);
  await expect(page.getByTestId("finops-refresh")).toHaveCount(0);
});

test("QF-2 (guarda): mudar período, datas e projeto muda os números sem outro clique, e eles batem com a API do mesmo filtro", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  const calls = page.locator('[data-field="calls"] [data-metric]').first();
  const periodo = await app.json("/api/finops?period=semana");
  await page.getByTestId("periodo-semana").click();
  await expect(page.getByTestId("periodo-semana")).toHaveAttribute("aria-pressed", "true");
  await expect(calls).toHaveText(int(periodo.total.calls));
  const intervalo = await app.json("/api/finops?period=intervalo&from=2026-12-12&to=2026-12-12");
  await setRange(page, "2026-12-12", "2026-12-12");
  await expect(calls).toHaveText(int(intervalo.total.calls));
  await page.getByTestId("periodo-mes").click();
  const projeto = await app.json("/api/finops?period=mes&project=f-tree");
  await setProject(page, "f-tree");
  await expect(calls).toHaveText(int(projeto.total.calls));
});

test("QF-3: mudanças rápidas seguidas fazem no máximo 1 busca depois da espera", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  const pedidos: string[] = [];
  page.on("request", (r) => {
    if (FINOPS.test(r.url())) pedidos.push(new URL(r.url()).searchParams.get("period")!);
  });
  // três cliques em sequência rápida (o React refaz a tela entre eles): sem a espera, cada um sairia como um pedido
  await page.evaluate(async () => {
    for (const id of ["periodo-dia", "periodo-semana", "periodo-6meses"]) {
      (document.querySelector(`[data-testid="${id}"]`) as HTMLElement).click();
      await new Promise((r) => setTimeout(r, 0));
    }
  });
  await expect(page.getByTestId("periodo-6meses")).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(1_500);
  expect(pedidos).toEqual(["6meses"]);
  await expect(page.getByTestId("loaded-at")).toBeVisible();
});

test("QF-4: o aviso do cost-state tem exatamente 1 controle (ver a fonte) e o detalhe é o próprio texto", async ({ page, start }) => {
  const app = await start();
  await comCostState(page);
  await openFinops(page, app);
  const aviso = page.getByTestId("finops-avisos").locator("li").filter({ hasText: "cost-state" });
  await expect(aviso).toHaveCount(1);
  await expect(aviso.locator("details, summary")).toHaveCount(0);
  await expect(aviso.locator("button, a[href], input, select, [tabindex]")).toHaveCount(1);
  await expect(aviso.getByRole("button", { name: "ver a fonte" })).toBeVisible();
  await expect(aviso.getByText("acima do cost-state")).toBeVisible();
  await aviso.getByRole("button", { name: "ver a fonte" }).click();
  await expect(page.getByTestId("cost-state-row")).toContainText("sem chamada local");
  await page.unrouteAll();
});

test("QF-5: os rótulos das datas são só De e Até (F7b, sem formato) e os campos são pt-BR", async ({ page, start }) => {
  const app = await start();
  await openFinops(page, app);
  const painel = await painelPersonalizado(page);
  for (const nome of ["De", "Até"]) {
    const campo = painel.getByLabel(nome, { exact: true });
    await expect(campo.locator("xpath=ancestor::label")).toHaveText(new RegExp(`^\\s*${nome}\\s*$`));
    expect(await campo.evaluate((e) => e.closest("[lang]")?.getAttribute("lang"))).toBe("pt-BR");
  }
});
