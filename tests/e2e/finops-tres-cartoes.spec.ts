// F68 finops-tres-cartoes: o cartão "Por factory", o filtro Factory e a linha das fontes dos preços.
// Simula /api/finops (page.route), para não depender do servidor da parte 1. Dados inventados: Aurora, Basalto...
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, openFinops, test } from "./app";

// Contas (CSS px), escritas no contrato: miolo = janela - 2 x 17 (borda e respiro);
// filtros a 1272 (anexo B): Buscar 243, os outros 150, vão 16: 243 + 6 x 150 + 6 x 16 = 1238 = 1272 - 34.
const LONGO60 = "abcdefghij".repeat(6); // 60 letras, sem espaço: quebra com overflow-wrap
const FABRICAS: [string, string, number][] = [["aurora", "Aurora", 1200], ["basalto", "Basalto", 900], ["cedro", "Cedro", 300], ["delta", "Delta", 200], ["estuario", "Estuário", 100], ["farol", "Farol", 50], ["gavea", "Gávea", 10]];
const SEM = 3000; // "Sem factory": a maior linha, em US$
const TOTAL = 5760; // 2760 das factories + 3000 sem factory
const FONTES = [
  { empresa: "anthropic", url: "https://platform.claude.com/docs/en/about-claude/pricing", de: "2026-12-12", ate: "2026-12-22" },
  { empresa: "openai", url: "https://developers.openai.com/api/docs/pricing", de: "2026-12-12", ate: "2026-12-12" },
];
const op = (id: number, factory: string, usd: number, projeto = "loja") => ({
  id, agente: `agente-${id}`, titulo: `Tarefa ${id}`, quando: new Date(Date.UTC(2026, 11, 10, 15, 0) - id * 60_000).toISOString(), factory,
  projeto, papel: "worker", modelos: ["claude-haiku-5-5"], cobranca: "api", tokens: 1000, nanoUsd: usd * 1e9, missing: 0, calls: 2,
});
const OPS = [op(1, "aurora", 600), op(2, "aurora", 600), op(3, "basalto", 900, "horta"), op(4, "sem-factory", 300)];

/** Troca /api/finops (não o servidor): o total, o cartão por factory, as fontes e as operações. */
async function com(page: Page, muda: (body: any) => void = () => {}, ops = OPS) {
  await page.route(/\/api\/finops\?/, async (route) => {
    if (new URL(route.request().url()).searchParams.get("more") === "operacoes") return route.fulfill({ json: { rows: ops } }).catch(() => {});
    const body = await (await route.fetch()).json();
    const m = (usd: number | null) => ({ ...body.total, calls: 10, agents: 2, missing: 0, nanoUsd: usd === null ? null : usd * 1e9 });
    body.total = m(TOTAL);
    body.byFactory = [...FABRICAS.map(([key, nome, usd]) => ({ key, nome, metric: m(usd) })), { key: "sem-factory", nome: "Sem factory", metric: m(SEM) }];
    body.fontes = FONTES;
    muda(body);
    await route.fulfill({ json: body }).catch(() => {});
  });
}
/** Uma linha por li de barra: o texto e a fatia da barra sobre a trilha (em %). */
const linhas = (page: Page, id: string) =>
  page.getByTestId(id).locator("li[data-barra]").evaluateAll((l) =>
    l.map((li) => {
      const t = li.querySelector<HTMLElement>("[data-trilha]")!.getBoundingClientRect();
      const b = li.querySelector<HTMLElement>("[data-trilha] > *")?.getBoundingClientRect();
      return { texto: (li as HTMLElement).innerText.replace(/\s+/g, " ").trim(), fatia: b ? (b.width / t.width) * 100 : 0 };
    }));

test("TC-1: sete factories e Sem factory: oito linhas, da mais cara para a mais barata, Sem factory por último mesmo sendo a maior, sem Outros; a escala é a do maior valor (3000)", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  const card = page.getByTestId("finops-tabela-factory");
  await expect(card).not.toContainText("Outros");
  const l = await linhas(page, "finops-tabela-factory");
  expect(l.map((x) => x.texto.split(" ≈")[0])).toEqual(["Aurora", "Basalto", "Cedro", "Delta", "Estuário", "Farol", "Gávea", "Sem factory"]);
  // conta: valor / 3000 x 100 → 40, 30, 10, 6,67, 3,33, 1,67, 0,33 e 100 (a escala é a do maior valor, a Sem factory)
  const esperado = [1200, 900, 300, 200, 100, 50, 10, 3000].map((v) => (v / SEM) * 100);
  l.forEach((x, i) => expect(Math.abs(x.fatia - esperado[i]!), `${x.texto}: largura`).toBeLessThanOrEqual(1));
});

