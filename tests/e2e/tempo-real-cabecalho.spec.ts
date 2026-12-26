import { test, expect } from "./app";
import { abreExecucao, arvore, caminho, ESTADOS } from "./imagem";

test("TR-1 execução usa primeiro início do grupo e fim coerente", async ({ page, start }) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await caminho(page);
  await arvore(page, 2, {
    chefe: ESTADOS[0]!,
    muda: (tree) => {
      tree.nodes.forEach((n: any) => {
        n.startedAt = "2026-12-26T03:35:23.428Z";
        n.endedAt = "2026-12-26T17:30:20.876Z";
      });
      tree.nodes[1].startedAt = "2026-12-26T17:18:42.604Z";
    },
  });
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  const cabecalho = page.getByTestId("cab-tempo");
  await expect(cabecalho).toContainText("Início real");
  await expect(cabecalho).toContainText("Decorrido");
  const texto = (await cabecalho.innerText()).replace(/\s+/g, " ");
  expect(texto).toContain("Início real: 26/12/2026 00:35:23");
  expect(texto).toContain("Decorrido: 13 h 54 min");
});

test("TR-3 resumo detalha pausas, motivo, reinícios e comparação via teclado e ponteiro", async ({ page, start }) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await caminho(page);
  await arvore(page, 2, {
    chefe: ESTADOS[0]!,
    muda: (tree) => {
      tree.tempo = {
        inicio: "2026-12-26T03:35:23.428Z", fim: "2026-12-26T17:30:20.876Z", decorridoMs: 50_097_448,
        trabalhoMs: 600_000, esperaMs: 49_497_448, agenteHorasMs: 57_667_000,
        pausas: [{ inicio: "2026-12-26T18:20:00.000Z", fim: "2026-12-26T18:40:00.000Z", duracaoMs: 1_200_000, motivo: "pergunta aberta do dono" }, { inicio: "2026-12-26T18:45:00.000Z", fim: "2026-12-26T20:00:00.000Z", duracaoMs: 4_500_000, motivo: "sem registro" }],
        reinicios: ["2026-12-26T18:40:00.000Z", "2026-12-25T23:00:00.000Z"],
        comparacao: { casos: 8, mediana: { trabalhoMs: 300_000, esperaMs: 600_000 }, href: "/desempenho?tarefa=359&periodo=6meses" },
      };
    },
  });
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  await expect(page.getByText("Trabalho: 10 min 00 s")).toBeVisible();
  await expect(page.getByText("Espera: 13 h 44 min")).toBeVisible();
  await expect(page.getByText("2 pausas")).toBeVisible();
  const info = page.getByRole("button", { name: /detalhes das pausas/i });
  await info.hover();
  const cartao = page.getByRole("tooltip");
  await expect(cartao).toContainText("pergunta aberta do dono");
  await expect(cartao).toContainText("sem registro");
  await info.focus();
  await expect(cartao).toBeVisible();
  await info.click();
  await page.keyboard.press("Escape");
  await expect(cartao).toBeHidden();
  await expect(page.getByRole("link", { name: /desempenho/i })).toHaveAttribute("href", /desempenho\?/);
  await expect(page.getByText("8 casos")).toBeVisible();
  await expect(page.getByText("Último reinício: 26/12/2026 15:40:00")).toBeVisible();
});

test("TR-4 comparação muda a apresentação nos limites 7, 8, 19 e 20", async ({ page, start }) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await caminho(page);
  await arvore(page, 2, {
    chefe: ESTADOS[0]!,
    muda: (tree) => { tree.tempo = { inicio: "2026-12-26T03:35:23.428Z", fim: "2026-12-26T17:30:20.876Z", decorridoMs: 50_097_448, trabalhoMs: 600_000, esperaMs: 49_497_448, pausas: [], reinicios: [], comparacao: { casos: 7, mediana: { trabalhoMs: 300_000, esperaMs: 600_000 }, href: "/desempenho?tarefa=359&periodo=6meses" } }; },
  });
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  await expect(page.getByText(/comparação indisponível/i)).toHaveCount(0);
  const link = page.getByRole("link", { name: /desempenho/i });
  await expect(link).toHaveAttribute("href", /desempenho\?/);
  for (const casos of [8, 19]) {
    await page.route("**/api/runs/*/tree", async (route) => {
      const response = await route.fetch(); const tree = await response.json();
      tree.tempo.comparacao.casos = casos;
      await route.fulfill({ json: tree });
    });
    await page.reload();
    await page.getByTestId("tab-arquitetura").click();
    await expect(page.getByText(new RegExp(`${casos} casos`))).toBeVisible();
    await expect(page.getByText(/p90|p99/i)).toHaveCount(0);
  }
  await page.route("**/api/runs/*/tree", async (route) => {
    const response = await route.fetch(); const tree = await response.json();
    tree.tempo.comparacao.casos = 20;
    await route.fulfill({ json: tree });
  });
  await page.reload();
  await page.getByTestId("tab-arquitetura").click();
  await expect(page.getByText(/20 casos/)).toBeVisible();
  await expect(page.getByText(/p90/)).toBeVisible();
  await expect(page.getByText(/p99/)).toBeVisible();
});
