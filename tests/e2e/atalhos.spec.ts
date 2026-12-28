// F26 atalhos: do cartão da factory e da tarefa, e da linha da execução, um clique leva à lista de dentro dela, com o número de linhas dessa lista.
// As respostas são sintéticas, com a forma do contrato, menos no AL-4, que usa o servidor de verdade.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, respostaDeLista, test } from "./app";

const HORA = 3_600_000;
const agora = Date.now();
const iso = (h: number) => new Date(agora - h * HORA).toISOString();
const TITULO = "Canteiro novo com um título comprido o bastante para não caber inteiro na linha de uma execução da lista";
const TOTAL = { tokens: { input: 1, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, total: 1 }, nanoUsd: 6_980_000_000, missing: 0, calls: 1, startedAt: null, endedAt: null, durationMs: 60_000, agents: 1 };
const despacho = (ref: string, h: number, execucoes: number[]) => ({ ref, latest: null, titulo: ref, estado: "completed", inicio: iso(h), fim: iso(h - 0.5), execucoes, semSessao: false });
const tarefa = (numero: number, titulo: string, despachos: ReturnType<typeof despacho>[]) => ({
  numero, titulo, resumo: null, estado: "done", bot: "bot-a", criadaEm: iso(30), atualizadaEm: iso(numero), marcos: { pedida: iso(30), comecou: iso(20), concluida: iso(numero) }, despachos, execucoes: [...new Set(despachos.flatMap((d) => d.execucoes))], total: TOTAL,
});
// 5000 trabalhou nas duas tarefas: vale a do despacho mais novo (a 10)
const TAREFAS = [tarefa(10, TITULO, [despacho("a", 9, [5000, 6001, 6002]), despacho("b", 8, [5001]), despacho("c", 7, [5000])]), tarefa(11, "Rega 1", [despacho("d", 20, [5000]), despacho("e", 6, [5002, 6003])]), tarefa(12, "Na fila", [])];
const factory = (id: string, nome: string, over: object = {}) => ({
  id, nome, resumo: `O resumo da ${nome}.`, repos: [id], estado: "parada", agentesAgora: 0, ultimaAtividade: iso(1), execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 }, tarefas: [], concluidas: 0, ...over,
});
const daFactory = (numero: number, estado: string) => ({ numero, titulo: `Tarefa ${numero}`, estado, atualizadaEm: iso(numero), execucoes: 2, agora: false });
const FACTORIES = {
  periodo: { chave: "mes", rotulo: "01/12/2026 a 31/12/2026" }, avisos: [],
  factories: [
    factory("horta", "Factory Horta do Bairro", { execucoes: 1188, nanoUsd: 663_490_000_000, tokens: 3_536_207_097, listas: { execucoes: 257, traces: 1226 }, tarefas: Array.from({ length: 18 }, (_, i) => daFactory(i + 1, i < 4 ? "in_progress" : i < 6 ? "needs_you" : "done")) }),
    factory("padaria", "Factory Padaria", { execucoes: 1, nanoUsd: 5_000, tokens: 900, listas: { execucoes: 1, traces: 1 }, tarefas: [daFactory(50, "done")] }),
    factory("principal", "Factory", { estado: "sem-registro", ultimaAtividade: null }),
  ],
  sem: factory("sem-factory", "Sem factory", { execucoes: 7, nanoUsd: 2_000_000_000, tokens: 50, listas: { execucoes: 3, traces: 7 } }),
};

