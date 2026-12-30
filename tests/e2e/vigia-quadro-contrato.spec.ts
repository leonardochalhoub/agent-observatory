import { expect, test } from "./app";
import { AGORA, avisosFalsos, cartao, cena, colunas, dashboardFalso, PERGUNTA, quadroFalso, prontas, RELATO, TITULO_LONGO } from "./dashboard-cena";

const dashboardComAvisoDeCusto = (periodo: string) =>
  dashboardFalso(periodo, {
    custo: { nanoUsd: 5_000_000_000, antes: 0, semPreco: 640, modelosSemPreco: ["modelo-sintetico"] },
    leitura: { em: AGORA, orcaForaDesde: AGORA, arquivosComErro: 2, arquivos: ["sintetico-a", "sintetico-b"] },
  });

// vagas, CPU e RAM inventadas, como a rota manda: sem elas as três viram "não registrado" e a linha do título alarga
const quadroSintetico = (periodo: string) => ({
  ...quadroFalso(periodo, colunas({ concluida: prontas(3) })),
  vagas: { limite: 7, ocupadas: 4, vazias: [] },
  maquina: { cpuPct: 100, ramPct: 99.9, ramTotalGb: 31.3 },
});
const quadroAltoSintetico = (periodo: string) => quadroFalso(periodo, colunas({
  esperando: [cartao(571, `${TITULO_LONGO}. ${TITULO_LONGO}`, "esperando", "Esperando você", 5, {
    esperaVoce: true, motivo: `${PERGUNTA} ${PERGUNTA}`, relato: `${RELATO} ${RELATO}`,
  }), cartao(572, TITULO_LONGO, "esperando", "Esperando", 20, { motivo: RELATO, relato: PERGUNTA })],
  erro: [cartao(573, TITULO_LONGO, "falhou", "Com erro", 2, { motivo: RELATO, relato: PERGUNTA })],
  concluida: prontas(3),
}));

const medidas = (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    const caixa = (seletor: string) => {
      const elemento = document.querySelector(seletor);
      if (!elemento) throw new Error(`seletor existente ausente: ${seletor}`);
      const { x, y, width, height } = elemento.getBoundingClientRect();
      return { x: Math.round(x), y: Math.round(y), width: Math.round(width), height: Math.round(height) };
    };
    return { cabecalho: caixa("header.top"), cabecalhoQuadro: caixa(".quadro-cab"), quadro: caixa('[data-testid="quadro"]') };
  });

