import { test, expect } from "./app";
import { abreTarefa, abreFolha, arvore, baixa, caminho, dados, espia, ESTADOS, grupo, lePng } from "./imagem";

test("TR-2 PNG de despacho separa janela de 11 s da duração de execução de 230 s", async ({ page, start }, info) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await espia(page);
  await caminho(page);
  await arvore(page, 2, { chefe: ESTADOS[0]! });
  const app = await start();
  const resumo = { tokens: { total: 23 }, nanoUsd: 100, missing: 0, calls: 1, durationMs: 230000, agents: 2 };
  const d1 = grupo(1, app.runId("tree-main"), { tempo: { inicio: "2026-12-26T17:18:47.000Z", fim: "2026-12-26T17:18:58.000Z", decorridoMs: 11000, trabalhoMs: 7000, esperaMs: 4000, pausas: [{ inicio: "2026-12-26T17:18:51.000Z", fim: "2026-12-26T17:18:55.000Z", duracaoMs: 4000, motivo: "pergunta aberta" }], reinicios: ["2026-12-26T17:18:55.000Z", "2026-12-25T23:00:00.000Z"] }, inicio: "2026-12-26T17:18:47.000Z", fim: "2026-12-26T17:18:58.000Z", total: resumo });
  const d2 = grupo(2, app.runId("sup-main"), { inicio: "2026-12-26T17:00:00.000Z", fim: "2026-12-26T17:00:11.000Z", total: { ...resumo, durationMs: 230000 } });
  await abreTarefa(page, app, [d1, d2]);
  const baixar = page.getByTestId("baixar-imagem").first();
  await expect(baixar).toBeVisible();
  const imagem = await baixa(page, baixar);
  const folha = await abreFolha(page, imagem, info);
  const metadados = await dados(folha);
  const texto = metadados.flat().join(" ");
  expect(texto).toContain("Início");
  expect(texto).toContain("Início real");
  expect(texto).toContain("Fim");
  expect(texto).toContain("Decorrido");
  expect(texto).toContain("26/12/2026 14:18:47");
  expect(texto).toContain("Tempo do despacho");
  expect(texto).toContain("11 s");
  expect(texto).toContain("Duração das execuções");
  expect(texto).toContain("3 min 50 s");
  expect(texto).toContain("Trabalho");
  expect(texto).toContain("Espera");
  expect(texto).toContain("Pausas");
  expect(texto).toContain("pergunta aberta");
  expect(texto).toContain("Último reinício");
  const png = lePng(imagem.png);
  const nota = png.campo("exif:UserComment")!;
  expect(nota).toContain("Início real: 26/12/2026 14:18:47");
  expect(nota).toContain("Início real: 26/12/2026 14:18:47");
  expect(nota).toContain("Decorrido: 11 s");
  expect(nota).toContain("Tempo do despacho: 11 s");
  expect(nota).toContain("Duração das execuções: 3 min 50 s");
  expect(nota).toContain("Trabalho:");
  expect(nota).toContain("Espera:");
  expect(nota).toContain("pergunta aberta");
  expect(nota).toContain("Último reinício:");
});

test("TR-5 PNG de grupo exporta valores de trabalho, pausas, espera e reinícios nas notas", async ({ page, start }, info) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await espia(page);
  await caminho(page);
  await arvore(page, 2, { chefe: ESTADOS[0]! });
  const app = await start();
  const resumo = { tokens: { total: 23 }, nanoUsd: 100, missing: 0, calls: 1, durationMs: 230000, agents: 2 };
  const tempo = {
    inicio: "2026-12-26T17:18:47.000Z", fim: "2026-12-26T17:18:58.000Z", decorridoMs: 11000,
    trabalhoMs: 7000, esperaMs: 4000, agenteHorasMs: 18000,
    pausas: [{ inicio: "2026-12-26T17:18:51.000Z", fim: "2026-12-26T17:18:55.000Z", duracaoMs: 4000, motivo: "pergunta aberta" }],
    reinicios: ["2026-12-26T17:18:55.000Z", "2026-12-26T17:18:50.000Z"],
  };
  const d1 = grupo(1, app.runId("tree-main"), { inicio: tempo.inicio, fim: tempo.fim, tempo, total: resumo });
  const d2 = grupo(2, app.runId("sup-main"), { inicio: tempo.inicio, fim: tempo.fim, tempo: { ...tempo, trabalhoMs: 6000, esperaMs: 5000 }, total: { ...resumo, durationMs: 230000 } });
  await abreTarefa(page, app, [d1, d2]);
  const baixar = page.getByTestId("baixar-imagem").first();
  await expect(baixar).toBeVisible();
  const imagem = await baixa(page, baixar);
  const folha = await abreFolha(page, imagem, info);
  const linhas = (await dados(folha)).flat().join(" ");
  for (const valor of ["Início real", "Fim", "Decorrido", "Trabalho", "7 s", "Espera", "4 s", "1 pausa", "pergunta aberta", "26/12/2026 14:18:55", "3 min 50 s"]) {
    await expect(folha.locator("body")).toContainText(valor);
    expect(linhas).toContain(valor);
  }
  const metadados = lePng(imagem.png);
  const nota = metadados.campo("exif:UserComment")!;
  for (const valor of ["Início real:", "Fim:", "Decorrido: 11 s", "Trabalho: 7 s", "Espera: 4 s", "1 pausa", "pergunta aberta", "26/12/2026 14:18:55", "3 min 50 s"]) expect(nota).toContain(valor);
});
