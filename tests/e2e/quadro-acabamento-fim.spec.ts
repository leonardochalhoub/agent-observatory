// Tarefa 339, última etapa (só CSS): acabamento do quadro a 390 px. Contrato: cvg/tasks/T-20261222-quadro-acabamento-fim.md.
// AQ-1: as cinco abas em duas linhas de largura toda. AQ-2: o olho com 44 × 44 e nome. AQ-3: o botão de mover sem contorno e com nome.
// AQ-4: respiro entre o Vigia e as abas. AQ-5: cartão sem descrição sem linha vazia (pendente de decisão, fixme).
// Só mede estes itens. Dados: a cena inventada de dashboard-cena.ts.
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { cena } from "./dashboard-cena";

async function abre(page: Page, app: App) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.url("/") }]);
  await cena(page);
  await page.goto(app.url("/"));
  await expect(page.locator('[data-testid="quadro-cartao"]:visible').first()).toBeVisible();
}

test("AQ-1 (item 1): a 390 px, as cinco abas formam duas linhas (3 e 2), cada uma da borda à borda da barra, e nenhum rótulo corta", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const barra = (await page.locator('[data-testid="quadro"] .quadro-abas').boundingBox())!;
  const botoes = await page.locator('[data-testid="quadro"] .quadro-abas button').evaluateAll((es) =>
    es.map((e) => {
      const r = e.getBoundingClientRect();
      return { linha: Math.round(r.top), esquerda: r.left, direita: r.right, cabe: e.scrollWidth <= e.clientWidth + 1 };
    }),
  );
  expect(botoes, "cinco abas").toHaveLength(5);
  const linhas = [...new Set(botoes.map((b) => b.linha))];
  expect(linhas, "duas linhas").toHaveLength(2);
  for (const linha of linhas) {
    const da = botoes.filter((b) => b.linha === linha);
    expect(Math.abs(Math.min(...da.map((b) => b.esquerda)) - barra.x), `linha ${linha}: começa na borda`).toBeLessThanOrEqual(1);
    expect(Math.abs(Math.max(...da.map((b) => b.direita)) - (barra.x + barra.width)), `linha ${linha}: termina na borda`).toBeLessThanOrEqual(1);
  }
  expect(botoes.every((b) => b.cabe), "nenhum rótulo corta").toBe(true);
});

test("AQ-2 (item 2): a 390 px, o olho do Vigia tem alvo de 44 × 44 px e nome acessível que começa por Vigia", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const olho = page.locator('[data-testid="quadro"] .vigia').getByRole("switch");
  await expect(olho).toHaveAccessibleName(/^Vigia/);
  const caixa = (await olho.boundingBox())!;
  expect(caixa.width, "largura do alvo").toBeCloseTo(44, 0);
  expect(caixa.height, "altura do alvo").toBeCloseTo(44, 0);
});

test("AQ-3 (item 2): a 390 px, o botão de mover o cartão não tem contorno, tem 44 × 44 px e nome acessível", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const mover = page.locator('[data-testid="quadro"] [data-testid="cartao-posicao"]:visible').first();
  await expect(mover).toHaveAccessibleName(/^Mudar a posição de/);
  const estilo = await mover.evaluate((e) => {
    const s = getComputedStyle(e);
    return { borda: s.borderTopWidth, fundo: s.backgroundColor };
  });
  expect(estilo.borda, "sem contorno").toBe("0px");
  expect(estilo.fundo, "sem fundo em repouso").toBe("rgba(0, 0, 0, 0)");
  const caixa = (await mover.boundingBox())!;
  expect(caixa.width, "largura do alvo").toBeGreaterThanOrEqual(44);
  expect(caixa.height, "altura do alvo").toBeGreaterThanOrEqual(44);
});

test("AQ-4 (item 3a): a 390 px, há pelo menos 4 px entre a linha do Vigia e a barra das abas", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const vigia = (await page.locator('[data-testid="quadro"] .vigia').boundingBox())!;
  const barra = (await page.locator('[data-testid="quadro"] .quadro-abas').boundingBox())!;
  expect(barra.y - (vigia.y + vigia.height), "respiro entre o Vigia e as abas").toBeGreaterThanOrEqual(3.5);
});

// Pendente de decisão (item 3b): remover a linha vazia exige mudar a reserva de 42 px do pé, que QC-11 ("o botão cabe na altura do pé") também confere.
test.fixme("AQ-5 (item 3b): a 390 px, cartão sem descrição não tem linha vazia entre o título e o texto do pé", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await page.getByTestId("aba-andamento").click();
  const folgas = await page.locator('section[data-testid="coluna-andamento"] [data-testid="quadro-cartao"]:not(:has(.quadro-motivo))').evaluateAll((cs) =>
    cs.map((c) => {
      const titulo = c.querySelector(".quadro-titulo")!.getBoundingClientRect();
      const primeiro = c.querySelector(".quadro-meta > span")!.getBoundingClientRect();
      return primeiro.top - titulo.bottom;
    }),
  );
  expect(folgas.length, "há cartões sem descrição na coluna").toBeGreaterThan(0);
  for (const folga of folgas) expect(folga, "folga entre o título e o pé").toBeLessThanOrEqual(8);
});