for (const [w, h, dsf] of [[1272, 649, 1.5], [1440, 900, 1], [984, 662, 1], [390, 844, 1]] as const) {
  for (const colorScheme of ["dark", "light"] as const) {
    test(`TC-2 (${w}, ${colorScheme}): três cartões conforme a janela, nome de 60 letras quebra sem reticências, sem rolagem lateral`, async ({ browser, start }) => {
      const app = await start();
      const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, colorScheme });
      const page = await context.newPage();
      await com(page, (b) => { b.byFactory[0].nome = LONGO60; });
      await openFinops(page, app);
      const [m, p, f] = await Promise.all(["finops-tabela-model", "finops-tabela-project", "finops-tabela-factory"].map((id) => page.getByTestId(id).boundingBox())) as any[];
      if (w >= 1200) {
        // conta: as três larguras iguais entre si (±1), e a soma delas + 2 vãos de 16 igual à largura do card de operações (±2)
        const ops = await page.getByTestId("finops-operacoes").boundingBox();
        for (const c of [m, p, f]) {
          expect(Math.abs(c.y - m.y), "mesmo topo").toBeLessThanOrEqual(1);
          expect(Math.abs(c.height - m.height), "mesma altura").toBeLessThanOrEqual(1);
          expect(Math.abs(c.width - m.width), "mesma largura").toBeLessThanOrEqual(1);
        }
        expect(Math.abs(m.width + p.width + f.width + 2 * 16 - ops!.width), "três cartões e dois vãos = largura do card de operações").toBeLessThanOrEqual(2);
        expect(f.x, "terceiro ao lado").toBeGreaterThan(p.x + p.width);
      } else if (w >= 900) {
        expect(Math.abs(m.y - p.y), "modelo e projeto no mesmo topo").toBeLessThanOrEqual(1);
        expect(f.y, "factory na linha de baixo").toBeGreaterThanOrEqual(m.y + m.height + 8);
        expect(Math.abs(f.width - (p.x + p.width - m.x)), "factory ocupa a linha inteira").toBeLessThanOrEqual(2);
      } else {
        expect(p.y, "projeto embaixo do modelo").toBeGreaterThanOrEqual(m.y + m.height + 8);
        expect(f.y, "factory embaixo do projeto").toBeGreaterThanOrEqual(p.y + p.height + 8);
      }
      const card = page.getByTestId("finops-tabela-factory");
      await expect(card, "o nome inteiro aparece").toContainText(LONGO60);
      expect(await card.evaluate((e) => [...e.querySelectorAll("*")].some((x) => getComputedStyle(x).textOverflow === "ellipsis")), "sem reticências").toBe(false);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "sem rolagem lateral").toBe(true);
      const nomes = (await linhas(page, "finops-tabela-factory")).map((x) => x.texto);
      expect(nomes.some((t) => t.startsWith("Factory ")), "a palavra Factory não sai na frente do nome").toBe(false);
      await context.close();
    });
  }
}

test("TC-3: o filtro Factory fica entre Ordem e Projeto e deixa só as operações da factory; a conta bate com a linha do cartão; Limpar filtros o limpa", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  const card = page.getByTestId("finops-operacoes");
  const filtro = card.getByRole("combobox", { name: "Factory" });
  // ordem na tela: Ordem, Factory, Projeto (x crescente, numa fileira a 1272 do teste de layout)
  const xs = await Promise.all(["Ordem", "Factory", "Projeto"].map((n) => card.getByRole("combobox", { name: n }).boundingBox()));
  expect(xs[0]!.x).toBeLessThan(xs[1]!.x);
  expect(xs[1]!.x).toBeLessThan(xs[2]!.x);
  // opções: Todas, as factories por nome e Sem factory no fim (pela ordem do nome em byFactory)
  expect(await filtro.locator("option").allTextContents()).toEqual(["Todas", "Aurora", "Basalto", "Sem factory"]);
  await filtro.selectOption({ label: "Aurora" });
  await expect(card.locator("tbody tr")).toHaveCount(2);
  // conta: 600 + 600 = US$ 1.200,00, a mesma linha Aurora do cartão (1.200,00)
  await expect(card.getByTestId("operacoes-soma")).toContainText("1.200,00");
  await card.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(filtro).toHaveValue("");
  await expect(card.locator("tbody tr")).toHaveCount(4);
});

