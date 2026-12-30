// Tarefa 413: o botão "Tempo e custo" na página da tarefa e no Desempenho. Dados inventados (Loja Aurora).
import { join } from "node:path";
import type { Locator, Page } from "@playwright/test";
import type { Composicao, Parte } from "../../src/server/composicao";
import { expect, node, test } from "./app";
import { RESPOSTA } from "./desempenho-tela-cena";
import { abreTarefa, arvore, caminho, ESTADOS, grupo } from "./imagem";

const MIN = 60_000;
const parte = (p: Partial<Parte> = {}): Parte => ({ ms: null, noRelogioMs: null, somaMs: null, sessoes: 0, turnos: null, nanoUsd: null, chamadas: 0, semPreco: 0, motivo: "sem-conversa", ...p });
const DADOS: Composicao = {
  tarefa: 77,
  relogio: { inicio: "2026-12-22T12:00:00Z", fim: "2026-12-22T18:00:00Z", aberta: false, totalMs: 360 * MIN, motivo: null },
  ambiguos: parte({ ms: 12 * MIN, noRelogioMs: 0, turnos: 2, nanoUsd: 300_000_000, chamadas: 2, motivo: null }),
  agentes: parte({ ms: 95 * MIN, noRelogioMs: 95 * MIN, somaMs: 130 * MIN, sessoes: 3, nanoUsd: 4_800_000_000, chamadas: 40, semPreco: 2, motivo: null }),
  comBots: parte({ ms: 20 * MIN, noRelogioMs: 17 * MIN, somaMs: 20 * MIN, sessoes: 1, turnos: 4, nanoUsd: 600_000_000, chamadas: 6, motivo: null }),
  entreBots: parte({ ms: 8 * MIN, noRelogioMs: 8 * MIN, somaMs: 8 * MIN, sessoes: 1, turnos: 2, chamadas: 3, motivo: null }),
  avisos: parte(),
  parado: { ms: 240 * MIN, esperandoVoceMs: 60 * MIN, esperandoOutroMs: 30 * MIN, semRegistroMs: 150 * MIN, motivo: null, motivoEspera: null },
  sobreposicoes: [{ partes: ["agentes", "comBots"], ms: 3 * MIN }],
  turnosAmbiguos: 1,
  depoisDoFimMs: 0,
};
const FOTOS = process.env.OBS413_FOTOS;
const TITULO = "Loja Aurora: carrinho novo";

const rota = async (page: Page, status = 200) => {
  const pedidos: string[] = [];
  await page.route("**/api/tarefas/77/composicao", (r) => {
    pedidos.push(r.request().url());
    return r.fulfill({ status, json: status === 200 ? DADOS : { erro: "falha interna" } });
  });
  return pedidos;
};
/** O defeito que o CSS da tabela do Desempenho causava: rolagem lateral no quadro, cabeçalhos encavalados e célula para fora. */
const semDefeito = async (quadro: Locator) => {
  expect(await quadro.evaluate((e) => e.scrollWidth - e.clientWidth), "sem rolagem para o lado").toBeLessThanOrEqual(0);
  const falhas = await quadro.evaluate((d) => {
    const caixa = (e: Element) => e.getBoundingClientRect();
    const fora = [...d.querySelectorAll("th, td")].filter((c) => caixa(c).right > caixa(d).right + 0.5 || caixa(c).left < caixa(d).left - 0.5).length;
    const cab = [...d.querySelectorAll("thead th")].map(caixa);
    const encavalados = cab.filter((a, i) => cab.slice(i + 1).some((b) => a.left < b.right - 0.5 && b.left < a.right - 0.5)).length;
    const desalinhados = cab.filter((c) => Math.abs(c.top - cab[0]!.top) > 0.5).length;
    return { fora, encavalados, desalinhados };
  });
  expect(falhas).toEqual({ fora: 0, encavalados: 0, desalinhados: 0 });
};
const altura = (page: Page) => page.evaluate(() => [document.documentElement.scrollHeight, Math.round(document.querySelector('[data-testid="tarefa-tempo-grupo"]')!.getBoundingClientRect().height)]);
const tarefa = async (page: Page, start: any) => {
  await arvore(page, 5);
  const app = await start();
  const tempo = { inicio: "2026-12-22T12:00:00Z", fim: "2026-12-22T18:00:00Z", decorridoMs: 360 * MIN, trabalhoMs: 95 * MIN, esperaMs: 0, agenteMs: 130 * MIN, pausas: [], reinicios: [] };
  await abreTarefa(page, app, [grupo(1, app.runId("tree-main"), { titulo: TITULO, estado: "working", estadoAgente: ESTADOS[7], tempo })], {});
  await expect(node(page, "tree-main")).toBeVisible();
  return app;
};

