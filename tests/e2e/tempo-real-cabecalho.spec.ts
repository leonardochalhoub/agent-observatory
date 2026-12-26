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
        inicio: "2026-12-25T22:00:00.000Z", fim: "2026-12-26T17:30:20.876Z", decorridoMs: 70_220_876,
        trabalhoMs: 600_000, esperaMs: 69_620_876, agenteHorasMs: 87_667_000,
        pausas: [{ inicio: "2026-12-26T10:20:00.000Z", fim: "2026-12-26T10:40:00.000Z", duracaoMs: 1_200_000, motivo: "pergunta aberta do dono" }, { inicio: "2026-12-26T12:00:00.000Z", fim: "2026-12-26T13:15:00.000Z", duracaoMs: 4_500_000, motivo: "sem registro" }],
        reinicios: ["2026-12-26T13:15:00.000Z", "2026-12-26T02:00:00.000Z"],
        comparacao: { casos: 8, mediana: { trabalhoMs: 300_000, esperaMs: 600_000 }, href: "/desempenho?tarefa=359&periodo=6meses" },
      };
    },
  });
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  await expect(page.getByText("Trabalho: 10 min 00 s")).toBeVisible();
  await expect(page.getByText("Espera: 19 h 20 min")).toBeVisible();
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
  await expect(page.getByText("Último reinício: 26/12/2026 10:15:00")).toBeVisible();
  await expect(cartao).toContainText("26/12/2026 10:15:00");
  await expect(cartao).toContainText("25/12/2026 23:00:00");
});

test("TR-4 comparação aplica os cortes 7, 8, 19 e 20 com uma fixture mutável", async ({ page, start }) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await caminho(page);
  let casos = 7;
  await arvore(page, 2, {
    chefe: ESTADOS[0]!,
    muda: (tree) => {
      tree.tempo = {
        inicio: "2026-12-26T03:35:23.428Z", fim: "2026-12-26T17:30:20.876Z", decorridoMs: 50_097_448,
        trabalhoMs: 600_000, esperaMs: 49_497_448, pausas: [], reinicios: [],
        comparacao: { casos, mediana: { trabalhoMs: 300_000, esperaMs: 600_000 }, p90: { trabalhoMs: 420_000, esperaMs: 900_000 }, p99: { trabalhoMs: 570_000, esperaMs: 1_100_000 }, href: "/desempenho?tarefa=359&periodo=6meses" },
      };
    },
  });
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  const painel = page.getByRole("tabpanel");
  await expect(painel.getByText(/casos|mediana|p90|p99/i)).toHaveCount(0);
  for (casos of [8, 19, 20]) {
    await page.reload();
    await page.getByTestId("tab-arquitetura").click();
    await expect(painel.getByText(new RegExp(`${casos} casos`))).toBeVisible();
    await expect(painel.getByText("Mediana trabalho: 5 min 00 s")).toBeVisible();
    if (casos < 20) {
      await expect(painel.getByText(/p90|p99/i)).toHaveCount(0);
    } else {
      await expect(painel.getByText("p90 trabalho: 7 min 00 s")).toBeVisible();
      await expect(painel.getByText("p99 trabalho: 9 min 30 s")).toBeVisible();
    }
  }
  await expect(painel.getByRole("link", { name: /desempenho/i })).toHaveAttribute("href", "/desempenho?tarefa=359&periodo=6meses");
});