test("TC-4: com uma factory só no período, o filtro Factory não aparece", async ({ page, start }) => {
  const app = await start();
  await com(page, (b) => { b.byFactory = [b.byFactory[0]]; }, [op(1, "aurora", 600)]);
  await openFinops(page, app);
  await expect(page.getByTestId("finops-operacoes").getByRole("combobox", { name: "Factory" })).toHaveCount(0);
});

test("TC-5: a linha das fontes sai do arquivo: links em outra aba, data por empresa, intervalo quando as datas diferem, o que não entra na conta", async ({ page, start }) => {
  const app = await start();
  await com(page);
  await openFinops(page, app);
  const linha = page.getByTestId("finops-fontes");
  await expect(linha).toContainText("Cada modelo usa a tabela da sua empresa");
  await expect(linha).toContainText("Anthropic (conferida de 12 a 22/12/2026)");
  await expect(linha).toContainText("OpenAI (conferida em 12/12/2026)");
  await expect(linha).toContainText("Antigravity");
  await expect(linha).toContainText("Grok");
  const an = linha.getByRole("link", { name: "Anthropic" });
  await expect(an).toHaveAttribute("href", FONTES[0]!.url);
  await expect(an).toHaveAttribute("target", "_blank");
  await expect(an).toHaveAttribute("rel", /noopener/);
  // logo depois da frase de hoje
  const [frase, fontes] = await Promise.all([page.getByText("Equivalente em API (estimativa)").first().boundingBox(), linha.boundingBox()]);
  expect(fontes!.y).toBeGreaterThanOrEqual(frase!.y + frase!.height - 1);
  // contraste de 4,5 para 1, nos dois temas
  for (const colorScheme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme });
    const r = await new AxeBuilder({ page }).include('[data-testid="finops-fontes"]').withRules(["color-contrast"]).analyze();
    expect(r.violations, colorScheme).toEqual([]);
  }
});

test("TC-6: trocar o arquivo de preços muda a linha sem mexer no código; sem chamada no período a linha continua", async ({ page, start }) => {
  const app = await start();
  await com(page, (b) => {
    b.fontes = [
      { empresa: "anthropic", url: "https://exemplo.invalido/precos", de: "2026-12-05", ate: "2026-12-05" },
      { empresa: "openai", url: "https://exemplo.invalido/openai", de: "2026-12-01", ate: "2026-12-03" },
    ];
    b.total = { ...b.total, calls: 0, nanoUsd: null };
    b.byFactory = [];
  });
  await openFinops(page, app);
  const linha = page.getByTestId("finops-fontes");
  await expect(linha).toContainText("Anthropic (conferida em 05/12/2026)");
  await expect(linha).toContainText("OpenAI (conferida de 01 a 03/12/2026)");
  await expect(linha.getByRole("link", { name: "OpenAI" })).toHaveAttribute("href", "https://exemplo.invalido/openai");
});

// FT-1 (R-15, A-8): um clique no valor de uma factory e um no de "Sem factory" abrem a fonte com pelo menos uma linha.
// Servidor real com factories inventadas (OBS_FACTORIES): "Factory Aurora" é o repositório f-tree das fixtures.
test("FT-1: clique no valor de uma factory e no de Sem factory abre a janela da fonte com linha", async ({ page, start }) => {
  const dir = mkdtempSync(join(tmpdir(), "obs-fabrica-"));
  const fabricas = join(dir, "factories.yaml");
  writeFileSync(fabricas, "- id: aurora\n  nome: Factory Aurora\n  resumo: Inventada.\n  repos: [f-tree]\n");
  const app = await start({ env: { OBS_FACTORIES: fabricas } });
  await openFinops(page, app);
  const card = page.getByTestId("finops-tabela-factory");
  for (const nome of ["Aurora", "Sem factory"]) {
    await card.locator("li[data-barra]", { hasText: nome }).locator("button, a").first().click();
    await expect(page.getByTestId("provenance")).toBeVisible();
    await expect(page.getByTestId("provenance").locator("li").first(), `fonte de ${nome}`).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("provenance")).toHaveCount(0);
  }
});
