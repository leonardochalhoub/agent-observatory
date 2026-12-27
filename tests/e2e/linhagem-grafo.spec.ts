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
      const atuais = await lado.locator(".arvore > .no").evaluateAll((nos) => nos.map((el) => {
        const nome = el.querySelector(":scope > .no-linha .no-nome")?.textContent?.trim() ?? "";
        const coluna = el.querySelector(":scope > .no-linha .no-det")?.textContent?.replace(/^.*pela coluna /, "").trim() ?? "";
        return `${nome}|${coluna}`;
      }));
      // A árvore pode repetir o mesmo par em ciclos; comparar conjunto exato, inclusive ausência.
      expect([...new Set(atuais)].sort(), `${foco}, lado ${ladoNome}`).toEqual([...new Set(esperadas)].sort());
      await lado.getByRole("button", { name: /Ver origem|Ver destino/ }).click();
    }
  }
});

test("A-2: coluna, foco e retorno funcionam com clique e teclado", async ({ page, start }) => {
  const app = await start();
  await abrir(page, app.url("/linhagem"));
  await page.locator("table.colunas .botao-col").first().click();
  await expect(page.locator(".escolha-txt")).not.toBeEmpty();
  await tabela(page, "event").click();
  await expect(page.locator(".nome-raiz")).toHaveText("event");
  await tabela(page, "run").focus();
  await page.keyboard.press("ArrowDown");
  await expect(tabela(page, "event")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(".nome-raiz")).toHaveText("event");
  await page.keyboard.press("Home");
  await expect(page.locator(".nome-raiz")).toHaveText("run");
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
  const extremos = ["usage", "run"];
  for (const [width, height] of [[390, 844], [1272, 649]] as const) {
    await page.setViewportSize({ width, height });
    for (const [label, heading] of [["Português (Brasil)", "Linhagem"], ["Español (España)", "Linaje"], ["English (United States)", "Lineage"]] as const) {
      if (width === 390) {
        await page.evaluate((v) => localStorage.setItem("idioma", v), label === "Português (Brasil)" ? "pt-BR" : label === "Español (España)" ? "es-ES" : "en-US");
        await page.reload();
      } else {
        await page.getByRole("button", { name: /Português|Español|English/ }).click();
        await page.getByRole("radio", { name: label, exact: true }).click();
      }
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
      for (const nome of extremos) {
        await tabela(page, nome).click();
        for (const ladoNome of ["o", "d"] as const) await page.locator(`[data-lado="${ladoNome}"]`).getByRole("button", { name: /Ver origem|Ver destino/ }).click();
        const problemas = await page.locator(".diagrama").evaluate((root) => {
          const els = [...root.querySelectorAll<HTMLElement>(".no-linha, .raiz, .cab-lado")];
          const caixas = els.map((e) => ({ e, r: e.getBoundingClientRect() }));
          const cortes = caixas.filter(({e,r}) => e.scrollWidth > e.clientWidth + 1 || r.left < 0 || r.right > innerWidth + 1).length;
          let cruzamentos = 0;
          for (let i=0;i<caixas.length;i++) for (let j=i+1;j<caixas.length;j++) {
            const a=caixas[i]!.r,b=caixas[j]!.r;
            if (a.width && b.width && a.height && b.height && a.left < b.right-2 && a.right > b.left+2 && a.top < b.bottom-2 && a.bottom > b.top+2) cruzamentos++;
          }
          return { cortes, cruzamentos, largura: document.documentElement.scrollWidth };
        });
        expect(problemas.cortes, `${width}px ${nome} ${label}`).toBe(0);
        expect(problemas.cruzamentos, `${width}px ${nome} ${label}`).toBe(0);
        expect(problemas.largura, `${width}px scroll ${label}`).toBeLessThanOrEqual(width);
      }
    }
  }
});