async function cena(page: Page) {
  await page.route("**/api/factories*", (r) => r.fulfill({ json: FACTORIES }));
  await page.route("**/api/tarefas*", (r) => r.fulfill({ json: { tarefas: TAREFAS } }));
  await page.route("**/api/runs*", async (r) => {
    const url = r.request().url();
    const body = await (await r.fetch({ url: url.split("?")[0] })).json();
    const seed = body.runs.find((x: any) => !x.child && x.kind === "main");
    const lista = Array.from({ length: 4 }, (_, i) => ({ ...seed, id: 5000 + i, externalId: `r${i}`, label: `Rega ${i - 1}`, repo: "horta", taskId: null, startedAt: iso(i + 1), workers: i, runIds: [5000 + i, ...Array.from({ length: i * 3 }, (_, k) => 7000 + k)] }));
    await r.fulfill({ json: respostaDeLista(url, body, lista) });
  });
}
const cartao = (page: Page, nome: string) => page.getByTestId("factory-cartao").filter({ has: page.getByRole("heading", { name: nome, exact: true }) });
/** Texto e endereço de cada link de `alvo`, depois que o primeiro aparece. */
async function links(alvo: any): Promise<[string, string][]> {
  await expect(alvo.getByRole("link").first()).toBeVisible();
  return alvo.getByRole("link").evaluateAll((l: Element[]) => l.map((a) => [a.textContent, a.getAttribute("href")]));
}

test("AL-1: o cartão da factory leva às tarefas, às execuções e aos traces dela; o nome abre a factory; lista vazia não vira link", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/factories?periodo=mes"));
  expect(await links(cartao(page, "Factory Horta do Bairro").getByTestId("factory-atalhos"))).toEqual([["18 tarefas", "/tarefas?factory=horta&periodo=mes"], ["257 execuções", "/execucoes?factory=horta&periodo=mes"], ["1.226 traces", "/traces?factory=horta&periodo=mes"]]);
  expect(await links(cartao(page, "Factory Padaria").getByTestId("factory-atalhos"))).toEqual([["1 tarefa", "/tarefas?factory=padaria&periodo=mes"], ["1 execução", "/execucoes?factory=padaria&periodo=mes"], ["1 trace", "/traces?factory=padaria&periodo=mes"]]);
  expect(await links(page.getByTestId("factory-fora").getByTestId("factory-atalhos"))).toEqual([["3 execuções", "/execucoes?factory=sem-factory&periodo=mes"], ["7 traces", "/traces?factory=sem-factory&periodo=mes"]]);
  await expect(cartao(page, "Factory").getByTestId("factory-atalhos")).toHaveCount(0);
  await cartao(page, "Factory Horta do Bairro").getByRole("link", { name: "257 execuções" }).click();
  await expect(page).toHaveURL(/\/execucoes\?factory=horta&periodo=mes$/);
  await page.goBack();
  await cartao(page, "Factory Horta do Bairro").getByTestId("factory-link").click();
  await expect(page).toHaveURL(/\/factories\/horta(\?periodo=mes)?$/);
});

test("AL-2: o cartão da tarefa leva às execuções e aos traces dela; a que não rodou não tem atalho", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/tarefas"));
  const numeros = page.getByTestId("tarefa-cartao").filter({ hasText: "Canteiro novo" }).getByTestId("tarefa-numeros");
  // 5000 aparece em dois despachos e conta uma vez
  expect(await links(numeros)).toEqual([["2 execuções", "/execucoes?tarefa=10"], ["4 traces", "/traces?tarefa=10"]]);
  await expect(numeros).toContainText("≈ US$ 6,98");
  expect(await links(page.getByTestId("tarefa-cartao").filter({ hasText: "Na fila" }))).toHaveLength(1);
  await numeros.getByRole("link", { name: "4 traces" }).click();
  await expect(page).toHaveURL(/\/traces\?tarefa=10$/);
});

