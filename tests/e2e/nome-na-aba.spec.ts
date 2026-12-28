// F55: a aba do navegador diz o que a página é ("Factories · Agent Observatory"), no idioma do site. Dados fictícios.
import type { Page } from "@playwright/test";
import { expect as base, test } from "./app";
import { type Idioma } from "./idiomas";

const expect = base.configure({ timeout: 15_000 });
const COOKIE = "obs-idioma-escolhido";
const SITE = "Agent Observatory";
const PAGINAS: Record<string, Record<Idioma, string>> = {
  "/": { pt: "Dashboard", es: "Panel", en: "Dashboard" },
  "/factories": { pt: "Factories", es: "Factories", en: "Factories" },
  "/tarefas": { pt: "Tarefas", es: "Tareas", en: "Tasks" },
  "/execucoes": { pt: "Execuções", es: "Ejecuciones", en: "Runs" },
  "/traces": { pt: "Traces", es: "Traces", en: "Traces" },
  "/finops": { pt: "FinOps", es: "FinOps", en: "FinOps" },
  "/tokenomics": { pt: "Tokenomics", es: "Tokenomics", en: "Tokenomics" },
  "/bots": { pt: "Bots", es: "Bots", en: "Bots" },
  "/ingestao": { pt: "Ingestão", es: "Ingesta", en: "Ingestion" },
};
/** Os títulos da página, sem os dos desenhos (SVG): tem de haver um só. */
const titulos = (html: string) => [...html.replace(/<svg[\s\S]*?<\/svg>/g, "").matchAll(/<title>([^<]*)<\/title>/g)].map((m) => m[1]);

test("NA-1: cada página já sai do servidor com o próprio nome na aba do navegador, nos três idiomas", async ({ start }) => {
  const app = await start();
  const veio: Record<string, string[]> = {}, quer: Record<string, string[]> = {};
  for (const i of ["pt", "es", "en"] as const) for (const [rota, nome] of Object.entries(PAGINAS)) {
    veio[`${i} ${rota}`] = titulos(await (await fetch(app.url(rota), { headers: { cookie: `${COOKIE}=${i}` } })).text());
    quer[`${i} ${rota}`] = [`${nome[i]} · ${SITE}`];
  }
  expect(veio).toEqual(quer);
});

/** Um caminho de mentira: os passos até o alvo, como o servidor manda. */
const PASSOS = [
  { tipo: "factory", nome: "Factory Horta", href: "/factories/horta" },
  { tipo: "tarefa", nome: "Regar as mudas de manhã", href: "/tarefas/10" },
  { tipo: "execucao", nome: "Plano de rega", href: "/?run=5" },
  { tipo: "trace", nome: "jardineiro · c1", href: "/traces/7" },
];
const comPassos = (page: Page, n: number) => page.route("**/api/caminho?*", (r) => r.fulfill({ json: { passos: PASSOS.slice(0, n), abas: null } }));

test("NA-2: a página de uma coisa só diz o nome dela, e a lista recortada diz de quem é o recorte", async ({ page, start }) => {
  const app = await start();
  for (const [rota, n, titulo] of [
    ["/factories/horta", 1, "Factory Horta"],
    ["/tarefas/10", 2, "Tarefa: Regar as mudas de manhã"],
    ["/?run=5", 3, "Execução: Plano de rega"],
    ["/traces/7", 4, "Trace: jardineiro · c1"],
    ["/tarefas?factory=horta", 1, "Tarefas · Factory Horta"],
    ["/execucoes?tarefa=10", 2, "Execuções · Regar as mudas de manhã"],
  ] as const) {
    await page.unrouteAll();
    await comPassos(page, n);
    await page.goto(app.url(rota));
    await expect(page, rota).toHaveTitle(`${titulo} · ${SITE}`);
  }
  // sem resposta do caminho, vale o nome da aba
  await page.unrouteAll();
  await page.route("**/api/caminho?*", (r) => r.fulfill({ status: 404, json: {} }));
  await page.goto(app.url("/tarefas/10"));
  await expect(page).toHaveTitle(`Tarefas · ${SITE}`);
});

test("NA-3: trocar o idioma troca o nome na aba sem recarregar", async ({ page, start }) => {
  const app = await start();
  await page.goto(app.url("/execucoes"));
  await expect(page).toHaveTitle(`Execuções · ${SITE}`);
  await page.locator('#idioma-lista input[value="en"]').click();
  await expect(page).toHaveTitle(`Runs · ${SITE}`);
});
