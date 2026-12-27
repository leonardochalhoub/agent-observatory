import { expect, test } from "./app";
import { MAPA } from "../../src/server/linhagem";

test.describe.configure({ timeout: 60_000 });
expect.configure({ timeout: 15_000 });

const abrir = async (page: import("@playwright/test").Page, url: string) => {
  await page.goto(url);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
};
const tabela = (page: import("@playwright/test").Page, nome: string) =>
  page.locator("ul.tabelas button.tabela").filter({ has: page.locator(".nome", { hasText: new RegExp(`^${nome}$`) }) });

test("A-1: grafo equivale exatamente ao mapa em toda tabela e nos dois sentidos", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app.url("/linhagem"));
  const ligacoes = [
    ...MAPA.relacoes.map(({ de, coluna, para }) => ({ de, coluna, para })),
    ...MAPA.tabelas.flatMap((t) => t.colunas.flatMap((c) => c.origem ? [{ de: t.nome, coluna: c.nome, para: c.origem.de }] : [])),
  ].filter((l, i, todos) => l.de !== l.para && todos.findIndex((x) => x.de === l.de && x.coluna === l.coluna && x.para === l.para) === i);
  for (const foco of MAPA.tabelas.map((t) => t.nome)) {
    await tabela(page, foco).click();
    for (const ladoNome of ["o", "d"] as const) {
      const lado = page.locator(`[data-lado="${ladoNome}"]`);
      await lado.getByRole("button", { name: /Ver origem|Ver destino/ }).click();
      const esperadas = ligacoes.filter((l) => ladoNome === "o" ? l.de === foco : l.para === foco)
        .map((l) => `${ladoNome === "o" ? l.para : l.de}|${l.coluna}`).sort();
      const atuais = await lado.locator(`#arvore-${ladoNome} > .arvore > .no`).evaluateAll((nos) => nos.map((el) => {
        const linha = el.querySelector<HTMLElement>(":scope > .no-linha");
        const nome = linha?.querySelector<HTMLElement>(".no-nome")?.dataset.sourceId ?? linha?.querySelector<HTMLElement>(".no-nome")?.dataset.nodeId ?? "";
        const coluna = linha?.querySelector<HTMLElement>(".no-det")?.dataset.columnId ?? "";
        return `${nome}|${coluna}`;
      }));
      // A árvore pode repetir o mesmo par em ciclos; comparar conjunto exato, inclusive ausência.
      expect([...new Set(atuais)].sort(), `${foco}, lado ${ladoNome}`).toEqual([...new Set(esperadas)].sort());
      await lado.getByRole("button", { name: /Ver origem|Ver destino/ }).click();
    }
  }
});

test("A-2: escolhe coluna, troca o foco e reinicia por clique e teclado", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app.url("/linhagem"));
  const coluna = page.locator("table.colunas .botao-col").first();
  await coluna.click();
  await expect(page.locator(".escolha-txt")).not.toBeEmpty();
  await page.getByTestId("lineage-reset").click();
  await expect(page.locator(".escolha-txt")).toContainText("Escolha uma coluna");
  await tabela(page, "event").click();
  await expect(page.locator(".nome-raiz")).toHaveText("event");
  const event = page.locator('[data-testid="lineage-focus-table"][data-table-id="event"]');
  await event.click();
  await expect(event).toBeFocused();
  await expect(page.getByTestId("lineage-focus")).toContainText("event");
  await event.press("Enter");
  await expect(event).toBeFocused();
  await expect(page.getByTestId("lineage-focus")).toContainText("event");
  const inicio = page.getByTestId("lineage-home");
  await inicio.press("Enter");
  await expect(inicio).toBeFocused();
  await expect(page.getByTestId("lineage-focus")).toContainText("run");
});

test("A-3: lista e nó central preservam nome e contagem de colunas", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app.url("/linhagem"));
  for (const nome of ["run", "event", "usage", "decision", "judgment", "edge", "cost_state", "cursor", "ingest_issue", "meta", "item_evento", "mudanca_situacao"]) {
    const item = tabela(page, nome);
    const qtd = (await item.locator(".qtd").innerText()).match(/\d+/)?.[0];
    expect(qtd, nome).toBeTruthy();
    await item.click();
    await expect(page.locator(".nome-raiz")).toHaveText(nome);
    await expect(page.locator(".qtd").filter({ hasText: new RegExp(`^${qtd} colunas$`) }).last()).toBeVisible();
  }
});

