// Tokenomics no padrão do site e o beabá dos tokens (tarefa 325, folha tokenomics-padrao). Dados INVENTADOS (tokenomics-dados.ts).
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS_TRES, fabricasDe } from "./tokenomics-dados";
import { comFabricas, escolheNoTopo } from "./tokenomics-topo";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const soma = (nova: number | null, gravada: number | null, relida: number | null, sai: number | null, chamadas = 1) => ({ chamadas, ferramentas: 0, nova, gravada, relida, sai, raciocinio: null, nanoUsd: null, semPreco: 0 });
const TUDO = soma(10900, 500, 109000, 1090, 19);
const PADARIA = soma(7000, 300, 70000, 700, 7);
const HORTA = soma(2000, 100, 20000, 200, 2);
const TAREFA_1 = soma(4000, 200, 40000, 400, 4);
const NADA = soma(null, null, null, null, 0);
const NO_TEMPO = [
  { chave: "2026-12-21", entra: 8000, sai: 400, chamadas: 3 },
  { chave: "2026-12-22", entra: 2000, sai: 100, chamadas: 1 },
];

type Opcoes = { idioma?: "pt" | "es" | "en"; tema?: "claro" | "escuro"; dados?: unknown; camadas?: "nada" | "erro"; largura?: number };

/** Abre a aba com as respostas inventadas; devolve as buscas pedidas a /api/tokenomics/camadas. */
async function abre(page: Page, app: App, caminho = "/tokenomics?periodo=semana", o: Opcoes = {}): Promise<URLSearchParams[]> {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: o.idioma ?? "pt", url: app.origin }]);
  if (o.tema) await page.context().addCookies([{ name: "obs-tema", value: o.tema === "escuro" ? "dark" : "light", url: app.origin }]);
  await page.emulateMedia({ colorScheme: o.tema === "escuro" ? "dark" : "light" });
  await page.setViewportSize({ width: o.largura ?? 1272, height: 649 });
  const pedidos: URLSearchParams[] = [];
  await rotaTokenomics(page, (r) => r.fulfill({ json: o.dados ?? DADOS_TRES }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.route(/\/api\/tokenomics\/camadas(\?.*)?$/, (r) => {
    const q = new URL(r.request().url()).searchParams;
    pedidos.push(q);
    if (o.camadas === "erro") return r.fulfill({ status: 500, body: "erro" });
    const camada = q.get("camada") ?? "";
    const total = o.camadas === "nada" ? NADA : camada === "t1" ? TAREFA_1 : camada === "fhorta" ? HORTA : q.get("factory") === "padaria" ? PADARIA : TUDO;
    return r.fulfill({ json: { nivel: "tudo", caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }], total, linhas: [], quantas: 0, pagina: null, paginas: null, noTempo: NO_TEMPO } });
  });
  await page.goto(app.url(caminho));
  await expect(page.locator("#b1 h1")).toBeVisible();
  return pedidos;
}

const num = (page: Page, nome: string) => page.locator(`#beaba [data-num="${nome}"] b`);

/** A cor computada de um token global, como o navegador a escreve. */
const token = (page: Page, nome: string) =>
  page.evaluate((n) => {
    const s = document.createElement("span");
    s.style.backgroundColor = `var(${n})`;
    document.body.append(s);
    const cor = getComputedStyle(s).backgroundColor;
    s.remove();
    return cor;
  }, nome);

test("PAD-1 (B-1): nos dois temas, o fundo, os cartões, a linha e a letra são os do resto do site", async ({ page, start }) => {
  const app = await start();
  for (const tema of ["claro", "escuro"] as const) {
    await abre(page, app, "/tokenomics?periodo=semana", { tema });
    const [canvas, subtle, border] = [await token(page, "--color-canvas"), await token(page, "--color-subtle"), await token(page, "--color-border")];
    const letra = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    await expect(page.locator(".tk").first(), tema).toHaveCSS("background-color", canvas);
    await expect(page.locator(".tk").first(), tema).toHaveCSS("font-size", "14px");
    await expect(page.locator("#b1 h1"), tema).toHaveCSS("font-size", "20px");
    await expect(page.locator("#b1 h1"), tema).toHaveCSS("font-weight", "600");
    await expect(page.locator("#b3 h2"), tema).toHaveCSS("font-size", "14px");
    for (const sel of ["#b1 h1", "#b3 h2", "#b3 .num b", "#b6 .gigante"]) await expect(page.locator(sel).first(), `${tema} ${sel}`).toHaveCSS("font-family", letra);
    for (const sel of ["#b3 .num.med", "#beaba .card", "#b7 .sugs .card"]) await expect(page.locator(sel).first(), `${tema} ${sel}`).toHaveCSS("background-color", subtle);
    for (const sel of ["#beaba .card", "#b7 .sugs .card"]) {
      const cartao = page.locator(sel).first();
      await expect(cartao, `${tema} ${sel}`).toHaveCSS("border-top-width", "1px");
      await expect(cartao, `${tema} ${sel}`).toHaveCSS("border-top-style", "solid");
      await expect(cartao, `${tema} ${sel}`).toHaveCSS("border-top-color", border);
    }
  }
});

