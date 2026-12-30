// F62 agora-sempre-fala: a frase da página sem passo gravado (quem está com a tarefa e desde quando), e o passo gravado que vale primeiro.
// Cena inventada ("Loja Aurora"); o relógio do navegador fica em AGORA e a resposta da API é interceptada.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { AGORA } from "./dashboard-cena";

const MIN = 60_000;
const iso = (min: number) => new Date(Date.parse(AGORA) - min * MIN).toISOString(); // conta: AGORA − min × 60 000 ms
const METRICA = { tokens: { input: 1, output: 1, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 2 }, nanoUsd: null, missing: 0, calls: 0, startedAt: null, endedAt: null, durationMs: null, agents: 0 };
const TITULO = "Loja Aurora: página da tarefa";

/** A resposta da tarefa 257: `quem` sem passo, `agora` com passo, e o estado pedido. */
const corpo = (quem: unknown, agora: unknown = null, estado = "in_progress") => ({
  tarefa: { numero: 257, titulo: TITULO, resumo: null, estado, bot: "bot-aurora", criadaEm: iso(600), atualizadaEm: iso(0), despachos: [], execucoes: [], total: METRICA, revisao: null },
  despachos: [],
  agora,
  quem,
});

/** Abre a página com a resposta dada; o relógio do navegador fica fixo em AGORA. */
async function abrePagina(page: Page, app: { url: (p: string) => string }, quem: unknown, agora: unknown = null, estado = "in_progress") {
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.clock.setFixedTime(new Date(AGORA));
  await page.route("**/api/tarefas/257", (r) => r.fulfill({ json: corpo(quem, agora, estado) }));
  await page.goto(app.url("/tarefas/257"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(TITULO);
}

test.describe("página da tarefa sem passo gravado", () => {
  test("SF-1 (B-1, B-2, B-3, B-4, B-5): cada uma das cinco situações diz quem está com a tarefa e a hora de início, em português", async ({ page, start }) => {
    const app = await start();
    // conta: 65 min → 20:55 UTC = 17:55 SP e "1 h 05 min"; 12 min → 18:48 SP; 30 min → 18:30 SP; 3 min → 18:57 SP; 40 min → 18:20 SP
    const casos: [string, unknown, string][] = [
      ["trabalhando", { situacao: "trabalhando", desde: iso(65), workers: 2 }, "2 WORKERS trabalham desde 17:55, há 1 h 05 min."],
      ["sozinho", { situacao: "sozinho", desde: iso(12), workers: 0 }, "O SUPERVISOR está sozinho com a tarefa desde 18:48, há 12 min."],
      ["github", { situacao: "github", desde: iso(30), workers: 0 }, "Esperando o teste do GitHub desde 18:30, há 30 min."],
      ["entre-etapas", { situacao: "entre-etapas", desde: iso(3), workers: 0 }, "Entre uma etapa e outra desde 18:57, há 3 min."],
      ["ninguem", { situacao: "ninguem", desde: iso(40), workers: 0 }, "Sem ninguém agora desde 18:20, há 40 min."],
    ];
    for (const [nome, quem, esperado] of casos) {
      await abrePagina(page, app, quem);
      await expect(page.getByTestId("agora-frase"), nome).toHaveText(esperado);
    }
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });

  test("SF-2 (B-9, B-10): a frase mais longa (sozinho, 1 h 05 min) cabe em uma linha de 28 px a 1272 × 649, em espanhol e em inglês", async ({ page, start }) => {
    const app = await start();
    await page.setViewportSize({ width: 1272, height: 649 });
    // conta: 65 min → 17:55 SP; "1 h 05 min" é a versão mais larga do tempo
    const quem = { situacao: "sozinho", desde: iso(65), workers: 0 };
    for (const [idioma, lang, esperado] of [
      ["es", "es-ES", "El SUPERVISOR está solo con la tarea desde 17:55, hace 1 h 05 min."],
      ["en", "en-US", "The SUPERVISOR has been alone with the task since 05:55 PM, for 1 h 05 min."],
    ] as const) {
      await page.context().addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
      await abrePagina(page, app, quem);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.getByTestId("agora-frase"), idioma).toHaveText(esperado);
      const frase = (await page.getByTestId("agora-frase").boundingBox())!;
      // conta: 28 px de linha; 1 px de folga para o arredondamento do navegador
      expect(frase.height, `altura da frase em ${idioma}`).toBeLessThanOrEqual(29);
      // conta: 649 px da janela; a página inteira cabe, sem rolagem vertical
      expect(await page.evaluate(() => document.documentElement.scrollHeight), `altura da página em ${idioma}`).toBeLessThanOrEqual(649);
    }
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });

  test("SF-3 (B-7): com passo gravado, o passo vale e a frase sem passo não aparece", async ({ page, start }) => {
    const app = await start();
    const passo = { etapa: "escrevendo", desde: iso(3), worker: "Nina", especialista: "especialista-telas", naFrente: null, folha: "T-20261222-tela-exemplo", titulo: TITULO };
    await abrePagina(page, app, { situacao: "sozinho", desde: iso(12), workers: 0 }, [passo]);
    await expect(page.getByTestId("agora-frase")).toHaveText("A WORKER Nina está escrevendo o código há 3 min.");
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });

  test("SF-4 (B-8): tarefa que não está em andamento não ganha frase, mesmo com `quem` na resposta", async ({ page, start }) => {
    const app = await start();
    await abrePagina(page, app, { situacao: "sozinho", desde: iso(12), workers: 0 }, null, "done");
    await expect(page.getByTestId("agora-frase")).toHaveCount(0);
    await page.unrouteAll({ behavior: "ignoreErrors" });
  });
});
