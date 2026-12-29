// Tokenomics, folha 2 (filtros): cena com N factories, filtros, quadro fora de .tk, ordem e troca de período.
// Dados INVENTADOS (nenhum nome, tarefa ou número real). Cada número esperado tem a conta ao lado.
// Fuso: America/Sao_Paulo. 24/12/2026 às 18h = 21:00Z.
// Formato da resposta: o de `factories()` em src/server/factories.ts: { periodo: {chave, rotulo}, avisos, factories, sem }.
import type { Page, Route } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS } from "./tokenomics-dados";
import { cena, colunas, prontas, quadroFalso } from "./dashboard-cena";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo" });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

type Fabrica = {
  id: string; nome: string; resumo: string; repos: string[]; estado: string; agentesAgora: number;
  ultimaAtividade: string | null; execucoes: number; concluidas: number; tarefas: []; partes: []; listas: { execucoes: number; traces: number };
};
const base = (f: Partial<Fabrica> & Pick<Fabrica, "id" | "nome" | "estado">): Fabrica => ({
  resumo: "", repos: [], agentesAgora: 0, ultimaAtividade: null, execucoes: 0, concluidas: 0, tarefas: [], partes: [], listas: { execucoes: 0, traces: 0 }, ...f,
});

// Semana (24/12, 21:00Z): seis factories com trabalho, e "Sem factory" em `sem`, fora da grade.
// Trabalhando agora: Horta e Loja. Esperando você: Caixa. Paradas: Escola (última atividade 07:00Z, 14 h antes das 21:00Z) e Oficina.
// Sem registro com conclusões: Mirante (concluídas 2, execuções 0).
const SEMANA = {
  periodo: { chave: "semana", rotulo: "Semana" },
  avisos: [] as string[],
  factories: [
    base({ id: "loja-aurora", nome: "Loja Aurora", estado: "trabalhando", agentesAgora: 2, ultimaAtividade: "2026-12-24T20:55:00Z", execucoes: 12, concluidas: 4 }),
    base({ id: "horta-vizinha", nome: "Horta Vizinha", estado: "trabalhando", agentesAgora: 1, ultimaAtividade: "2026-12-24T20:58:00Z", execucoes: 5, concluidas: 1 }),
    base({ id: "caixa-norte", nome: "Caixa Norte", estado: "esperando-voce", ultimaAtividade: "2026-12-24T19:00:00Z", execucoes: 7, concluidas: 2 }),
    base({ id: "escola-sem-diploma", nome: "Escola Sem Diploma", estado: "parada", ultimaAtividade: "2026-12-24T07:00:00Z", execucoes: 9, concluidas: 3 }),
    base({ id: "oficina-do-vale", nome: "Oficina do Vale", estado: "parada", ultimaAtividade: "2026-12-24T18:00:00Z", execucoes: 4, concluidas: 0 }),
    base({ id: "mirante-sul", nome: "Mirante Sul", estado: "sem-registro", execucoes: 0, concluidas: 2 }),
  ],
  // execuções nas seis: 12 + 5 + 7 + 9 + 4 + 0 = 37 agentes; concluídas: 4 + 1 + 2 + 3 + 0 + 2 = 12
  sem: base({ id: "sem-factory", nome: "Sem factory", estado: "trabalhando", agentesAgora: 1, ultimaAtividade: "2026-12-24T20:50:00Z", execucoes: 6, concluidas: 2 }),
};
// Mês: cinco factories (Mirante some): o título muda para "5 factories"
const MES = { ...SEMANA, periodo: { chave: "mes", rotulo: "Mês" }, factories: SEMANA.factories.filter((f) => f.id !== "mirante-sul") };

async function abre(page: Page, app: App, o: { largura?: number; altura?: number; mes?: Promise<void>; quadro?: (p: string) => unknown } = {}) {
  await page.context().addCookies([{ name: "obs-idioma-escolhido", value: "pt", url: app.origin }]);
  await page.setViewportSize({ width: o.largura ?? 1272, height: o.altura ?? 649 });
  await rotaTokenomics(page, (r) => r.fulfill({ json: DADOS }));
  await page.route(/\/api\/factories(\?.*)?$/, (r: Route) => r.fulfill({ json: SEMANA }));
  if (o.mes)
    await page.route(/\/api\/factories\?periodo=mes/, async (r: Route) => {
      await o.mes;
      await r.fulfill({ json: MES });
    });
  // /api/quadro vem da mesma cena do Dashboard (a forma da rota, em dashboard-cena.ts)
  await cena(page, { quadro: o.quadro ?? ((p) => quadroFalso(p)) });
  await page.goto(app.url("/tokenomics"));
  await expect(page.getByTestId("cena-titulo")).toBeVisible();
  await page.getByRole("button", { name: "Ver factories" }).click();
}

