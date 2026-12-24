// CI: a página de Ingestão diz quantos comentários das tarefas do Orca já estão no painel e, durante a leitura, até onde ela foi. Números inventados.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { abrirEm, type Idioma } from "./idiomas";

const espere = expect.configure({ timeout: 15_000 });
type Conversas = { tarefas: number; comentarios: number; faltam: number };

/** Troca só a contagem das conversas; o resto da resposta é o do servidor. */
const com = (page: Page, conversas: Conversas) =>
  page.route(/\/api\/ingest/, async (route) => {
    const body = await (await route.fetch()).json();
    await route.fulfill({ json: { ...body, conversas } }).catch(() => {});
  });

test("CI-1: comentários e tarefas lidos, num cartão entre os indicadores e os problemas, a 1248 e a 390, nos dois temas", async ({ browser, start }) => {
  const app = await start();
  for (const colorScheme of ["light", "dark"] as const)
    for (const width of [1248, 390]) {
      const contexto = await browser.newContext({ colorScheme, viewport: { width, height: 790 } });
      const page = await contexto.newPage();
      await com(page, { tarefas: 251, comentarios: 1102, faltam: 0 });
      await page.goto(app.url("/ingestao"));
      const cartao = page.getByTestId("ingest-conversas");
      const onde = `${width} ${colorScheme}`;
      await espere(cartao.getByRole("heading", { name: "Conversas das tarefas" }), onde).toBeVisible();
      await espere(cartao, onde).toContainText("1.102 comentários em 251 tarefas do Orca.");
      await espere(cartao, onde).not.toContainText("Lendo agora");
      const [kpis, meio, problemas] = await Promise.all(["ingest-kpis", "ingest-conversas", "ingest-problemas"].map(async (id) => (await page.getByTestId(id).boundingBox())!));
      expect(meio!.y, onde).toBeGreaterThanOrEqual(kpis!.y + kpis!.height + 8);
      expect(problemas!.y, onde).toBeGreaterThanOrEqual(meio!.y + meio!.height + 8);
      expect(meio!.width, onde).toBeCloseTo(problemas!.width, 0);
      const { violations } = await new AxeBuilder({ page }).include('[data-testid="ingest-conversas"]').withRules(["color-contrast"]).analyze();
      expect(violations.flatMap((v) => v.nodes.map((n) => n.html)), onde).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), onde).toBe(true);
      await contexto.close();
    }
});

test("CI-2: durante a leitura diz até onde ela foi; com um só, fala no singular; sem tarefa do Orca, o cartão não aparece", async ({ page, start }) => {
  const app = await start();
  const cartao = page.getByTestId("ingest-conversas");
  await com(page, { tarefas: 251, comentarios: 1040, faltam: 12 });
  await page.goto(app.url("/ingestao"));
  await espere(cartao).toContainText("1.040 comentários em 251 tarefas do Orca.");
  await espere(cartao).toContainText("Lendo agora: 239 de 251 tarefas.");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await com(page, { tarefas: 1, comentarios: 1, faltam: 0 });
  await page.reload();
  await espere(cartao).toContainText("1 comentário em 1 tarefa do Orca.");
  // as fixtures não têm tarefa nenhuma no Orca: a resposta é a do servidor, sem troca
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.reload();
  await espere(page.getByTestId("ingest-problemas")).toBeVisible();
  await espere(cartao).toHaveCount(0);
  expect((await app.json("/api/ingest")).conversas).toEqual({ tarefas: 0, comentarios: 0, faltam: 0 });
});

test("CI-3: o cartão fala espanhol e inglês, com o número no padrão de cada um", async ({ browser, start }) => {
  const app = await start();
  const frases: Record<Exclude<Idioma, "pt">, RegExp[]> = {
    es: [/^Conversaciones de las tareas/, /1\.?102 comentarios en 251 tareas de Orca\./, /Leyendo ahora: 250 de 251 tareas\./],
    en: [/^Task conversations/, /1,102 comments in 251 tasks from Orca\./, /Reading now: 250 of 251 tasks\./],
  };
  for (const idioma of ["es", "en"] as const) {
    const page = await abrirEm(browser, app.url("/ingestao"), idioma);
    await com(page, { tarefas: 251, comentarios: 1102, faltam: 1 });
    await page.reload();
    for (const frase of frases[idioma]) await espere(page.getByTestId("ingest-conversas")).toHaveText(frase);
    await page.context().close();
  }
});
