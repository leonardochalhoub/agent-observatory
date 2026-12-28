import { expect, test } from "./app";

test.describe.configure({ timeout: 60_000 });
expect.configure({ timeout: 15_000 });

const ABRE = async (page: import("@playwright/test").Page, url: string) => {
  await page.goto(url);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
};

const escolheIdioma = async (page: import("@playwright/test").Page, idioma: string) => {
  await page.setViewportSize({ width: 1272, height: 820 });
  await page.getByRole("radio", { name: idioma, exact: true }).click();
};

import { MAPA } from "../../src/server/linhagem";

const caminho = (tabela: string) => {
  // A captura aprovada de run escolhe parent_ext, cuja origem comprovada é sessoes.
  if (tabela === "run") return "parent_ext";
  if (tabela === "meta") return "key";
  const tab = MAPA.tabelas.find((t) => t.nome === tabela)!;
  const coluna = tab.colunas.find((c) => c.origem && MAPA.relacoes.some((r) => r.para === tabela && r.coluna === c.nome && r.de !== tabela));
  return coluna?.nome ?? tab.colunas[0]!.nome;
};

const seleciona = async (page: import("@playwright/test").Page, tabela: string, coluna: string) => {
  await page.locator('[data-testid="lineage-focus-select"]').selectOption(tabela);
  await page.getByRole("button", { name: "Lista", exact: true }).click();
  await page.getByRole("button", { name: coluna, exact: true }).click();
  await page.getByRole("button", { name: "Grafo", exact: true }).click();
  await expect(page.locator(".escolha-txt")).toContainText(coluna);
};

