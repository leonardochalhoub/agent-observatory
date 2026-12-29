// T-20261222-camadas-primeiro (tela): o bloco "O que entra e o que sai" nos níveis tudo e factory (CM-1 a CM-3).
// A resposta de /api/tokenomics/camadas é inventada e mockada aqui; os números batem com os de tests/unit/camadas.spec.ts (SOMA-1 e SOMA-3).
// Nomes inventados: "Padaria Aurora", "Horta Vizinha", "Fornada de domingo", "Cardápio da semana". Nenhum dado real.
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS_TRES, fabricasDe } from "./tokenomics-dados";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 120_000 });
expect.configure({ timeout: 15_000 });

type Linha = { id: number | string; nome: string; chamadas: number; ferramentas: number; nova: number; gravada: number; relida: number; sai: number; raciocinio: number; nanoUsd: number | null; semPreco: number };

// A-4 (razão 124 para 1): entrou 12.400 e saiu 100 na linha a; entrou 6.200 e saiu 50 na linha b
const RAZAO_124 = {
  nivel: "tudo",
  caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }],
  total: { chamadas: 2, ferramentas: 0, nova: 18600, gravada: 0, relida: 0, sai: 150, raciocinio: 45, nanoUsd: 2, semPreco: 0 },
  linhas: [
    { id: "a", nome: "Loja Razão", chamadas: 1, ferramentas: 0, nova: 12400, gravada: 0, relida: 0, sai: 100, raciocinio: 30, nanoUsd: 1, semPreco: 0 },
    { id: "b", nome: "Loja Razão Dois", chamadas: 1, ferramentas: 0, nova: 6200, gravada: 0, relida: 0, sai: 50, raciocinio: 15, nanoUsd: 1, semPreco: 0 },
  ],
  quantas: 2,
};

// nível tudo: a Padaria e a Horta (SOMA-1), nove lojas inventadas para passar de oito linhas, e "Sem factory" por último
// conta do total: chamadas 7 + 2 + 9 + 1 = 19; novos 7.000 + 2.000 + 900 + 1.000 = 10.900; relidos 70.000 + 20.000 + 9.000 + 10.000 = 109.000
// (a Horta tem chamada sem preço: nanoUsd nulo nela; o total soma só as com preço: 3 + 9 + 1 = 13)
const TUDO_LINHAS: Linha[] = [
  { id: "padaria", nome: "Padaria Aurora", chamadas: 7, ferramentas: 4, nova: 7000, gravada: 500, relida: 70000, sai: 700, raciocinio: 210, nanoUsd: 3, semPreco: 0 },
  { id: "horta", nome: "Horta Vizinha", chamadas: 2, ferramentas: 0, nova: 2000, gravada: 0, relida: 20000, sai: 200, raciocinio: 60, nanoUsd: null, semPreco: 1 },
  ...Array.from({ length: 9 }, (_, i): Linha => ({ id: `loja-${i}`, nome: `Loja Inventada ${i}`, chamadas: 1, ferramentas: 0, nova: 100, gravada: 0, relida: 1000, sai: 10, raciocinio: 3, nanoUsd: 1, semPreco: 0 })),
  { id: "sem-factory", nome: "Sem factory", chamadas: 1, ferramentas: 0, nova: 1000, gravada: 0, relida: 10000, sai: 100, raciocinio: 30, nanoUsd: 1, semPreco: 0 },
];
const TOTAL_TUDO = { chamadas: 19, ferramentas: 4, nova: 10900, gravada: 500, relida: 109000, sai: 1090, raciocinio: 327, nanoUsd: 13, semPreco: 1 };

// nível da factory Padaria: as duas tarefas e "Fora de tarefa" (SOMA-3 e SOMA-4)
const PADARIA_LINHAS: Linha[] = [
  { id: 102, nome: "Fornada de domingo", chamadas: 4, ferramentas: 1, nova: 4000, gravada: 500, relida: 40000, sai: 400, raciocinio: 120, nanoUsd: 1, semPreco: 0 },
  { id: 101, nome: "Cardápio da semana", chamadas: 2, ferramentas: 2, nova: 2000, gravada: 0, relida: 20000, sai: 200, raciocinio: 60, nanoUsd: 1, semPreco: 0 },
  { id: "fora", nome: "Fora de tarefa", chamadas: 1, ferramentas: 1, nova: 1000, gravada: 0, relida: 10000, sai: 100, raciocinio: 30, nanoUsd: 1, semPreco: 0 },
];

