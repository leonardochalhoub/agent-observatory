// F5b finops-sobras: o filtro Projeto agrupa as cópias temporárias sob um só item; os 4 cartões de KPI ficam alinhados.
// Dados fictícios: a resposta do FinOps ganha o projeto "cópia temporária" (o agrupamento em si é testado no servidor).
import { expect, openFinops, test } from "./app";

test("FS-1: o filtro Projeto tem no máximo um item por projeto (cópias temporárias juntas)", async ({ page, start }) => {
  const app = await start();
  let projetos = 0;
  // F5e: os nomes do filtro vêm de `projects` em /api/finops; o servidor junta as cópias temporárias (FP-1, tests/unit/finops-projetos.spec.ts)
  await page.route(/\/api\/finops\?(?!.*more=operacoes)/, async (route) => {
    const body = await (await route.fetch()).json();
    body.projects = [...new Set([...(body.projects ?? []), "cópia temporária"])].sort();
    projetos = body.projects.length;
    await route.fulfill({ json: body });
  });
  await openFinops(page, app);
  const opcoes = page.getByTestId("finops-project").locator("option");
  await expect(opcoes.filter({ hasText: "cópia temporária" })).toHaveCount(1);
  expect(projetos).toBeGreaterThan(1);
  await expect(opcoes).toHaveCount(projetos + 1); // + "Todos"
  expect(await opcoes.allTextContents()).not.toContain("/tmp/cvg-wt-0x");
});

for (const largura of [1440, 390]) {
  test(`FS-2: a ${largura} px os 4 cartões de KPI têm o mesmo espaço entre si e o número na mesma linha de base`, async ({ browser, start }) => {
    const app = await start();
    const context = await browser.newContext({ viewport: { width: largura, height: 900 } });
    const page = await context.newPage();
    await openFinops(page, app);
    const ids = ["kpi-tokens", "kpi-chamadas", "kpi-agentes", "kpi-parede"];
    const m = await page.evaluate((ids) => ids.map((id) => {
      const card = document.querySelector(`[data-testid="${id}"]`)!;
      const c = card.getBoundingClientRect();
      const numero = (card.querySelector(".big") ?? card.querySelector("[data-field='total'] dd, [data-field='calls'] dd, [data-field='agents'] dd"))!.getBoundingClientRect();
      const titulo = card.querySelector('h3')!.getBoundingClientRect();
      return { top: c.top, bottom: c.bottom, altura: c.height, numeroTopo: numero.top - c.top, vaoTitulo: numero.top - titulo.bottom };
    }), ids);
    const folga = (a: number, b: number) => Math.abs(a - b);
    // F6g: a 1440 são cinco colunas e o título longo do 1º cartão pode quebrar em 2 linhas; então o que se alinha é o vão entre o título e o número
    for (const k of m) expect(largura === 1440 ? folga(k.vaoTitulo, m[0]!.vaoTitulo) : folga(k.numeroTopo, m[0]!.numeroTopo), "número na mesma linha dentro do cartão").toBeLessThanOrEqual(1);
    if (largura === 1440) {
      // F6f: cada cartão tem a própria altura (align-items: start); só o topo é o mesmo
      for (const k of m) expect(folga(k.top, m[0]!.top), "mesmo topo").toBeLessThanOrEqual(1);
    } else {
      // coluna única: o vão entre cartões vizinhos é o mesmo (o primeiro não pode ficar com outro respiro)
      const vaos = m.slice(1).map((k, i) => k.top - m[i]!.bottom);
      for (const v of vaos) expect(folga(v, vaos[0]!), "vão entre cartões").toBeLessThanOrEqual(1);
    }
    await context.close();
  });
}
