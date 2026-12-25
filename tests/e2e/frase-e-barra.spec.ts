// Tarefa 298: a frase das execuções que os bots chamaram, em Execuções, e a barra do Desempenho sem rolar de lado.
// Factories e números: só inventados.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "./app";
import { FACTORIES } from "./agile-epicos-cena";

test.use({ viewport: { width: 1440, height: 900 } });

const DECLARADAS = FACTORIES.filter((f) => f.id !== "sem-factory").map((f) => ({ ...f, repo: f.id === "padaria" ? "f-tree" : `repo-${f.id}` }));
function fabricas(): string {
  const arquivo = join(mkdtempSync(join(tmpdir(), "obs-frase-")), "factories.yaml");
  writeFileSync(arquivo, DECLARADAS.map((f) => `- id: ${f.id}\n  nome: ${f.nome}\n  resumo: Inventada.\n  repos: [${f.repo}]\n`).join(""));
  return arquivo;
}
const frase = (page: Page) => page.getByTestId("run-nos-bots");

/** A lista de verdade do servidor de prova, com a soma das factories passando o total em `a_mais`. */
async function comAMais(page: Page, a_mais: number) {
  await page.route(/\/api\/runs\?/, async (rota) => {
    const resposta = await rota.fetch();
    const dado = await resposta.json();
    await rota.fulfill({ json: { ...dado, porFactory: { padaria: dado.count + a_mais } } });
  });
}

for (const [idioma, muitas, uma] of [
  ["pt", "Mais 3 execuções aparecem dentro das conversas com os bots que as chamaram; numa factory elas têm linha própria.", "Mais 1 execução aparece dentro da conversa com o bot que a chamou; numa factory ela tem linha própria."],
  ["es", "3 ejecuciones más aparecen dentro de las conversaciones con los bots que las llamaron; en una factory tienen línea propia.", "1 ejecución más aparece dentro de la conversación con el bot que la llamó; en una factory tiene línea propia."],
  ["en", "3 more runs appear inside the conversations with the bots that called them; in a factory they get their own line.", "1 more run appears inside the conversation with the bot that called it; in a factory it gets its own line."],
] as const) {
  test(`FB-1 (${idioma}): Execuções diz quantas estão dentro das conversas com os bots`, async ({ page, context, start }) => {
    const app = await start({ env: { OBS_FACTORIES: fabricas() } });
    await context.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    await comAMais(page, 3);
    await page.goto(app.url("/execucoes"));
    await expect(frase(page)).toHaveText(muitas);
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await comAMais(page, 1);
    await page.reload();
    await expect(frase(page)).toHaveText(uma);
  });
}

test("FB-2: sem diferença, ou com uma factory escolhida, não há frase", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  await comAMais(page, 0);
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-item").first()).toBeVisible();
  await expect(frase(page)).toHaveCount(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await comAMais(page, 3);
  await page.goto(app.url("/execucoes?factory=padaria"));
  await expect(page.getByTestId("run-item").first()).toBeVisible();
  await expect(frase(page)).toHaveCount(0);
});

test("FB-3: Todas mais o número da frase é a soma das factories do servidor", async ({ page, start }) => {
  const app = await start({ env: { OBS_FACTORIES: fabricas() } });
  const todas = await app.json("/api/runs?limit=500");
  let soma = 0;
  for (const id of Object.keys(todas.porFactory)) soma += (await app.json(`/api/runs?limit=1&factory=${id}`)).count;
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-item").first()).toBeVisible();
  const n = soma - todas.count;
  if (n <= 0) await expect(frase(page)).toHaveCount(0);
  else await expect(frase(page)).toContainText(String(n));
});

// números grandes nas três abas, com o ponto da factory escolhida
const CAMINHO = {
  passos: [{ tipo: "factory", nome: "Factory Padaria", href: "/factories/padaria" }],
  abas: {
    tarefas: { href: "/tarefas?factory=padaria", n: 113, por: "Factory Padaria" },
    execucoes: { href: "/execucoes?factory=padaria", n: 2251, por: "Factory Padaria" },
    traces: { href: "/traces?factory=padaria", n: 11199, por: "Factory Padaria" },
  },
};

for (const idioma of ["pt", "es", "en"]) {
  test(`FB-4 (${idioma}): Desempenho não rola de lado com os contadores das abas`, async ({ page, context, start }) => {
    const app = await start({ env: { OBS_FACTORIES: fabricas() } });
    await context.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
    await page.route("**/api/caminho?*", (r) => r.fulfill({ json: CAMINHO }));
    for (const largura of [1248, 1200, 1280, 1320]) {
      await page.setViewportSize({ width: largura, height: 790 });
      await page.goto(app.url("/desempenho?factory=padaria"));
      await expect(page.locator("header.top .aba-n")).toHaveCount(3);
      const sobra = await page.evaluate(() => {
        const h = document.querySelector("header.top")!;
        return Math.max(document.documentElement.scrollWidth - innerWidth, h.scrollWidth - h.clientWidth, Math.ceil(h.querySelector('[data-testid="tema"]')!.getBoundingClientRect().right) - innerWidth);
      });
      expect(sobra, `${idioma} ${largura}`).toBeLessThanOrEqual(0);
    }
  });
}
