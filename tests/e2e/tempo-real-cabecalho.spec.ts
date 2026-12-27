import { test, expect } from "./app";
import { abreExecucao, abreFolha, arvore, baixa, caminho, dados, espia, ESTADOS, lePng } from "./imagem";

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
      tree.tempo = {
        inicio: "2026-12-26T03:35:23.428Z",
        fim: "2026-12-26T17:30:20.876Z",
        decorridoMs: 50_097_448,
        trabalhoMs: 600_000,
        esperaMs: 49_497_448,
        pausas: [],
        reinicios: [],
        comparacao: { casos: 8, mediana: { trabalhoMs: 300_000, esperaMs: 600_000 }, href: "/desempenho?tarefa=359&periodo=6meses" },
      };
    },
  });
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  const cabecalho = page.getByTestId("cab-tempo");
  await expect(cabecalho).toContainText("Início real");
  await expect(cabecalho).toContainText("Decorrido");
  const texto = (await cabecalho.innerText()).replace(/\s+/g, " ");
  expect(texto).toContain("Início real: 26/12/2026 00:35:23");
  expect(texto).toContain("Fim: 26/12/2026 14:30:20");
  expect(texto).toContain("Decorrido: 13 h 54 min");
});

test("TR-3 resumo detalha pausas, motivo, reinícios e comparação via teclado e ponteiro", async ({ page, start }, info) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await espia(page);
  await caminho(page);
  await arvore(page, 2, {
    chefe: ESTADOS[0]!,
    muda: (tree) => {
      tree.nodes.forEach((n: any, i: number) => {
        n.startedAt = i === 0 ? "2026-12-26T12:00:00.000Z" : "2026-12-26T12:10:00.000Z";
        n.endedAt = i === 0 ? "2026-12-26T12:30:00.000Z" : "2026-12-26T12:20:00.000Z";
      });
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
  const ajuda = page.getByRole("button", { name: /detalhes das pausas/i });
  await ajuda.hover();
  const cartao = page.getByRole("tooltip");
  await expect(cartao).toContainText("pergunta aberta do dono");
  await expect(cartao).toContainText("sem registro");
  await ajuda.focus();
  await expect(cartao).toBeVisible();
  await ajuda.click();
  await page.keyboard.press("Escape");
  await expect(cartao).toBeHidden();
  await expect(page.getByRole("link", { name: /desempenho/i })).toHaveAttribute("href", /desempenho\?/);
  await expect(page.getByText("8 casos")).toBeVisible();
  await expect(page.getByText("Último reinício: 26/12/2026 10:15:00")).toBeVisible();
  await expect(cartao).toContainText("26/12/2026 10:15:00");
  await expect(cartao).toContainText("25/12/2026 23:00:00");
  const cab = page.getByTestId("cab-tempo");
  await expect.soft(cab).toContainText("Início real: 25/12/2026 19:00:00");
  await expect.soft(cab).toContainText("Fim: 26/12/2026 14:30:20");
  await expect.soft(cab).toContainText("Decorrido: 19 h 30 min");
  const arquivo = await baixa(page, page.getByTestId("baixar-imagem"));
  const folha = await abreFolha(page, arquivo, info);
  const linhas = await dados(folha);
  expect.soft(linhas).toContainEqual(["Início", "25/12/2026 19:00:00"]);
  expect.soft(linhas).toContainEqual(["Fim", "26/12/2026 14:30:20"]);
  expect.soft(linhas).toContainEqual(["Decorrido", "19 h 30 min"]);
  const nota = lePng(arquivo.png).campo("exif:UserComment")!;
  expect.soft(nota).toContain("Início: 25/12/2026 19:00:00");
  expect.soft(nota).toContain("Fim: 26/12/2026 14:30:20");
  expect.soft(nota).toContain("Decorrido: 19 h 30 min");
});

test("TR-4 comparação mostra maior em 8 e 9 e percentis a partir de 10", async ({ page, start }) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await caminho(page);
  let casos = 7;
  await arvore(page, 2, {
    chefe: ESTADOS[0]!,
    muda: (tree) => {
      tree.tempo = {
        inicio: "2026-12-26T03:35:23.428Z", fim: "2026-12-26T17:30:20.876Z", decorridoMs: 50_097_448,
        trabalhoMs: 600_000, esperaMs: 49_497_448, pausas: [], reinicios: [],
        comparacao: {
          casos,
          mediana: { trabalhoMs: 300_000, esperaMs: 600_000 },
          maior: { trabalhoMs: 600_000, esperaMs: 1_200_000 },
          p90: casos >= 10 ? { trabalhoMs: 420_000, esperaMs: 900_000 } : null,
          p99: casos >= 10 ? { trabalhoMs: 570_000, esperaMs: 1_100_000 } : null,
          href: "/desempenho?tarefa=359&periodo=6meses",
        },
      };
    },
  });
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  const painel = page.getByRole("tabpanel");
  await expect(painel.getByText(/casos|mediana|p90|p99/i)).toHaveCount(0);
  for (casos of [8, 9, 10, 19, 20]) {
    await page.reload();
    await page.getByTestId("tab-arquitetura").click();
    await expect(painel.getByText(new RegExp(`${casos} casos`))).toBeVisible();
    await expect(painel.getByText("Mediana trabalho: 5 min 00 s")).toBeVisible();
    if (casos < 10) {
      await expect(painel.getByText(/p90|p99/i)).toHaveCount(0);
      await expect(painel.getByText("Maior trabalho: 10 min 00 s")).toBeVisible();
      await expect(painel.getByText("Maior espera: 20 min 00 s")).toBeVisible();
    } else {
      await expect(painel.getByText("p90 trabalho: 7 min 00 s")).toBeVisible();
      await expect(painel.getByText("p99 trabalho: 9 min 30 s")).toBeVisible();
    }
  }
  await expect(painel.getByRole("link", { name: /desempenho/i })).toHaveAttribute("href", "/desempenho?tarefa=359&periodo=6meses");
});

test("TR-4 usa extremos dos nós somente como fallback sem resumo temporal", async ({ page, start }, info) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await espia(page);
  await caminho(page);
  await arvore(page, 1, {
    chefe: ESTADOS[0]!,
    muda: (tree) => {
      delete tree.tempo;
      tree.nodes.forEach((n: any, i: number) => {
        n.startedAt = i === 0 ? "2026-12-26T15:00:00.000Z" : "2026-12-26T15:05:00.000Z";
        n.endedAt = i === 0 ? "2026-12-26T15:20:00.000Z" : "2026-12-26T15:10:00.000Z";
      });
    },
  });
  const app = await start();
  await abreExecucao(page, app, "tree-main");
  await expect(page.getByTestId("cab-tempo")).toContainText("Início real: 26/12/2026 12:00:00");
  await expect(page.getByTestId("cab-tempo")).toContainText("Decorrido: 20 min 00 s");
  const imagem = await baixa(page, page.getByTestId("baixar-imagem"));
  const folha = await abreFolha(page, imagem, info);
  const linhas = await dados(folha);
  expect(linhas).toContainEqual(["Início", "26/12/2026 12:00:00"]);
  expect(linhas).toContainEqual(["Duração", "20 min 00 s"]);
});
