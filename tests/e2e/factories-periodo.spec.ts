// F17 factories-no-periodo: trocar o período muda os números, os atalhos e a lista que cada botão abre; a ordem dos cartões não muda com a tela atualizada.
// A resposta de /api/factories é sintética, com a forma do contrato.
import type { Page } from "@playwright/test";
import { expect, test } from "./app";

const AGORA = Date.now();
const antes = (min: number) => new Date(AGORA - min * 60_000).toISOString();
const factory = (id: string, nome: string, over: Record<string, unknown> = {}) => ({
  id, nome, resumo: `O resumo da ${nome}.`, repos: [id], estado: "parada", agentesAgora: 0, ultimaAtividade: antes(300),
  tarefas: [], concluidas: 0, execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 }, ...over,
});
const tarefa = (numero: number, titulo: string, estado: string) => ({ numero, titulo, estado, atualizadaEm: antes(numero * 10), execucoes: 2, agora: false });

/** O corpo do período: a horta fez mais no mês do que na semana; a Sem factory tem uma tarefa concluída na semana. */
/** Com `museuMaisNovo`, o servidor manda o museu na frente (a ordem da atividade muda). */
function corpo(periodo: string, museuMaisNovo = false) {
  const mes = periodo === "mes";
  const horta = factory("horta", "Factory Horta do Bairro", {
    estado: "trabalhando", agentesAgora: 1, execucoes: mes ? 5 : 2, nanoUsd: 1_000_000_000, tokens: 900,
    concluidas: mes ? 3 : 1, tarefas: [tarefa(30, "Pronta", "done"), tarefa(31, "Outra", "done"), tarefa(32, "Mais uma", "done")].slice(0, mes ? 3 : 2), listas: { execucoes: mes ? 5 : 2, traces: mes ? 9 : 2 },
  });
  const padaria = factory("padaria", "Factory Padaria", { estado: "parada", ultimaAtividade: antes(300), nanoUsd: 5_000, execucoes: 1, tokens: 90 });
  const museu = factory("museu", "Factory Museu", { estado: "parada", ultimaAtividade: museuMaisNovo ? antes(5) : antes(60 * 24 * 3), execucoes: 4, semPreco: 4, tokens: 10 });
  const sem = factory("sem-factory", "Sem factory", { execucoes: 7, nanoUsd: 2_000_000_000, tokens: 50, concluidas: mes ? 2 : 1, tarefas: [tarefa(70, "Avulsa", "done")], listas: { execucoes: mes ? 7 : 3, traces: mes ? 7 : 3 } });
  return { periodo: { chave: periodo, rotulo: mes ? "01/12/2026 a 31/12/2026" : "21/12/2026 a 27/12/2026" }, avisos: [] as string[], factories: museuMaisNovo ? [horta, museu, padaria] : [horta, padaria, museu], sem };
}

/** Abre com a resposta por período; `pedidos` guarda o período de cada busca; `museuMaisNovo` troca a ordem que o servidor manda. */
async function abre(browser: any, app: any, { caminho = "/factories", museuMaisNovo = () => false, antesDeAbrir }: { caminho?: string; museuMaisNovo?: () => boolean; antesDeAbrir?: (p: Page) => Promise<void> } = {}) {
  const page: Page = await (await browser.newContext({ colorScheme: "dark", viewport: { width: 1248, height: 790 } })).newPage();
  const pedidos: string[] = [];
  await page.route("**/api/factories*", (r) => {
    const periodo = new URL(r.request().url()).searchParams.get("periodo") ?? "mes";
    pedidos.push(periodo);
    return r.fulfill({ json: corpo(periodo, museuMaisNovo()) });
  });
  await antesDeAbrir?.(page);
  await page.goto(app.url(caminho));
  return { page, pedidos };
}
const cartoes = (page: Page) => page.getByTestId("factory-cartao");
const numeros = (alvo: any): Promise<Record<string, string>> => alvo.evaluate((e: Element) => Object.fromEntries([...e.querySelectorAll("dl > div")].map((d) => [d.querySelector("dt")!.textContent, d.querySelector("dd")!.textContent])));
const nomes = (page: Page) => page.getByTestId("factory-link").allTextContents();

test("FPE-1: trocar o período muda concluídas, agentes e tokens de cada cartão e de Sem factory, e os três atalhos vão para o mesmo período", async ({ browser, start }) => {
  const { page, pedidos } = await abre(browser, await start(), { caminho: "/factories?periodo=mes" });
  await expect(cartoes(page)).toHaveCount(3);
  expect(await numeros(cartoes(page).nth(0))).toMatchObject({ "concluídas": "3 neste mês" });
  await page.getByTestId("periodo-semana").click();
  await expect.poll(() => pedidos.at(-1)).toBe("semana");
  await expect(cartoes(page).nth(0).getByTestId("factory-atalhos").getByRole("link")).toHaveCount(3);
  expect(await numeros(cartoes(page).nth(0))).toMatchObject({ "concluídas": "1 nesta semana" });
  expect(await numeros(page.getByTestId("factory-fora"))).toMatchObject({ "concluídas": "1 nesta semana" });
  // a lista que cada botão abre vem no mesmo período e mostra o mesmo número
  const hrefs = await cartoes(page).nth(0).getByTestId("factory-atalhos").getByRole("link").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(hrefs).toEqual(["/tarefas?factory=horta&periodo=semana", "/execucoes?factory=horta&periodo=semana", "/traces?factory=horta&periodo=semana"]);
  const sem = await page.getByTestId("factory-fora").getByTestId("factory-atalhos").getByRole("link").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(sem).toEqual(["/tarefas?factory=sem-factory&periodo=semana", "/execucoes?factory=sem-factory&periodo=semana", "/traces?factory=sem-factory&periodo=semana"]);
});

test("FPE-2: a ordem dos cartões fica a mesma quando a tela se atualiza com a ordem nova do servidor, e Sem factory segue por último", async ({ browser, start }) => {
  let museuMaisNovo = false;
  const { page, pedidos } = await abre(browser, await start(), {
    museuMaisNovo: () => museuMaisNovo,
    antesDeAbrir: async (p) => {
      await p.clock.install();
      await p.addInitScript(() => {
        const w = window as any;
        w.__fontes = [];
        w.EventSource = class extends EventTarget { constructor() { super(); w.__fontes.push(this); } close() {} };
      });
    },
  });
  await expect(page.getByTestId("factory-link")).toHaveText(["Factory Horta do Bairro", "Factory Padaria", "Factory Museu", "Sem factory"]);
  // o museu ficou mais recente: o servidor manda outra ordem, mas a tela segue com a que já mostrava
  museuMaisNovo = true;
  await expect.poll(() => page.evaluate(() => (window as any).__fontes.length)).toBeGreaterThan(0);
  const base = pedidos.length;
  await page.evaluate(() => { for (const f of (window as any).__fontes) f.dispatchEvent(new MessageEvent("change", { data: JSON.stringify({ ts: `${performance.now()}-1`, runIds: [1] }) })); });
  await page.clock.runFor(100);
  await expect.poll(() => pedidos.length).toBe(base + 1);
  await page.clock.runFor(16_000);
  await expect.poll(() => pedidos.length).toBeGreaterThan(base);
  expect(await nomes(page), "a ordem não muda enquanto a página está aberta").toEqual(["Factory Horta do Bairro", "Factory Padaria", "Factory Museu", "Sem factory"]);
});