test("A-1/A-2/A-3: item_evento e run têm setas sem colisão; meta não tem seta e textos cabem nos cartões", async ({ page, start }) => {
  const app = await start();
  await ABRE(page, app.url("/linhagem"));
  for (const tabela of ["item_evento", "run", "meta"]) {
    const coluna = caminho(tabela);
    await seleciona(page, tabela, coluna);
    for (const [width, height] of [[1272, 820], [390, 844]] as const) {
      await page.setViewportSize({ width, height });
      for (const tema of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: tema });
        const medidas = await page.locator(".colunas-3").evaluate((grid, semSeta) => {
          const rect = (e: Element) => { const r=e.getBoundingClientRect(); return {l:r.left,t:r.top,r:r.right,b:r.bottom}; };
          const cruza = (a: ReturnType<typeof rect>, b: ReturnType<typeof rect>) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
          const edges = [...grid.querySelectorAll<HTMLElement>('[data-testid="lineage-edge"]')];
          const boxes = edges.map((edge) => {
            const svg=edge.querySelector<HTMLElement>(".seta-ic");
            const label=rect(edge.querySelector(".seta-txt")!);
            let painted=[svg ? rect(svg) : rect(edge)];
            if (svg && getComputedStyle(svg).position === "absolute") {
              const base=rect(svg);
              painted=["::before","::after"].map((pseudo) => {
                const c=getComputedStyle(svg,pseudo);
                const offset=(v:string,total:number) => {
                  if (v === "auto") return 0;
                  if (v.endsWith("px")) return Number.parseFloat(v);
                  const terms=[...v.matchAll(/([+-]?)\s*(\d+(?:\.\d+)?)\s*(px|%)/g)];
                  return terms.reduce((sum,m) => sum + (m[1] === "-" ? -1 : 1) * Number(m[2]) * (m[3] === "%" ? total/100 : 1),0);
                };
                const rw=base.r-base.l, rh=base.b-base.t;
                const width=c.width.endsWith("px") ? Number.parseFloat(c.width) : Math.max(0,rw-offset(c.left,rw)-offset(c.right,rw));
                const height=c.height.endsWith("px") ? Number.parseFloat(c.height) : Math.max(0,rh-offset(c.top,rh)-offset(c.bottom,rh));
                const left=c.left !== "auto" ? base.l+offset(c.left,rw) : base.r-offset(c.right,rw)-width;
                const top=c.top !== "auto" ? base.t+offset(c.top,rh) : base.b-offset(c.bottom,rh)-height;
                const right=c.right !== "auto" ? base.r-offset(c.right,rw) : left+width;
                const bottom=c.bottom !== "auto" ? base.b-offset(c.bottom,rh) : top+height;
                return {l:left,t:top,r:right,b:bottom};
              });
            }
            return { painted, label, pseudo: svg ? getComputedStyle(svg,"::before") : getComputedStyle(edge), cssPainted: Boolean(svg && getComputedStyle(svg).position === "absolute"), svg: svg ? rect(svg) : null };
          });
          const textFits = [...grid.querySelectorAll<HTMLElement>(".no-nome,.no-det,.selo,.rotulo,.funcao-raiz,.nome-raiz,.qtd")].every((e) => {
            const r=rect(e); const card=e.closest<HTMLElement>(".no-linha,.raiz"); return !card || (!cruza(r,{l:0,t:0,r:0,b:0}) && r.l>=card.getBoundingClientRect().left-1 && r.r<=card.getBoundingClientRect().right+1 && r.t>=card.getBoundingClientRect().top-1 && r.b<=card.getBoundingClientRect().bottom+1);
          });
          const collisionDetails = boxes.flatMap((x, i) => [
            ...x.painted.map((box, part) => ({ part: `paint-${part}`, box })),
            { part: "label", box: x.label },
          ].flatMap(({ part, box }) => [...document.querySelectorAll<HTMLElement>(".raiz,.no-linha,button,h1,h2,h3")]
            .filter((target) => cruza(box, rect(target)))
            .map((target) => ({ edge: i, part, target: `${target.tagName.toLowerCase()}${typeof target.className === "string" && target.className ? `.${target.className.trim().replace(/\s+/g, ".")}` : ""}`, box, targetBox: rect(target) }))));
          return { count: edges.length, collisions: collisionDetails.length, collisionDetails, textFits, boxes };
        }, tabela === "meta");
        await expect(page.locator(".escolha-txt"), `${tabela}: resumo confirma coluna selecionada`).toContainText(coluna);
        if (tabela === "meta") expect(medidas.count, `${tabela}: coluna sem ligação comprovada não desenha seta`).toBe(0);
        else if (tabela === "item_evento" || tabela === "run") {
          expect(medidas.count, `${tabela}: setas renderizadas`).toBeGreaterThan(0);
          expect(medidas.collisions, `${tabela} ${width}px ${tema}: caixa de seta não cruza cartão, controle ou título ${JSON.stringify(medidas.collisionDetails)}`).toBe(0);
          for (const b of medidas.boxes) {
            if (!b.cssPainted) {
              expect(b.svg!.r-b.svg!.l).toBeGreaterThan(0);
              continue;
            }
            expect(b.painted).toHaveLength(2);
            expect(b.pseudo.content).toBeTruthy();
            const shaft=b.painted[0]!;
            const head=b.painted[1]!;
            const near=(actual:number, expected:number) => expect(Math.abs(actual-expected)).toBeLessThanOrEqual(0.5);
            if (width >= 1200) {
              near(shaft.b-shaft.t,2);
              near(head.r-head.l,8);
              near(head.b-head.t,8);
              near(shaft.t-b.label.b,4);
            } else {
              near(shaft.r-shaft.l,2);
              near(head.r-head.l,8);
              near(head.b-head.t,8);
              near(b.label.l-shaft.r,7);
            }
          }
        }
        expect(medidas.textFits, `${tabela} ${width}px ${tema}: retângulos de texto dentro dos cartões`).toBe(true);
      }
    }
  }
});

test("LS-4 (B-4): pontuação de ‘O valor vem de…’ fica correta em pt, es e en a 390 e 1272 px", async ({ page, start }) => {
  const app = await start();
  await ABRE(page, app.url("/linhagem"));
  for (const idioma of ["Português (Brasil)", "Español (España)", "English (United States)"]) {
    await escolheIdioma(page, idioma);
    for (const largura of [390, 1272]) {
      await page.setViewportSize({ width: largura, height: 820 });
      const texto = await page.locator(".escolha-txt").innerText();
      expect(texto, `${idioma}, ${largura}px`).toMatch(/(?:O valor vem de|El valor viene de|The value comes from) .+\./);
      expect(texto, `${idioma}, ${largura}px: sem pontuação duplicada`).not.toMatch(/\.\./);
    }
  }
});