const cartao = (page: Page, nome: string) => page.getByTestId("cena-factory").filter({ hasText: nome });

test("TF-1 (B-1, B-3, B-10): seis cartões, título com o número e a ordem trabalhando, esperando, parada, no 1272 × 649", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // 6 cartões: as seis com trabalho; "Sem factory" vem de `sem` e não conta
  await expect(page.getByTestId("cena-factory")).toHaveCount(6);
  await expect(page.getByTestId("cena-titulo")).toHaveText("6 factories");
  // ordem: trabalhando (Horta e Loja, pelo nome: "H" vem antes de "L"), esperando você (Caixa), parada (Escola, Oficina), sem registro (Mirante)
  const nomes = await page.getByTestId("cena-factory").allInnerTexts();
  expect(nomes[0]).toContain("Horta Vizinha");
  expect(nomes[1]).toContain("Loja Aurora");
  expect(nomes[2]).toContain("Caixa Norte");
  // palavra além do desenho: "● trabalhando agora"; "○ parada há N h", com N da última atividade até 21:00Z
  await expect(cartao(page, "Loja Aurora")).toContainText("● trabalhando agora");
  await expect(cartao(page, "Escola Sem Diploma")).toContainText(/○ parada há \d+ h/);
  // cartão 3 × 2 de 196 × 108 px: 2 linhas de 108 + vão de 12 = 228 px de altura da grade
  const loja = await cartao(page, "Loja Aurora").boundingBox();
  expect(Math.abs((loja?.width ?? 0) - 196)).toBeLessThanOrEqual(2);
  expect(Math.abs((loja?.height ?? 0) - 108)).toBeLessThanOrEqual(2);
  // a cena inteira cabe em 649 px de altura (conta a medir no build)
  const ultimo = await cartao(page, "Mirante Sul").boundingBox();
  expect((ultimo?.y ?? 0) + (ultimo?.height ?? 0)).toBeLessThanOrEqual(649);
});

test("TF-2 (B-4, B-12): clicar numa factory filtra; Todas e 'Ver com tudo junto' tiram a factory do endereço", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await cartao(page, "Escola Sem Diploma").click();
  await expect(page).toHaveURL(/factory=escola-sem-diploma/);
  await expect(cartao(page, "Escola Sem Diploma")).toHaveAttribute("aria-pressed", "true");
  await expect(cartao(page, "Escola Sem Diploma")).toContainText("✓ filtrando");
  // "Todas as factories" é o primeiro da grade e volta a tudo
  await page.getByTestId("cena-todas").click();
  await expect(page).not.toHaveURL(/factory=/);
  await expect(cartao(page, "Escola Sem Diploma")).toHaveAttribute("aria-pressed", "false");
  // B-12: com uma factory escolhida, "Ver com tudo junto" do Engenheiro tira a factory do endereço
  await cartao(page, "Loja Aurora").click();
  await expect(page).toHaveURL(/factory=loja-aurora/);
  await page.getByRole("button", { name: "Ver com tudo junto", exact: true }).click();
  await expect(page).not.toHaveURL(/factory=/);
});

test("TF-3 (B-2): 'Sem factory' fica numa linha embaixo da cena e não entra no título", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const linha = page.getByTestId("cena-sem-factory");
  // a linha mostra o trabalho de `sem` (6 execuções, 2 concluídas): "6 agentes · 2 tarefas"
  await expect(linha).toContainText("Sem factory");
  await expect(linha).toContainText("6 agentes");
  await expect(page.getByTestId("cena-titulo")).toHaveText("6 factories");
  // a linha vem depois da grade de cartões (y maior)
  const y = (await linha.boundingBox())?.y ?? 0;
  const yUltimo = (await cartao(page, "Mirante Sul").boundingBox())?.y ?? 0;
  expect(y).toBeGreaterThan(yUltimo);
});