/** A resposta do servidor para o nível pedido (o parâmetro `camada` vem da URL da tela). */
function resposta(camada: string | null) {
  if (camada === "fpadaria")
    return { nivel: "factory", caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }, { nivel: "factory", id: "padaria", nome: "Padaria Aurora" }], total: { chamadas: 7, ferramentas: 4, nova: 7000, gravada: 500, relida: 70000, sai: 700, raciocinio: 210, nanoUsd: 3, semPreco: 0 }, linhas: PADARIA_LINHAS, quantas: 3 };
  return { nivel: "tudo", caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }], total: TOTAL_TUDO, linhas: TUDO_LINHAS, quantas: TUDO_LINHAS.length };
}

/** Abre a aba com os dados inventados; o nível vem do endereço (`camada`), como na tela. */
async function abre(page: Page, app: App, caminho = "/tokenomics?periodo=semana", o: { idioma?: "pt" | "es" | "en"; largura?: number; altura?: number } = {}) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: o.idioma ?? "pt", url: app.origin }]);
  await page.setViewportSize({ width: o.largura ?? 1272, height: o.altura ?? 649 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS_TRES }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.route(/\/api\/tokenomics\/camadas(\?.*)?$/, (r) => r.fulfill({ json: resposta(new URL(r.request().url()).searchParams.get("camada")) }));
  await page.goto(app.url(caminho));
  await expect(page.locator("#b1 h1")).toBeVisible();
  await expect(page.locator("#camadas")).toBeVisible();
}

test("CM-1 (B-1, B-2, R-1, R-5, R-10): o bloco vem depois de 'Cada centavo tem dono', mostra oito linhas e 'Ver todas', e a faixa da saída diz 'outra escala'", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const ids = await page.locator("section#b2q, .tk > section").evaluateAll((s) => s.map((e) => e.id));
  // o bloco entra entre "O que saiu" (b3) e "Cada centavo tem dono" (centavo), e a equipe (b5) vem depois
  expect(ids.indexOf("camadas")).toBe(ids.indexOf("b3") + 1);
  expect(ids.indexOf("centavo")).toBe(ids.indexOf("camadas") + 1);
  // oito linhas por nível: as nove factories e a "Sem factory" são doze; oito aparecem
  await expect(page.locator("#camadas [data-linha]")).toHaveCount(8);
  await expect(page.locator("#camadas")).toContainText("Ver todas (12)");
  // a faixa própria da saída: o selo e o texto, sem log
  await expect(page.locator("#camadas")).toContainText("outra escala");
  await expect(page.locator("#camadas")).toContainText("Só o que sai, em escala própria");
  // o número inteiro do total de tokens vai no title (leitor de tela e tabela), com o separador do idioma
  await expect(page.locator('#camadas [data-linha="padaria"] [title]').first()).toHaveAttribute("title", /78\.200/);
  // a Horta tem uma chamada sem preço de tabela: a linha diz "parcial", e não zero
  await expect(page.locator('#camadas [data-linha="horta"]')).toContainText("parcial");
  // R-11: a frase do que é um token, em uma frase, na própria tela
  await expect(page.locator("#camadas")).toContainText("Token é o pedaço de texto que o modelo lê ou escreve");
  // A-6: em 1272 × 649, pelo menos as seis primeiras linhas aparecem sem rolar o bloco (o bloco é trazido à vista pela página, não pela lista)
  await page.locator("#camadas").scrollIntoViewIfNeeded();
  await expect(page.locator("#camadas [data-linha]").nth(5)).toBeInViewport();
  // A-4, razão 124 para 1: a linha a tem entrou 12.400 e saiu 100. No eixo comum, a barra de 12.400 ocupa a trilha (W px),
  // e a de 100 ocuparia 100 / 12.400 × W, que com W = 300 px dá 2,4 px; sobe para o mínimo de 3 px. Ambas começam no zero do eixo.
  await page.route(/\/api\/tokenomics\/camadas(\?.*)?$/, (r) => r.fulfill({ json: RAZAO_124 }));
  await page.reload();
  const entrou = await page.locator('#camadas [data-linha="a"] [data-barra="entrou"]').boundingBox();
  const saiu = await page.locator('#camadas [data-linha="a"] [data-barra="saiu"]').boundingBox();
  expect(Math.abs(saiu!.width - 3)).toBeLessThan(0.5);
  expect(Math.abs(saiu!.x - entrou!.x)).toBeLessThan(0.5);
  // a faixa própria da saída, com o aviso "outra escala"
  await expect(page.locator('#camadas [data-faixa="saiu"]')).toContainText("outra escala");
});