for (const [largura, alto] of [[1272, 649], [390, 844]] as const)
  for (const tema of ["light", "dark"] as const)
    test(`CT-1/2 (${largura} × ${alto}, ${tema}): não muda a altura, só pede ao abrir, teclado e Esc`, async ({ page, start }) => {
      await page.setViewportSize({ width: largura, height: alto });
      await page.emulateMedia({ colorScheme: tema });
      const pedidos = await rota(page);
      await tarefa(page, start);
      const botao = page.getByTestId("composicao-abrir");
      await expect(botao).toBeVisible();
      if (largura === 1272) {
        // com o bloco do tempo a página já rolava antes desta folha: o que se mede é o botão não somar altura
        const com = await altura(page);
        await botao.evaluate((b) => ((b as HTMLElement).style.display = "none"));
        expect(await altura(page), "a altura sem o botão é a mesma").toEqual(com);
        await botao.evaluate((b) => ((b as HTMLElement).style.display = ""));
      }
      expect(pedidos).toHaveLength(0);
      const antes = await altura(page);
      await botao.focus();
      await page.keyboard.press("Enter");
      const quadro = page.getByTestId("composicao");
      await expect(quadro.getByTestId("composicao-relogio")).toContainText("6 h");
      await expect(quadro).toContainText("A tarefa inteira, com todos os grupos.");
      await expect(quadro).toContainText("Conversas que citam várias tarefas (não repartidas)");
      expect(pedidos).toHaveLength(1);
      const c = (await quadro.boundingBox())!;
      expect(c.x >= 0 && c.y >= 0 && c.x + c.width <= largura && c.y + c.height <= alto, "o quadro cabe na janela").toBe(true);
      await semDefeito(quadro);
      expect(await altura(page)).toEqual(antes);
      if (FOTOS) await page.screenshot({ path: join(FOTOS, `tarefa-${largura}-${tema}.png`) });
      await page.keyboard.press("Escape");
      await expect(quadro).toHaveCount(0);
      await expect(botao).toBeFocused();
    });

test("CT-2: a rota com erro mostra o estado dentro do quadro", async ({ page, start }) => {
  await rota(page, 500);
  await tarefa(page, start);
  await page.getByTestId("composicao-abrir").click();
  await expect(page.getByTestId("composicao").getByRole("alert")).toBeVisible();
});

for (const [largura, alto] of [[1272, 649], [390, 844]] as const)
  for (const tema of ["light", "dark"] as const)
    test(`CT-3 (${largura} × ${alto}, ${tema}): no Desempenho, a linha aberta leva ao mesmo quadro, pela mesma rota, sem o CSS da tabela`, async ({ page, start }) => {
      const app = await start();
      await caminho(page);
      const n = 312;
      await page.route("**/api/desempenho?*", (r) => r.fulfill({ json: RESPOSTA }));
      const pedidos: string[] = [];
      await page.route("**/api/tarefas/*/composicao", (r) => {
        pedidos.push(new URL(r.request().url()).pathname);
        return r.fulfill({ json: { ...DADOS, tarefa: n } });
      });
      await page.setViewportSize({ width: largura, height: alto });
      await page.emulateMedia({ colorScheme: tema });
      await page.goto(app.url("/desempenho?visao=tarefas"));
      await page.locator(`tr[data-tarefa="${n}"] .desempenho-abre`).click();
      await page.getByTestId("composicao-abrir").click();
      const quadro = page.getByTestId("composicao");
      await expect(quadro.getByTestId("composicao-relogio")).toBeVisible();
      expect(pedidos).toEqual([`/api/tarefas/${n}/composicao`]);
      if (FOTOS) await page.screenshot({ path: join(FOTOS, `desempenho-${largura}-${tema}.png`) });
      await semDefeito(quadro);
      // um clique dentro do quadro não fecha a linha da tabela por baixo
      await quadro.getByTestId("composicao-relogio").click();
      await expect(quadro).toBeVisible();
    });

for (const [largura, alto] of [[1272, 649], [984, 662]] as const)
  test(`CT-4 (${largura} × ${alto}): tarefa sem despacho tem um botão só na faixa, sem somar rolagem`, async ({ page, start }) => {
    const pedidos = await rota(page);
    await page.setViewportSize({ width: largura, height: alto });
    const app = await start();
    await abreTarefa(page, app, [], {});
    const botao = page.getByTestId("tarefa-faixa").getByTestId("composicao-abrir");
    await expect(botao).toBeVisible();
    await expect(page.getByTestId("composicao-abrir")).toHaveCount(1);
    const rolagem = () => page.evaluate(() => document.documentElement.scrollHeight);
    const com = await rolagem();
    await botao.evaluate((b) => (b.closest("li")!.style.display = "none"));
    expect(com).toBeLessThanOrEqual(await rolagem());
    await botao.evaluate((b) => (b.closest("li")!.style.display = ""));
    expect(pedidos).toHaveLength(0);
    await botao.click();
    await expect(page.getByTestId("composicao").getByTestId("composicao-relogio")).toBeVisible();
  });