test("TF-4 (B-1, B-5, B-7): barra com os quatro períodos, abrindo em Semana, sem seletor de factory (o do alto fica); sem a barra antiga", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await expect(page.locator("#f-f")).toHaveCount(0);
  await expect(page.getByTestId("faixa-seta")).toBeVisible();
  for (const nome of ["Hoje", "Semana", "Mês", "6 meses"]) await expect(page.getByRole("button", { name: nome, exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Semana", exact: true })).toHaveAttribute("aria-pressed", "true");
  // a barra antiga não existe mais
  await expect(page.getByRole("button", { name: "Filtros", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ir para", exact: true })).toHaveCount(0);
  // a busca de tarefa continua ao lado da frase do recorte
  await expect(page.locator("#f-t")).toBeVisible();
});

test("TF-5 (B-6, B-11): trocar de período responde em até 1 s, e a cena antiga fica apagada até chegar a nova", async ({ page, start }) => {
  const app = await start();
  let libera!: () => void;
  const espera = new Promise<void>((r) => (libera = r));
  await abre(page, app, { mes: espera });
  await page.getByRole("button", { name: "Mês", exact: true }).click();
  // a resposta ainda não chegou: a cena de Semana continua, marcada como pendente
  await expect(page.getByTestId("cena-titulo")).toHaveText("6 factories");
  await expect(page.locator("[data-pendente]")).toHaveCount(1);
  libera();
  // Mês chega em até 1 s: 5 factories (6 − Mirante Sul)
  await expect(page.getByTestId("cena-titulo")).toHaveText("5 factories", { timeout: 1000 });
  await expect(page.getByRole("button", { name: "Mês", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-pendente]")).toHaveCount(0);
  // o recorte diz o período: "no mês"
  await expect(page.getByTestId("recorte")).toContainText(/mês/i);
});

test("TF-6 (B-8): o quadro é a peça do Dashboard (data-testid=quadro), fora de .tk", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  // o quadro é a peça `Quadro` (data-testid="quadro"); o título vem dele, igual ao do Dashboard
  await expect(page.getByTestId("quadro")).toBeVisible();
  // dentro de .tk as regras .tk h3 e .tk ul mudariam os cartões: o quadro não pode estar lá
  await expect(page.locator(".tk [data-testid='quadro']")).toHaveCount(0);
});

test("TF-7 (B-9): a ordem dos blocos é cena, quadro, o que saiu, equipe", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  const y = async (sel: string) => (await page.locator(sel).first().boundingBox())?.y ?? -1;
  const cena = await y("#b1");
  const quadro = await y('[data-testid="quadro"]');
  const saiu = await y("#b3");
  const equipe = await y("#b5");
  // cada bloco começa abaixo do anterior
  expect(cena).toBeLessThan(quadro);
  expect(quadro).toBeLessThan(saiu);
  expect(saiu).toBeLessThan(equipe);
  // "Quadro por situação" saiu da página
  await expect(page.getByText("Quadro por situação", { exact: true })).toHaveCount(0);
});

test("TF-8 (B-10, 984 px): a cena fica em 3 colunas, sem rolar para o lado", async ({ page, start }) => {
  // 6 cartões em 3 colunas = 3 posições de x distintas (2 linhas de 3). A largura exata é a medir no build.
  const app = await start();
  await abre(page, app, { largura: 984, altura: 662 });
  const caixas = await Promise.all((await page.getByTestId("cena-factory").all()).map((c) => c.boundingBox()));
  expect(caixas.length).toBe(6);
  expect(new Set(caixas.map((b) => Math.round(b?.x ?? -1))).size).toBe(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("TF-9 (B-10, 390 px): 2 colunas de 171 × 104, sem rolar para o lado", async ({ page, start }) => {
  // 171 px é o cartão de 390 do Designer (dois por linha); "Observatory" é o nome mais largo: medido na fila com mede-texto.mjs
  const app = await start();
  await abre(page, app, { largura: 390, altura: 844 });
  const c = await cartao(page, "Loja Aurora").boundingBox();
  expect(Math.abs((c?.width ?? 0) - 171)).toBeLessThanOrEqual(2);
  expect(Math.abs((c?.height ?? 0) - 104)).toBeLessThanOrEqual(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("TF-10 (B-8): com seis cartões na coluna Concluída, depois de rolar até o quadro, pelo menos 3 ficam visíveis nela (a 1272 × 649)", async ({ page, start }) => {
  // a altura dada ao quadro é a da página (420 px); a conta de cartões usa essa altura, não a da janela.
  // Um cartão só por coluna seria a armadilha de antes: 3 é o mínimo que a folha exige.
  const app = await start();
  await abre(page, app, { quadro: (p) => quadroFalso(p, colunas({ concluida: prontas(6) })) });
  await page.getByTestId("quadro").scrollIntoViewIfNeeded();
  const visiveis = await page
    .locator('section[data-testid="coluna-concluida"]')
    .getByTestId("quadro-cartao")
    .evaluateAll((es) => es.filter((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.height > 0; }).length);
  expect(visiveis).toBeGreaterThanOrEqual(3);
});