test("A-4: extremos de colunas e ligações cabem em 390x844 e 1272x649 nos três idiomas", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app.url("/linhagem"));
  const idiomas = [
    { label: "Português (Brasil)", heading: "Linhagem" },
    { label: "Español (España)", heading: "Linaje" },
    { label: "English (United States)", heading: "Lineage" },
  ] as const;
  const ligacoesMapa = [
    ...MAPA.relacoes.map(({ de, coluna, para }) => ({ de, coluna, para })),
    ...MAPA.tabelas.flatMap((t) => t.colunas.flatMap((c) => c.origem ? [{ de: t.nome, coluna: c.nome, para: c.origem.de }] : [])),
  ].filter((l, i, todos) => l.de !== l.para && todos.findIndex((x) => x.de === l.de && x.coluna === l.coluna && x.para === l.para) === i);
  const idsRenderizados = await page.locator('[data-testid="lineage-focus-table"]').evaluateAll((botoes) => botoes.map((b) => (b as HTMLElement).dataset.tableId!));
  const nomesRenderizados = new Set(idsRenderizados);
  const contagensColunas = new Map<string, number>();
  for (const nome of idsRenderizados) {
    const qtd = (await tabela(page, nome).locator(".qtd").innerText()).match(/\d+/)?.[0];
    expect(qtd, `contagem de colunas ${nome}`).toBeTruthy();
    contagensColunas.set(nome, Number(qtd));
  }
  const maisColunas = [...contagensColunas].sort((a, b) => b[1] - a[1])[0]![0];
  const porLigacao = new Map([...nomesRenderizados].map((nome) => [nome, 0]));
  for (const l of ligacoesMapa) {
    if (nomesRenderizados.has(l.de)) porLigacao.set(l.de, porLigacao.get(l.de)! + 1);
    if (nomesRenderizados.has(l.para)) porLigacao.set(l.para, porLigacao.get(l.para)! + 1);
  }
  const maisLigacoes = [...porLigacao].sort((a, b) => b[1] - a[1])[0]![0];
  const extremos = [...new Set([maisColunas, maisLigacoes])];
  const abreSeFechado = async (lado: "o" | "d") => {
    const botao = page.locator(`[data-lado="${lado}"] button.expande`);
    if (await botao.getAttribute("aria-expanded") === "false") {
      await expect(botao).toBeEnabled();
      await botao.click();
    }
  };
  for (const idioma of idiomas) {
    // Repete o fluxo coberto em LN-6: desktop e rádio visível direto, sem botão intermediário.
    await page.setViewportSize({ width: 1272, height: 649 });
    if (idioma.heading !== "Linhagem") {
      await page.getByRole("radio", { name: idioma.label, exact: true }).click();
    }
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(idioma.heading);
    for (const [width, height] of [[390, 844], [1272, 649]] as const) {
      await page.setViewportSize({ width, height });
      for (const nome of extremos) {
        await tabela(page, nome).click();
        await abreSeFechado("o");
        await abreSeFechado("d");
        const medidas = await page.locator(".diagrama").evaluate((root) => {
          const linhas = [...root.querySelectorAll<HTMLElement>(".no-linha, .raiz, .cab-lado")];
          const caixas = linhas.map((e) => e.getBoundingClientRect());
          const cortes = linhas.filter((e, i) => e.scrollWidth > e.clientWidth + 1 || caixas[i]!.left < 0 || caixas[i]!.right > innerWidth + 1).length;
          let cruzamentos = 0;
          for (let i=0;i<caixas.length;i++) for (let j=i+1;j<caixas.length;j++) {
            if (linhas[i]!.contains(linhas[j]!) || linhas[j]!.contains(linhas[i]!)) continue;
            const a=caixas[i]!, b=caixas[j]!;
            if (a.width && b.width && a.height && b.height && a.left < b.right-2 && a.right > b.left+2 && a.top < b.bottom-2 && a.bottom > b.top+2) cruzamentos++;
          }
          return { cortes, cruzamentos, largura: document.documentElement.scrollWidth };
        });
        expect(medidas.cortes, `${width}px ${nome} ${idioma.label}`).toBe(0);
        expect(medidas.cruzamentos, `${width}px ${nome} ${idioma.label}`).toBe(0);
        expect(medidas.largura, `${width}px scroll ${idioma.label}`).toBeLessThanOrEqual(width);
        await abreSeFechado("o");
        await abreSeFechado("d");
      }
    }
  }
});
