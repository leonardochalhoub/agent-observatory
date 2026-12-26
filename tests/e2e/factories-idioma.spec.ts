// F28 factories-idioma: com o inglês escolhido, a aba Factories e a página de uma factory não mostram texto em português.
// A resposta de /api/factories é sintética, com a forma do contrato; nomes e resumos vêm do arquivo da factory, então não se traduzem.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const antes = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const MARCOS = { pedida: null, comecou: null, concluida: null };
const factory = (id: string, nome: string, over: Record<string, unknown> = {}) => ({
  id, nome, resumo: `O resumo da ${nome}.`, repos: [id], estado: "parada", agentesAgora: 0, ultimaAtividade: antes(300),
  tarefas: [], concluidas: 0, execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 }, ...over,
});
const CORPO = {
  periodo: { chave: "mes", rotulo: "01/12/2026 a 31/12/2026" }, avisos: [] as string[],
  factories: [
    factory("horta", "Factory Horta do Bairro", { estado: "trabalhando", agentesAgora: 3, execucoes: 1188, nanoUsd: 663_490_000_000, tokens: 3_536_207_097, concluidas: 11, listas: { execucoes: 1188, traces: 1226 },
      tarefas: [{ numero: 20, titulo: "Canteiro novo", estado: "in_progress", atualizadaEm: antes(2), execucoes: 2, agora: true, marcos: MARCOS }] }),
    factory("padaria", "Factory Padaria", { estado: "esperando-voce", execucoes: 1, nanoUsd: 5_000, tokens: 900, concluidas: 1, tarefas: [{ numero: 50, titulo: "Preço do pão", estado: "needs_you", atualizadaEm: antes(10), execucoes: 1, agora: false, marcos: MARCOS }] }),
  ],
  sem: factory("sem-factory", "Sem factory", { execucoes: 7, nanoUsd: 2_000_000_000, tokens: 50 }),
};
/** Textos da aba em português que o inglês não pode mostrar. */
const PORTUGUES = ["Trabalhando agora", "Parada há", "Última atividade", "Nenhum agente", "Ver todas", "esperando você", "em andamento", "concluídas", "neste mês", "nesta semana", "sem custo calculado", "Ainda sem registro", "De onde vem", "Espera a sua resposta", "custo não calculado", "nenhum gasto"];

async function abreEmIngles(browser: any, app: any, caminho: string): Promise<Page> {
  const contexto = await browser.newContext({ colorScheme: "light", viewport: { width: 1248, height: 790 } });
  await contexto.addCookies([{ name: "obs-idioma-escolhido", value: "en", url: app.url("/") }]);
  const page: Page = await contexto.newPage();
  await page.route("**/api/factories*", (r) => r.fulfill({ json: CORPO }));
  await page.goto(app.url(caminho));
  // espera o dado, não só o título: a tarefa (inventada) só aparece depois da resposta (o título vem antes, e o teste lia a tela vazia)
  await expect(page.locator("main").getByText("Canteiro novo").first()).toBeVisible();
  return page;
}

test("FIE-1: em inglês, a lista de factories não mostra texto em português e põe o número no formato do inglês", async ({ browser, start }) => {
  const page = await abreEmIngles(browser, await start(), "/factories");
  const texto = await page.locator("main").innerText();
  expect(PORTUGUES.filter((p) => texto.includes(p)), "textos em português na lista").toEqual([]);
  expect(texto, "número no formato inglês").toContain("1,188");
  expect(texto).not.toContain("1.188");
});

test("FIE-2: em inglês, a página de uma factory não mostra texto em português", async ({ browser, start }) => {
  const page = await abreEmIngles(browser, await start(), "/factories/horta");
  const texto = await page.locator("main").innerText();
  expect(PORTUGUES.filter((p) => texto.includes(p)), "textos em português na página da factory").toEqual([]);
});