test("CM-2 (B-3, B-4, B-5): clique desce, o endereço guarda o nível, recarregar e voltar mantêm, e Enter desce, Esc sobe", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await page.locator('#camadas [data-linha="padaria"]').click();
  // o nível vai no endereço, em `camada`; `factory` e `tarefa` ficam como estavam (sem factory escolhida)
  await expect(page).toHaveURL(/camada=fpadaria/);
  await expect(page).not.toHaveURL(/[?&]factory=/);
  await expect(page.locator("#camadas")).toContainText("Fornada de domingo");
  // recarregar abre no mesmo lugar
  await page.reload();
  await expect(page.locator("#camadas")).toContainText("Fornada de domingo");
  // voltar do navegador sobe um nível
  await page.goBack();
  await expect(page).not.toHaveURL(/camada=/);
  await expect(page.locator('#camadas [data-linha="padaria"]')).toBeVisible();
  // teclado: Enter na linha da Padaria desce e põe o foco na primeira linha do nível novo; Esc sobe e devolve o foco à Padaria
  await page.locator('#camadas [data-linha="padaria"]').focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('#camadas [data-linha="102"]')).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator('#camadas [data-linha="padaria"]')).toBeFocused();
});

test("CM-3 (B-6, R-12): em 390 px nada rola para o lado, e o bloco sai em espanhol e inglês sem o título em português", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, "/tokenomics?periodo=semana", { largura: 390, altura: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  for (const idioma of ["es", "en"] as const) {
    await abre(page, app, "/tokenomics?periodo=semana", { idioma, largura: 390, altura: 844 });
    await expect(page.locator("#camadas h2")).not.toContainText("O que entra e o que sai");
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), idioma).toBe(true);
  }
});

// T-20261222-camadas-seis-rapido (B-1): com o topo do bloco no alto da tela, seis itens aparecem inteiros; em 390 px a lista tem uma coluna
test("CM-4 (B-1): em 1272 × 649 e 984 × 662, com o bloco no alto, seis itens aparecem inteiros; em 390 px a lista tem uma coluna", async ({ page, start }) => {
  const app = await start();
  for (const [largura, altura] of [[1272, 649], [984, 662]] as const) {
    await abre(page, app, "/tokenomics?periodo=semana", { largura, altura });
    await page.locator("#camadas").evaluate((el) => el.scrollIntoView({ block: "start" }));
    // inteiro: a caixa inteira cabe entre o alto e a base da janela (visível em parte não conta)
    const inteiros = await page.locator("#camadas .camadas-item").evaluateAll((es) => es.filter((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.height > 0; }).length);
    expect(inteiros, `${largura} × ${altura}`).toBeGreaterThanOrEqual(6);
  }
  await abre(page, app, "/tokenomics?periodo=semana", { largura: 390, altura: 844 });
  const colunas = await page.locator("#camadas .camadas-lista").evaluate((ul) => getComputedStyle(ul).gridTemplateColumns.split(" ").length);
  expect(colunas, "colunas da lista em 390 px").toBe(1);
});

// T-20261222-camadas-seis-rapido (B-3): a tela pede `periodo` antes de `camada`, sem `factory`; é o mesmo texto que o aquecimento faz (tests/unit/camadas-aquecimento.spec.ts)
test("CM-5 (B-3): a tela pede o nível tudo e o nível da factory com `periodo` antes de `camada`, e sem `factory`", async ({ page, start }) => {
  const app = await start();
  const pedidos: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/tokenomics/camadas")) pedidos.push(new URL(r.url()).search);
  });
  await abre(page, app);
  await page.locator('#camadas [data-linha="padaria"]').click();
  await expect.poll(() => pedidos).toContain("?periodo=semana&camada=fpadaria");
  expect(pedidos).toContain("?periodo=semana&camada=tudo");
  expect(pedidos.some((p) => p.includes("factory="))).toBe(false);
});