test("PAD-2 (B-3, B-4, B-5): o beabá vem depois de 'Cada centavo tem dono' e mostra entrada, saída, cache, horas e entregas do período", async ({ page, start }) => {
  const app = await start();
  // o bloco de camadas aberto numa factory não muda o beabá: ele segue os filtros da página
  const pedidos = await abre(page, app, "/tokenomics?periodo=semana&camada=fhorta");
  const ids = await page.locator("section#b2q, .tk > section").evaluateAll((s) => s.map((e) => e.id));
  expect(ids.indexOf("beaba")).toBe(ids.indexOf("centavo") + 1);
  const b = page.locator("#beaba");
  for (const nome of ["Entrada", "Saída", "Cache", "gravados no cache", "relidos do cache", "viraram", "Horas de execução", "Entregas"]) await expect(b, nome).toContainText(nome);
  await expect(num(page, "entrada")).toHaveText("10.900");
  await expect(num(page, "saida")).toHaveText("1.090");
  await expect(num(page, "gravada")).toHaveText("500");
  await expect(num(page, "relida")).toHaveText("109.000");
  // dias "todas" de 21 a 23/12: 9 + 12 + 15 = 36 h (20/12 fica fora da semana)
  await expect(num(page, "horas")).toHaveText(/^36(,0)? h$/);
  await expect(num(page, "entregas")).toHaveText("6");
  await expect(page.locator('#b3 [data-num="feitas"] b')).toHaveText("6");
  expect(pedidos.some((q) => q.get("periodo") === "semana" && q.get("camada") === "tudo")).toBe(true);
  await expect(b).not.toContainText(/por entrega|por tarefa/i);
});

test("PAD-3 (B-4, B-5): com a factory do alto, tokens, horas e entregas são os dela", async ({ page, start }) => {
  const app = await comFabricas(start);
  await abre(page, app);
  await escolheNoTopo(page, "padaria");
  await expect(num(page, "entrada")).toHaveText("7.000");
  await expect(num(page, "relida")).toHaveText("70.000");
  // padaria: 5 + 8 = 13 h; concluídas T1, T2, T3 e T9 = 4
  await expect(num(page, "horas")).toHaveText(/^13(,0)? h$/);
  await expect(num(page, "entregas")).toHaveText("4");
});

test("PAD-4 (B-4, B-5): com uma tarefa escolhida, os tokens e as horas são os dela, não os do período inteiro", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await page.locator("#f-t").fill("Loja Aurora: tela de pedidos · Padaria Aurora #1");
  await page.locator("#f-t").press("Tab");
  await expect(num(page, "entrada")).toHaveText("4.000");
  await expect(num(page, "horas")).toHaveText(/^3(,0)? h$/);
  await expect(num(page, "entregas")).toHaveText("1");
});

test("PAD-5 (B-6): sem chamada, com a leitura falhando ou sem dia medido, aparece 'sem dado', nunca zero", async ({ page, start }) => {
  const app = await start();
  for (const camadas of ["nada", "erro"] as const) {
    await abre(page, app, "/tokenomics?periodo=semana", { camadas, dados: { ...DADOS_TRES, dias: [] } });
    for (const nome of ["entrada", "saida", "gravada", "relida", "horas"]) await expect(num(page, nome), `${camadas} ${nome}`).toHaveText("sem dado");
    await page.unrouteAll();
  }
});

test("PAD-6 (B-7): em espanhol e inglês o beabá sai traduzido", async ({ page, start }) => {
  const app = await start();
  for (const [idioma, entrada] of [["es", "Entrada"], ["en", "Input"]] as const) {
    await abre(page, app, "/tokenomics?periodo=semana", { idioma });
    const b = page.locator("#beaba");
    await expect(b).toContainText(entrada);
    for (const pt of ["viraram", "gravados no cache", "relidos do cache", "Horas de execução", "Entregas"]) await expect(b, `${idioma}: ${pt}`).not.toContainText(pt);
    await page.unrouteAll();
  }
});

test("PAD-7 (B-2): a barra do gráfico focada pelo teclado mostra o seu valor escrito", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const valor = page.locator('#camadas [data-testid="barra-valor"]');
  await page.locator('#camadas [data-grafico="entrou"] [data-dia="2026-12-21"]').focus();
  await expect(valor).toBeVisible();
  await expect(valor).toContainText("21/12: entrou 8.000, saiu 400, 3 chamadas");
  await page.locator('#camadas [data-grafico="entrou"] [data-dia="2026-12-22"]').focus();
  await expect(valor).toContainText("22/12: entrou 2.000");
});

test("PAD-8 (B-1, B-2): cartões do beabá alinhados e número de 11 dígitos inteiro, na tela e no papel", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await page.route(/\/api\/tokenomics\/camadas(\?.*)?$/, (r) =>
    r.fulfill({ json: { nivel: "tudo", caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }], total: soma(2_473_443, 420_622_075, 11_033_821_561, 119_630_352, 19), linhas: [], quantas: 0, pagina: null, paginas: null, noTempo: NO_TEMPO } }),
  );
  await page.reload();
  await expect(num(page, "relida")).toHaveText("11.033.821.561");
  for (const [largura, papel] of [[1272, false], [984, false], [390, false], [714, true]] as const) {
    await page.emulateMedia({ media: papel ? "print" : "screen" });
    await page.setViewportSize({ width: largura, height: 649 });
    const m = await page.locator("#beaba").evaluate((s) => ({
      numeros: Array.from(s.querySelectorAll<HTMLElement>(".beaba-num b")).map((b) => {
        const faixa = document.createRange();
        faixa.selectNodeContents(b);
        return { linhas: new Set(Array.from(faixa.getClientRects(), (r) => Math.round(r.top))).size, cabe: b.scrollWidth <= b.clientWidth + 1, alinhado: getComputedStyle(b.parentElement!).textAlign };
      }),
      margens: Array.from(s.querySelectorAll(".beaba-grade > .card"), (c) => getComputedStyle(c).marginTop),
    }));
    for (const n of m.numeros) expect(n, `${largura} ${papel}`).toEqual({ linhas: 1, cabe: true, alinhado: expect.stringMatching(/^(left|start)$/) });
    expect(new Set(m.margens), `${largura}`).toEqual(new Set(["0px"]));
  }
});
