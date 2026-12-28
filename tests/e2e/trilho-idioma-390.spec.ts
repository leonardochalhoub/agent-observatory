// retoque da folha 6 (SPEC_F79 parte 6): no celular, o trilho da página da tarefa não parte palavra e cada aba tem uma linha só.
// Três abas (Arquitetura, Spec, Conversa) × 3 idiomas × 390 e 360 px. Dados da prévia: tarefa 77 (inventada).
import { expect, test, type App } from "./app";
import { abreTelaEm } from "./idioma-tela";
import { abreTarefa, grupo } from "./imagem";
import type { Idioma } from "./idiomas";

const TAREFA = "/tarefas/77";
const LARGURAS = [390, 360] as const;

/** A tarefa inventada, com SUPERVISOR e 12 comentários, para a aba Conversa ter número. */
const cena = (app: App) => async (page: import("@playwright/test").Page) => {
  // formato de src/server/agile/conversas.ts; só o número da aba interessa aqui
  await page.route("**/api/agile/historias/77", (r) =>
    r.fulfill({ json: { numero: 77, titulo: "Canteiro novo", descricao: null, prontoQuando: null, estado: "in_progress", bot: "bot-a", criadaEm: null, comecouEm: null, atualizadaEm: null, terminadaEm: null, notaFinal: null, pergunta: null, espera: null, prs: [], conversa: { completa: true, comentarios: 12, doDono: 0, acontecimentos: [] } } }));
  await abreTarefa(page, app, [grupo(1, app.runId("tree-main"), { estado: "working" })]);
};

/** Por aba do trilho: quantas linhas o texto ocupa, e se cabe na aba sem cortar. */
const abas = (page: import("@playwright/test").Page) =>
  page.getByTestId("tarefa-trilho").locator('[role="tab"]').evaluateAll((es) =>
    es.map((e) => {
      const r = document.createRange();
      r.selectNodeContents(e);
      return {
        texto: (e.textContent ?? "").trim(),
        linhas: new Set([...r.getClientRects()].map((c) => Math.round(c.bottom))).size,
        cabe: e.scrollWidth <= e.clientWidth + 1,
      };
    }),
  );

test("TR-1: as três abas do trilho têm uma linha só, sem cortar, em espanhol e inglês, a 390 e a 360 px", async ({ browser, start }) => {
  const app = await start();
  const idiomas: Idioma[] = ["pt", "es", "en"];
  for (const i of idiomas) {
    for (const largura of LARGURAS) {
      const page = await abreTelaEm(browser, app.url(TAREFA), i, {
        prepara: cena(app),
        pronta: (p) => expect(p.locator("#aba-conversa .aba-numero")).toHaveCount(1),
      }, [largura, 780] as const);
      const medidas = await abas(page);
      expect(medidas, `${i} ${largura}: abas`).toHaveLength(3);
      for (const a of medidas) {
        expect(a.linhas, `${i} ${largura}: "${a.texto}" em uma linha`).toBe(1);
        expect(a.cabe, `${i} ${largura}: "${a.texto}" sem cortar`).toBe(true);
      }
      await page.context().close();
    }
  }
});

test("TR-2: abaixo de 420 px, o número da aba Conversa sai do rótulo à vista e fica no nome", async ({ browser, start }) => {
  const app = await start();
  const page = await abreTelaEm(browser, app.url(TAREFA), "en", {
    prepara: cena(app),
    pronta: (p) => expect(p.locator("#aba-conversa .aba-numero")).toHaveCount(1),
  }, [360, 780]);
  const conversa = page.locator("#aba-conversa");
  await expect(conversa.locator(".aba-numero")).toBeHidden();
  await expect(conversa).toHaveAccessibleName(/\d/);
  await page.context().close();
});

test("TR-3: a partir de 420 px, o número da aba Conversa fica à vista", async ({ browser, start }) => {
  const app = await start();
  const page = await abreTelaEm(browser, app.url(TAREFA), "en", {
    prepara: cena(app),
    pronta: (p) => expect(p.locator("#aba-conversa .aba-numero")).toHaveCount(1),
  }, [420, 780]);
  await expect(page.locator("#aba-conversa .aba-numero")).toBeVisible();
  await page.context().close();
});
