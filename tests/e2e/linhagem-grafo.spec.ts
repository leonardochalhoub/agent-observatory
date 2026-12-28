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
  await page.getByRole("button", { name: "Grafo", exact: true }).click();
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
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  const focoInicial = await page.getByTestId("lineage-focus-table").getAttribute("data-table-id");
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
  await expect(page.getByTestId("lineage-focus-table")).toHaveAttribute("data-table-id", focoInicial!);
});

test("A-3: lista e nó central preservam nome e contagem de colunas", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app.url("/linhagem"));
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  for (const nome of ["run", "event", "usage", "decision", "judgment", "edge", "cost_state", "cursor", "ingest_issue", "meta", "item_evento", "mudanca_situacao"]) {
    const item = tabela(page, nome);
    const qtd = (await item.locator(".qtd").innerText()).match(/\d+/)?.[0];
    expect(qtd, nome).toBeTruthy();
    await item.click();
    await expect(page.locator(".nome-raiz")).toHaveText(nome);
    await expect(page.locator(".qtd").filter({ hasText: new RegExp(`^${qtd} colunas$`) }).last()).toBeVisible();
  }
});

test("A-6: seletor de foco 36/40 px e modos próximos ao título e ao início das ligações", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app.url("/linhagem"));
  const foco = page.getByTestId("lineage-focus-select");
  const modos = page.getByTestId("lineage-view-mode");
  await expect(foco).toBeVisible();
  await expect(modos).toBeVisible();
  const proximidade = await page.evaluate(() => {
    const h = document.querySelector("h1")!.getBoundingClientRect();
    const f = document.querySelector('[data-testid="lineage-focus-select"]')!.getBoundingClientRect();
    const m = document.querySelector('[data-testid="lineage-view-mode"]')!.getBoundingClientRect();
    const lig = document.querySelector('[data-testid="lineage-graph"]')!.getBoundingClientRect();
    return { titleGap: Math.abs(h.top - f.top), modeGap: Math.abs(f.right - m.left), graphGap: lig.top - Math.max(f.bottom, m.bottom) };
  });
  // A amostra põe título e controles na mesma faixa; toleramos até 28 px (gap do heading + margem).
  expect(proximidade.titleGap).toBeLessThanOrEqual(28);
  // A amostra reserva gap de 16 px entre controles; 24 px inclui bordas e arredondamento.
  expect(proximidade.modeGap).toBeLessThanOrEqual(24);
  // Na amostra, toolbar fica imediatamente antes do grafo; o limite 28 px cobre seu padding.
  expect(proximidade.graphGap).toBeGreaterThanOrEqual(0);
  expect(proximidade.graphGap).toBeLessThanOrEqual(28);
  for (const [width, height, alvo] of [[1272, 649, 36], [390, 844, 40]] as const) {
    await page.setViewportSize({ width, height });
    const altura = await foco.evaluate((e) => e.getBoundingClientRect().height);
    expect(Math.round(altura)).toBe(alvo);
  }
});