test("AL-3: a linha da execução leva à tarefa e aos traces dela; na lista de uma tarefa o nome dela não se repete", async ({ page, start }) => {
  const app = await start();
  await cena(page);
  await page.goto(app.url("/execucoes"));
  const linha = (n: number) => page.locator(`[data-testid="run-item"][data-run-id="${n}"]`);
  await expect(linha(5000).getByTestId("run-tarefa")).toHaveText(`Tarefa: ${TITULO}`);
  await expect(linha(5000).getByTestId("run-tarefa")).toHaveAttribute("href", "/tarefas/10");
  await expect(linha(5000).getByTestId("run-tarefa")).toHaveAttribute("title", TITULO);
  // o nome da execução é o da tarefa: não se escreve duas vezes
  await expect(linha(5002).getByTestId("run-nome")).toHaveText("Rega 1");
  await expect(linha(5002).getByTestId("run-tarefa")).toHaveText("Abrir a tarefa");
  await expect(linha(5002).getByTestId("run-tarefa")).toHaveAttribute("href", "/tarefas/11");
  // sem tarefa registrada, sem link
  await expect(linha(5003).getByTestId("run-tarefa")).toHaveCount(0);
  await expect(linha(5000).getByTestId("run-traces")).toHaveText("1 trace");
  await expect(linha(5003).getByTestId("run-traces")).toHaveText("10 traces");
  await expect(linha(5003).getByTestId("run-traces")).toHaveAttribute("href", "/traces?run=5003");
  expect(await page.locator("a a").count()).toBe(0);
  await linha(5001).getByTestId("run-tarefa").click();
  await expect(page).toHaveURL(/\/tarefas\/10$/);
  await page.goto(app.url("/execucoes?tarefa=10"));
  await expect(page.getByTestId("run-item").first()).toBeVisible();
  await expect(page.getByTestId("run-tarefa")).toHaveCount(0);
  await expect(page.getByTestId("run-traces").first()).toBeVisible();
});

test("AL-4: com o servidor de verdade, o número de traces da linha é o da lista que ela abre", async ({ page, start }) => {
  const app = await start();
  const { runs } = await app.json("/api/runs?limit=50");
  await page.goto(app.url("/execucoes"));
  await expect(page.getByTestId("run-traces").first()).toBeVisible();
  for (const r of runs) {
    const { count } = await app.json(`/api/traces?limit=1&run=${r.id}`);
    expect(r.runIds.length, r.label).toBe(count);
  }
});

test("AL-5: na janela do dono, na menor e no celular os números ficam alinhados, os alvos têm tamanho de toque, nada rola para o lado e não há falha de acessibilidade", async ({ browser, start }) => {
  const app = await start();
  for (const [largura, altura, tema, alvo] of [[1248, 790, "dark", 32], [984, 662, "light", 32], [390, 800, "dark", 44]] as const) {
    const page = await (await browser.newContext({ colorScheme: tema, viewport: { width: largura, height: altura } })).newPage();
    await cena(page);
    for (const [rota, pronto] of [["/factories", "factory-atalhos"], ["/tarefas", "tarefa-numeros"], ["/execucoes", "run-item"]] as const) {
      const onde = `${rota} ${largura}`;
      await page.goto(app.url(rota));
      await expect(page.getByTestId(pronto).first(), onde).toBeVisible();
      const m = await page.evaluate(() => ({
        rola: document.documentElement.scrollWidth > innerWidth,
        tortos: [...document.querySelectorAll(".factory-numeros")].filter((d) => new Set([...d.querySelectorAll("dd")].map((x) => Math.round(x.getBoundingClientRect().top))).size > 1).length,
        baixos: [...document.querySelectorAll<HTMLElement>(".factory-atalhos a")].map((a) => a.offsetHeight),
        linhas: [...document.querySelectorAll<HTMLElement>('[data-testid="run-item"]')].map((l) => l.scrollWidth <= l.clientWidth + 1),
      }));
      expect({ rola: m.rola, tortos: m.tortos, linhas: m.linhas.every(Boolean) }, onde).toEqual({ rola: false, tortos: 0, linhas: true });
      for (const a of m.baixos) expect(a, onde).toBeGreaterThanOrEqual(alvo);
      const { violations } = await new AxeBuilder({ page }).include("main").analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 120)}`), onde).toEqual([]);
    }
    // na lista estreita (celular) os atalhos da linha dão lugar ao caminho da página
    if (largura === 390) await expect(page.getByTestId("run-traces").first()).toBeHidden();
    await page.context().close();
  }
});
