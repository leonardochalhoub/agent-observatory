// a tela pede o leve a cada 5 s e mostra as passagens uma depois da outra (A-9), sem repetir o que já mostrou. Resposta inventada (Loja Aurora); npm run build antes.
import type { Browser, Page } from "@playwright/test";
import { type App, expect, test } from "./app";

// a tela lê etapas.supervisor (FaixaSupervisor): sem a chave, ela quebra antes de mostrar o percurso
const IDS = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release", "retorno", "supervisor"];
const factory = (id: string) => ({ id, nome: `Factory ${id}`, resumo: "Loja.", repos: [id], estado: "parada", agentesAgora: 0, ultimaAtividade: null, tarefas: [], concluidas: 0, execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, partes: [], listas: { execucoes: 0, traces: 0 } });
const LISTA = { periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" }, avisos: [], factories: [factory("aurora")], sem: factory("sem-factory") };
const corpo = () => ({
  periodo: { chave: "semana", rotulo: "21/12/2026 a 27/12/2026" },
  registro: "lido",
  passagens: "lido",
  etapas: Object.fromEntries(IDS.map((id) => [id, { n: 0, parcial: false, itens: [] }])),
  vivas: [{ tarefa: 7, lugar: { tipo: "etapa", etapa: "implementa" }, desde: "2026-12-28T13:00:00Z", deduzida: false, modo: null }],
});
const passagem = (n: number, etapa: string, evento: "entrada" | "saida") => ({
  n, passagem: `00000000000${n}`, evento, etapa, hora: "2026-12-28T13:00:00Z", modo: "trabalho", folha: "T-20261228-loja-aurora", supervisor: "Davi", tarefa: 7,
});
// três passagens numa só resposta: a tela tem de mostrá-las uma depois da outra
const TRES = [passagem(1, "implementa", "entrada"), passagem(2, "implementa", "saida"), passagem(3, "verifica", "entrada")];

/** Abre o fluxo com a lista, a conta pesada e o leve; `leve(k)` responde o k-ésimo pedido leve. */
async function abre(browser: Browser, app: App, leve: (k: number) => unknown) {
  const contexto = await browser.newContext({ viewport: { width: 1272, height: 790 } });
  const page: Page = await contexto.newPage();
  const uso = { leves: [] as { t: number; depois: string | null }[], pesados: 0 };
  // cada vez que a seção ganha uma passagem nova (data-passagem), guarda o número e o instante da página
  await page.addInitScript(() => {
    const marcas: { n: string; t: number }[] = [];
    (window as unknown as { marcas: { n: string; t: number }[] }).marcas = marcas;
    new MutationObserver(() => {
      const v = document.querySelector('[data-testid="fluxo"]')?.getAttribute("data-passagem");
      if (v && marcas[marcas.length - 1]?.n !== v) marcas.push({ n: v, t: performance.now() });
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-passagem"] });
  });
  await page.route(/\/api\/factories\?/, (r) => r.fulfill({ json: LISTA }));
  await page.route("**/api/factories/fluxo*", (r) => {
    uso.pesados += 1;
    return r.fulfill({ json: corpo() });
  });
  await page.route("**/api/factories/fluxo/leve*", (r) => {
    uso.leves.push({ t: Date.now(), depois: new URL(r.request().url()).searchParams.get("depois") });
    return r.fulfill({ json: leve(uso.leves.length) });
  });
  await page.goto(app.url("/factories"));
  await expect(page.getByTestId("fluxo-etapa-pedido")).toBeAttached();
  return { page, uso, contexto };
}

test("A-9 pede o leve a cada 5 s, mostra as passagens uma depois da outra e não repete o que já mostrou", async ({ browser, start }) => {
  const app = await start();
  const { page, uso, contexto } = await abre(browser, app, () => ({ n: 3, novas: TRES, recomeca: false, estado: "lido" }));
  await expect.poll(() => uso.leves.length, { timeout: 20_000 }).toBeGreaterThanOrEqual(2);
  const [primeiro, segundo] = uso.leves;
  expect(segundo.t - primeiro.t).toBeGreaterThanOrEqual(4_000);
  expect(segundo.t - primeiro.t).toBeLessThanOrEqual(6_500);
  expect(segundo.depois).toBe("3");
  const marcas = await page.evaluate(() => (window as unknown as { marcas: { n: string; t: number }[] }).marcas);
  // as três passagens entram uma vez cada, na ordem do arquivo, e o segundo pedido não as repete
  expect(marcas.map((m) => m.n)).toEqual(["1", "2", "3"]);
  for (let i = 1; i < marcas.length; i++) {
    const folga = marcas[i].t - marcas[i - 1].t;
    expect(folga, `da passagem ${marcas[i - 1].n} até a ${marcas[i].n}`).toBeGreaterThanOrEqual(1_000);
    expect(folga, `da passagem ${marcas[i - 1].n} até a ${marcas[i].n}`).toBeLessThanOrEqual(2_000);
  }
  await contexto.close();
});

test("A-9 quando o servidor manda recomeçar, a tela recarrega a conta pesada", async ({ browser, start }) => {
  const app = await start();
  const { uso, contexto } = await abre(browser, app, (k) => ({ n: 3, novas: [], recomeca: k >= 2, estado: "lido" }));
  await expect.poll(() => uso.pesados, { timeout: 25_000 }).toBeGreaterThanOrEqual(2);
  await contexto.close();
});