test("A-7: escolhe o primeiro caminho declarado com dois lados e não desenha seta para coluna sem prova", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app.url("/linhagem"));
  const caminho = MAPA.tabelas.flatMap((t) => t.colunas.flatMap((c) => {
    if (!c.origem) return [];
    const consumo = MAPA.relacoes.find((r) => r.de !== r.para && r.para === t.nome && r.coluna === c.nome);
    return consumo ? [{ tabela: t.nome, coluna: c.nome, origem: c.origem.de, destino: consumo.de, prova: c.origem.prova }] : [];
  }))[0];
  expect(caminho, "há um caminho com origem e consumo explícitos").toBeTruthy();
  const foco = caminho!.tabela;
  await expect(page.getByTestId("lineage-focus-table")).toHaveText(foco);
  await expect(page.getByTestId("lineage-graph")).toBeVisible();
  // O foco inicial deve chegar com a coluna de caminho selecionada e suas duas setas já visíveis.
  await expect(page.locator(".escolha-txt")).toContainText(caminho!.coluna);
  const setasIniciais = page.locator('[data-testid="lineage-edge"]');
  await expect(setasIniciais).toHaveCount(2);
  await expect(page.locator(`[data-testid="lineage-edge"][data-from-table="${caminho!.origem}"][data-to-table="${foco}"]`)).toHaveCount(1);
  await expect(page.locator(`[data-testid="lineage-edge"][data-from-table="${foco}"][data-to-table="${caminho!.destino}"]`)).toHaveCount(1);
  // Verifica a geometria ainda no estado inicial; desktop segue as três faixas, mobile as empilha.
  await page.setViewportSize({ width: 1272, height: 649 });
  const colunas = page.locator('[data-testid="lineage-graph-column"]');
  const pos = await colunas.evaluateAll((els) => els.map((e) => { const r=e.getBoundingClientRect(); return {left:r.left,right:r.right,top:r.top}; }));
  expect(pos).toHaveLength(3);
  expect(pos[0]!.right).toBeLessThanOrEqual(pos[1]!.left + 1);
  expect(pos[1]!.right).toBeLessThanOrEqual(pos[2]!.left + 1);
  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await colunas.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top));
  expect(mobile).toHaveLength(3);
  expect(mobile[0]).toBeLessThan(mobile[1]!);
  expect(mobile[1]).toBeLessThan(mobile[2]!);
  await page.setViewportSize({ width: 1272, height: 649 });
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await page.getByRole("button", { name: caminho!.coluna, exact: true }).click();
  await page.getByRole("button", { name: "Grafo", exact: true }).click();
  await expect(page.locator(".escolha-txt")).toContainText(caminho!.coluna);
  const arestasColuna = page.locator('[data-testid="lineage-edge"]');
  await expect(arestasColuna).toHaveCount(2);
  await expect(page.locator(`[data-testid="lineage-edge"][data-from-table="${caminho!.origem}"][data-to-table="${foco}"]`)).toHaveCount(1);
  await expect(page.locator(`[data-testid="lineage-edge"][data-from-table="${foco}"][data-to-table="${caminho!.destino}"]`)).toHaveCount(1);
  const semProva = MAPA.tabelas.flatMap((t) => t.colunas.filter((c) => !c.origem && !MAPA.relacoes.some((r) => r.de !== r.para && r.para === t.nome && r.coluna === c.nome)).map((c) => ({ tabela: t.nome, coluna: c.nome })))[0];
  expect(semProva, "o mapa tem coluna sem origem nem consumo comprovados").toBeTruthy();
  await page.locator('[data-testid="lineage-focus-select"]').selectOption(semProva!.tabela);
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await page.getByRole("button", { name: semProva!.coluna, exact: true }).click();
  await page.getByRole("button", { name: "Grafo", exact: true }).click();
  await expect(arestasColuna).toHaveCount(0);
  await expect(page.getByText(/nenhuma origem comprovada para esta coluna/i)).toBeVisible();
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await page.locator('[data-testid="lineage-focus-select"]').selectOption(foco);
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await page.getByRole("button", { name: caminho!.coluna, exact: true }).click();
  await page.getByRole("button", { name: "Grafo", exact: true }).click();
});

test("A-8: catálogo fica disponível apenas na visualização Lista", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app.url("/linhagem"));
  await expect(page.getByRole("heading", { name: "Tabelas do banco" })).toBeHidden();
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tabelas do banco" })).toBeVisible();
  await page.getByRole("button", { name: "Grafo", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Tabelas do banco" })).toBeHidden();
});

test("A-4: extremos de colunas e ligações cabem em 390x844 e 1272x649 nos três idiomas", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app.url("/linhagem"));
  await page.getByRole("button", { name: "Lista", exact: true }).click();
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
