// F6d linhas-densas: a Tabela mostra mais linhas por tela: linha ≤ 56 px, nome com 2 linhas no máximo e ≥ 220 px,
// modelo/início/fim/duração em 1 linha, datas "dd/mm hh:mm" com a completa no title, texto de 14 px e respiro de 8 px.
// Dados fictícios: a árvore da fixture com agentes clonados ("porte77" = 12 linhas; "grande" = 60, que passa do limite de 30 à vista).
import { expect, openRun, test } from "./app";
import type { Page } from "@playwright/test";

const NOME_LONGO = "tarefa sintética com um nome muito longo que não cabe em duas linhas de uma coluna de duzentos e vinte pixels de largura";
const COMPLETO = /^\d\d\/\d\d\/\d{4} \d\d:\d\d:\d\d$/;

async function abre(page: Page, app: any, clones: number) {
  const id = app.runId("sup-main");
  await page.route(`**/api/runs/${id}/tree`, async (route) => {
    const body = await (await route.fetch()).json();
    const molde = body.nodes[body.nodes.length - 1];
    const extra = Array.from({ length: clones }, (_, i) => ({ ...molde, id: 90_000 + i, name: i === 0 ? NOME_LONGO : molde.name, model: i === 0 ? "claude-sonnet-5-5-20261201-preview" : molde.model }));
    await route.fulfill({ json: { ...body, nodes: [...body.nodes, ...extra] } });
  });
  await openRun(page, app, "sup-main");
  await page.getByTestId("tab-tabela").click();
  await expect(page.getByTestId("tabela-rolagem")).toBeVisible();
  const mais = page.locator("details summary");
  if (await mais.count()) await mais.click();
  await page.mouse.move(0, 0);
}

for (const [rotulo, clones] of [["porte da 77", 9], ["fixture grande", 57]] as const) {
  test(`LD-1 (${rotulo}): a 1440 toda linha tem no máximo 56 px`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: 1440, height: 900 });
    await abre(page, app, clones);
    const alturas = await page.locator("tbody tr").evaluateAll((trs) => trs.map((t) => Math.round(t.getBoundingClientRect().height)));
    expect(alturas.length).toBeGreaterThanOrEqual(clones);
    expect(Math.max(...alturas), "maior altura de linha").toBeLessThanOrEqual(56);
  });

  test(`LD-2 (${rotulo}): o nome tem ≥ 220 px de largura e no máximo 2 linhas, com o nome inteiro no title`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: 1440, height: 900 });
    await abre(page, app, clones);
    const m = await page.locator('tbody td[data-coluna="nome"]').evaluateAll((tds) => tds.map((td) => {
      const c = getComputedStyle(td);
      const area = td.getBoundingClientRect().height - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom);
      return { w: Math.round(td.getBoundingClientRect().width), linhas: Math.round(area / parseFloat(c.lineHeight)), title: td.getAttribute("title") ?? "" };
    }));
    expect(Math.min(...m.map((x) => x.w)), "menor largura do nome").toBeGreaterThanOrEqual(220);
    expect(Math.max(...m.map((x) => x.linhas)), "mais linhas do nome").toBeLessThanOrEqual(2);
    expect(m.some((x) => x.title.includes("duzentos e vinte pixels")), "title com o nome inteiro").toBe(true);
  });

  test(`LD-3 (${rotulo}): modelo, início, fim e duração ficam numa linha só`, async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: 1440, height: 900 });
    await abre(page, app, clones);
    for (const col of ["modelo", "inicio", "fim", "duracao"]) {
      // o texto da célula (Range) mede o conteúdo, não a célula, que estica até a altura da linha
      const linhas = await page.locator(`tbody td[data-coluna="${col}"]`).evaluateAll((tds) => tds.map((td) => {
        const r = document.createRange();
        r.selectNodeContents(td);
        return new Set([...r.getClientRects()].map((q) => Math.round(q.top / 4))).size;
      }));
      expect(Math.max(...linhas), `${col}: linhas`).toBe(1);
    }
  });
}

test("LD-4: início e fim aparecem como dd/mm hh:mm e o title traz a data e a hora completas", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1440, height: 900 });
  await abre(page, app, 9);
  for (const col of ["inicio", "fim"]) {
    const c = await page.locator(`tbody td[data-coluna="${col}"]`).evaluateAll((tds) => tds.map((td) => ({ texto: (td.textContent ?? "").trim(), title: td.getAttribute("title") ?? "" })));
    const datas = c.filter((x) => x.texto !== "em andamento");
    expect(datas.length, `${col}: há datas`).toBeGreaterThan(0);
    expect(datas.filter((x) => !/^\d\d\/\d\d \d\d:\d\d$/.test(x.texto)).map((x) => x.texto).slice(0, 2), `${col}: formato`).toEqual([]);
    expect(datas.filter((x) => !COMPLETO.test(x.title) || !x.title.startsWith(x.texto.slice(0, 5)) || !x.title.includes(x.texto.slice(6))).map((x) => x.title).slice(0, 2), `${col}: title`).toEqual([]);
  }
});

test("LD-5: células com texto de 14 px e 8 px de respiro vertical", async ({ page, start }) => {
  const app = await start();
  await page.setViewportSize({ width: 1440, height: 900 });
  await abre(page, app, 9);
  const m = await page.locator("tbody td").evaluateAll((tds) => [...new Set(tds.map((td) => { const c = getComputedStyle(td); return `${c.fontSize} ${c.paddingTop} ${c.paddingBottom}`; }))]);
  expect(m, "fonte e respiro das células").toEqual(["14px 8px 8px"]);
});