test("VQ-1: uma falha transitória de /api/quadro avisa junto ao olho e recupera sozinha sem mover a página", async ({ page, start }) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.clock.setFixedTime(new Date(AGORA));
  await page.addInitScript(() => localStorage.removeItem("obs-avisos-fechados"));
  const app = await start();
  const fluxo = await avisosFalsos(page);
  await cena(page, { dashboard: dashboardComAvisoDeCusto, quadro: quadroSintetico });

  let chamadasQuadro = 0;
  let liberaFalha!: () => void;
  let marcouFalha!: () => void;
  let liberaRecuperacao!: () => void;
  let marcouRecuperacao!: () => void;
  const falhaSegurada = new Promise<void>((resolve) => (liberaFalha = resolve));
  const falhaIniciada = new Promise<void>((resolve) => (marcouFalha = resolve));
  const recuperacaoSegurada = new Promise<void>((resolve) => (liberaRecuperacao = resolve));
  const recuperacaoIniciada = new Promise<void>((resolve) => (marcouRecuperacao = resolve));
  await page.route("**/api/quadro?*", async (route) => {
    chamadasQuadro++;
    if (chamadasQuadro === 2) {
      marcouFalha();
      await falhaSegurada;
      return route.fulfill({ status: 503, json: { error: "falha transitória sintética" } });
    }
    if (chamadasQuadro === 3) {
      marcouRecuperacao();
      await recuperacaoSegurada;
    }
    return route.fulfill({ json: quadroSintetico("dia") });
  });

  await page.goto(app.url("/?periodo=dia"));
  await expect(page.getByTestId("quadro-cartao").filter({ hasText: "Tarefa pronta 1" })).toBeVisible();
  const cabecalhoAvisos = page.getByTestId("aviso-canto");
  await expect(cabecalhoAvisos).toContainText("3 avisos do painel");
  await cabecalhoAvisos.getByRole("button", { name: "Ver detalhes" }).click();
  await expect(page.getByTestId("aviso-canto-lista").getByText(/640 chamadas com custo não calculado/)).toBeVisible();
  await fluxo.pronto();

  const antes = await medidas(page);
  fluxo.manda();
  await falhaIniciada;
  liberaFalha();
  await expect.poll(() => chamadasQuadro, { timeout: 10_000, intervals: [100] }).toBe(3);
  await recuperacaoIniciada;

  const avisoDoQuadro = page.getByTestId("vigia").getByRole("status");
  const quantidadeAvisosDoQuadro = await avisoDoQuadro.count();
  expect.soft(quantidadeAvisosDoQuadro, "a falha deve exibir um status compacto na linha do olho").toBe(1);
  if (quantidadeAvisosDoQuadro === 1)
    expect.soft(await avisoDoQuadro.first().textContent(), "o status deve identificar a leitura do quadro").toMatch(/quadro|atualiza/i);
  if (quantidadeAvisosDoQuadro === 1) {
    await expect(avisoDoQuadro).toBeVisible();
    const geometriaAviso = await page.evaluate(() => {
      const aviso = document.querySelector('[data-testid="vigia"] [role="status"]');
      const olho = document.querySelector('[data-testid="vigia"] .vigia-olho');
      if (!aviso || !olho) throw new Error("status ou olho ausente durante a falha");
      const a = aviso.getBoundingClientRect();
      const o = olho.getBoundingClientRect();
      return {
        sobrepoeVerticalmente: a.top < o.bottom && o.top < a.bottom,
        sobrepoeHorizontalmente: a.left < o.right && o.left < a.right,
      };
    });
    expect.soft(geometriaAviso.sobrepoeVerticalmente, "o status deve ocupar a mesma linha vertical do olho").toBe(true);
    expect.soft(geometriaAviso.sobrepoeHorizontalmente, "o status não deve cobrir horizontalmente o controle do olho").toBe(false);
  }
  expect.soft(await page.locator(".quadro").getByRole("button", { name: "Tentar de novo" }).count(), "o bloco solto e seu botão devem sair").toBe(0);
  expect.soft(await medidas(page), "a falha não deve refluír cabeçalho nem quadro").toEqual(antes);
  await expect(page.getByTestId("quadro-cartao").filter({ hasText: "Tarefa pronta 1" })).toBeVisible();

  liberaRecuperacao();
  await expect(avisoDoQuadro, "a resposta válida deve remover o aviso sem clique").toBeHidden();
  await expect(page.getByTestId("quadro-cartao").filter({ hasText: "Tarefa pronta 1" })).toBeVisible();
  expect.soft(await medidas(page), "a recuperação não deve refluír cabeçalho nem quadro").toEqual(antes);
});

test("VQ-2: Hoje com o aviso de custo aberto mostra o rodapé dentro de 1272 × 649 sem rolagem", async ({ page, start }) => {
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.clock.setFixedTime(new Date(AGORA));
  await page.addInitScript(() => localStorage.removeItem("obs-avisos-fechados"));
  const app = await start();
  await cena(page, { dashboard: dashboardComAvisoDeCusto, quadro: quadroAltoSintetico });
  await page.goto(app.url("/?periodo=dia"));

  const avisos = page.getByTestId("aviso-canto");
  await expect(avisos).toContainText("3 avisos do painel");
  await avisos.getByRole("button", { name: "Ver detalhes" }).click();
  const lista = page.getByTestId("aviso-canto-lista");
  await expect(lista.getByText(/640 chamadas com custo não calculado/)).toBeVisible();
  await expect(page.getByTestId("periodo-dia")).toHaveAttribute("aria-pressed", "true");

  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight), "sem scrollbar vertical").toBe(true);
  const rodape = await page.getByTestId("rodape").boundingBox();
  expect(rodape, "rodapé renderizado").not.toBeNull();
  expect(rodape!.y + rodape!.height, "rodapé totalmente dentro da janela").toBeLessThanOrEqual(649);
});

test("VQ-2: sem medida da máquina a linha do título do quadro segue em 32 px", async ({ page, start }) => {
  const app = await start();
  await page.route("**/api/quadro?*", (route) => route.fulfill({ json: { ...quadroFalso("semana"), vagas: null } }));
  for (const largura of [901, 984, 1100]) {
    await page.setViewportSize({ width: largura, height: 662 });
    await page.goto(app.url("/"));
    await expect(page.getByTestId("quadro")).toHaveAttribute("aria-busy", "false");
    await expect(page.getByTestId("vigia-medidas").locator("dd"), `${largura}: texto`).toHaveText(Array(3).fill("não registrado"));
    expect((await page.locator(".quadro-cab").boundingBox())!.height, `${largura}: linha do título`).toBeLessThanOrEqual(32.5);
  }
});
