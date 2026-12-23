// F5e finops-sem-lista: abrir o FinOps não pede a lista de execuções; o filtro Projeto sai do /api/finops.
// Mensagem esperada na base: "expected 1 to be 0" (um pedido a /api/runs) e "expected undefined ..." para `projects`.
import { expect, openFinops, test } from "./app";

test("FL-1: a tela FinOps não faz nenhum pedido a /api/runs e o filtro Projeto traz os projetos do /api/finops", async ({ page, start }) => {
  const app = await start();
  const pedidos: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname === "/api/runs") pedidos.push(u.search || "(sem parâmetros)");
  });
  await openFinops(page, app);
  const { projects } = (await app.json("/api/finops?period=mes")) as { projects: string[] };
  expect(Array.isArray(projects), "projects em /api/finops").toBe(true);
  expect(projects.length).toBeGreaterThan(1);
  const opcoes = page.getByTestId("finops-project").locator("option");
  await expect(opcoes).toHaveCount(projects.length + 1); // + "Todos"
  expect((await opcoes.allTextContents()).map((t) => t.trim()).filter((t) => t !== "Todos").sort()).toEqual([...projects].sort());
  expect(pedidos, "pedidos a /api/runs").toEqual([]);
});

test("FL-2: escolher um projeto pede só o /api/finops, nunca /api/runs", async ({ page, start }) => {
  const app = await start();
  const pedidos: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.pathname === "/api/runs") pedidos.push(u.search);
  });
  await openFinops(page, app);
  const { projects } = (await app.json("/api/finops?period=mes")) as { projects: string[] };
  expect(Array.isArray(projects), "projects em /api/finops").toBe(true);
  const pedido = page.waitForRequest((r) => /\/api\/finops\?(?!.*more=operacoes)/.test(r.url()) && r.url().includes("project="));
  await page.getByTestId("finops-project").selectOption(projects[0]!);
  await pedido;
  // o filtro continua mostrando todos os projetos depois de filtrar
  await expect(page.getByTestId("finops-project").locator("option")).toHaveCount(projects.length + 1);
  expect(pedidos).toEqual([]);
});
