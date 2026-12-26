// Tarefa 327: os nove botões de período, pequenos, na ordem pedida, e o que a escolha pede ao servidor. Dados inventados (cena da Loja Aurora).
import { expect, test } from "./app";
import { cena } from "./dashboard-cena";

const PT = ["24 h", "Hoje", "Ontem", "Semana", "Mês", "6 meses", "12 meses", "Geral", "Personalizado"];
const EN = ["24 h", "Today", "Yesterday", "Week", "Month", "6 months", "12 months", "All time", "Custom"];

test("NB-1 os nove botões na ordem, pequenos, dentro da janela a 1272 e a 984", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.goto(app.url("/"));
  const botoes = page.getByRole("group", { name: "Período", exact: true }).getByRole("button");
  await expect(botoes).toHaveText(PT);
  const caixas = () => botoes.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.left, direita: r.right, h: r.height, fonte: getComputedStyle(e).fontSize }; }));
  for (const c of await caixas()) {
    expect(c.x >= 0 && c.direita <= 1272, "dentro de 1272").toBe(true);
    expect(c.h, "altura da amostra").toBe(28);
    expect(c.fonte).toBe("12px");
  }
  await page.setViewportSize({ width: 984, height: 662 });
  for (const c of await caixas()) {
    expect(c.x >= 0 && c.direita <= 984, "dentro de 984").toBe(true);
    expect(c.h, "toque de 44 px").toBeGreaterThanOrEqual(44);
  }
});

test("NB-2 cada período novo vai ao endereço e ao pedido", async ({ page, start }) => {
  const app = await start();
  const c = await cena(page);
  await page.goto(app.url("/"));
  const grupo = page.getByRole("group", { name: "Período", exact: true });
  for (const [nome, chave] of [["Últimas 24 horas", "24h"], ["Ontem", "ontem"], ["12 meses", "12meses"], ["Geral", "geral"]] as const) {
    await grupo.getByRole("button", { name: nome, exact: true }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get("periodo")).toBe(chave);
    await expect.poll(() => c.pedidos.dashboard.at(-1)).toBe(chave);
  }
});

test("NB-3 em inglês, os mesmos nove", async ({ page, start, context }) => {
  const app = await start();
  await context.addCookies([{ name: "obs-idioma-escolhido", value: "en", url: app.url("/") }]);
  await cena(page);
  await page.goto(app.url("/"));
  await expect(page.getByRole("group", { name: "Period", exact: true }).getByRole("button")).toHaveText(EN);
});

test("NB-4 nas outras telas os nove ficam dentro da janela, sem cobrir a factory", async ({ page, start }) => {
  const app = await start();
  for (const [largura, rota] of [[1272, "/factories"], [1272, "/execucoes"], [984, "/execucoes"], [984, "/traces"]] as const) {
    await page.setViewportSize({ width: largura, height: 662 });
    await page.goto(app.url(rota));
    const botoes = page.getByRole("group", { name: "Período", exact: true }).getByRole("button");
    await expect(botoes).toHaveText(PT);
    const nome = (await page.getByTestId("faixa-nome").boundingBox())!;
    for (const b of await botoes.all()) {
      const c = (await b.boundingBox())!;
      expect(c.x >= 0 && c.x + c.width <= largura, `${rota} ${largura}: dentro da janela`).toBe(true);
      const cobre = c.x < nome.x + nome.width && c.x + c.width > nome.x && c.y < nome.y + nome.height && c.y + c.height > nome.y;
      expect(cobre, `${rota} ${largura}: não cobre a factory`).toBe(false);
    }
  }
});
