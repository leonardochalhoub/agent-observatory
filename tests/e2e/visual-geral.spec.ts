// Teste transversal da linguagem visual (SPEC_FRONTEND_PAINEL_V1, seção 5). Cobre a casca da F1 nas quatro telas;
// cada tarefa seguinte soma as suas telas. F2: largura do FinOps e, por folha, contraste, foco e toque dos blocos listados em COBERTURA.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "@playwright/test";
import { expect, REPO, test } from "./app";

test.describe.configure({ mode: "parallel" });

const TELAS = (id: number) => [["Dashboard", "/"], ["Tarefas", "/tarefas"], ["Execuções", "/execucoes"], ["execução", `/?run=${id}`], ["FinOps", "/finops"], ["Ingestão", "/ingestao"]] as const;
const COMBOS = [[1440, "light"], [1440, "dark"], [390, "light"], [390, "dark"]] as const;

async function cada(browser: Browser, app: any, fn: (page: Page, rotulo: string, tela: string, w: number) => Promise<void>) {
  for (const [w, scheme] of COMBOS) {
    const context = await browser.newContext({ colorScheme: scheme, viewport: { width: w, height: 900 } });
    const page = await context.newPage();
    for (const [tela, path] of TELAS(app.runId("sup-main"))) {
      await page.goto(app.url(path));
      await expect(page.locator("header.top")).toBeVisible();
      await fn(page, `${tela} ${w} ${scheme}`, tela, w);
    }
    await context.close();
  }
}

// blocos de cada tela cobertos por contraste (V7), foco (V8) e toque (V9); cada folha da F2 soma os seus
const COBERTURA: Record<string, string[]> = { Dashboard: ['[data-testid="indicadores"]', '[data-testid="quadro"]'], Tarefas: ['[data-testid="tarefa-filtros"]', '[data-testid="tarefa-lista"]'], "execução": ['[data-testid="run-cabecalho"]'], "Execuções": ['[data-testid="run-filtros"]', '[data-testid="run-list"]'], FinOps: ['[data-testid="finops-filtros"]', '[data-testid="finops-kpis"]', '[data-testid^="finops-grafico-"]', '[data-testid^="finops-tabela-"]'], "Ingestão": ['[data-testid="fontes-situacao"]', '[data-testid="fontes-lista"]'] };
const CONTROLES = "button:not(.num), input, select, summary, a[href]";

const luz = (c: string) => {
  const [r, g, b] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const razao = (a: string, b: string) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test("V1: a fonte computada é Geist e o corpo tem 14 px ou mais, nas quatro telas", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r) => {
    const s = await page.evaluate(() => ({ f: getComputedStyle(document.body).fontFamily, px: parseFloat(getComputedStyle(document.body).fontSize), h: getComputedStyle(document.querySelector("header.top .marca-nome")!).fontFamily }));
    expect(s.f, r).toMatch(/geist/i);
    expect(s.h, r).toMatch(/geist/i);
    expect(s.px, r).toBeGreaterThanOrEqual(14);
  });
});

test("V2: axe color-contrast com 0 violações na casca, nas quatro telas, dois tamanhos e dois temas", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r) => {
    const { violations, passes } = await new AxeBuilder({ page }).include("header.top").withRules(["color-contrast"]).analyze();
    expect(passes.length + violations.length, `${r}: axe avaliou texto`).toBeGreaterThan(0);
    expect(violations.flatMap((v) => v.nodes.map((n) => n.html)), r).toEqual([]);
  });
});

test("V3: foco visível nas abas e no Tema, com anel de 2 px e contraste de 3:1 contra a barra", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r, tela, w) => {
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    const barra = await page.evaluate(() => getComputedStyle(document.querySelector("header.top")!).backgroundColor);
    for (const nome of ["Telescópio", "FactoryOps Dashboard", "Agile", "Factories", "Tarefas", "Execuções", "Traces", "FinOps", "Tokenomics", "Mais páginas: Desempenho, Ingestão, Agentes, Bots, Tipos de Tarefas, Linhagem e Vigia, Teste Simples", "Português (Brasil)", "Modo escuro"]) {
      await page.keyboard.press("Tab");
      // o interruptor de tema desenha o anel no trilho, que é a forma que se vê (F28, SB-3)
      const o = await page.evaluate(() => { const e = document.activeElement!; const mais = e.classList.contains("mais"); const s = getComputedStyle(mais ? e.querySelector(".pontos")! : (e.querySelector(".tema-trilho") ?? e), mais ? "::before" : undefined); return { nome: mais ? e.getAttribute("aria-label") : e.textContent || e.getAttribute("aria-label"), w: parseFloat(s.outlineWidth), st: s.outlineStyle, c: s.outlineColor }; });
      // no recorte de uma factory, tarefa ou execução a aba leva junto quantos itens a lista tem ("Execuções 25")
      // em Desempenho e Ingestão o botão já diz a página antes do nome (aria-label "<Página>. Mais páginas: …")
      const esperado = nome.startsWith("Mais") && (tela === "Desempenho" || tela === "Ingestão") ? `${tela}. ${nome}` : nome;
      expect(o.nome!.replace(/\s?\d[\d.]*$/, ""), `${r} ${nome}`).toBe(esperado);
      expect(o.st, `${r} ${nome}`).toBe("solid");
      expect(o.w, `${r} ${nome}`).toBeGreaterThanOrEqual(2);
      expect(razao(o.c, barra), `${r} ${nome}`).toBeGreaterThanOrEqual(3);
    }
  });
});

test("V4: movimento none na casca (nenhum animation-name nem transition-duration diferente de none e 0), menos os pinos e a seta dos dois controles da barra (F28, SB-2) e as peças do logo (F59)", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r) => {
    const mexe = await page.evaluate(() => [...document.querySelectorAll("header.top, header.top *:not(.tema-pino, .idioma-pino, .idioma-seta, .marca *), [data-testid=shell] > main")].filter((e) => {
      const s = getComputedStyle(e);
      return s.animationName !== "none" || s.transitionDuration.split(",").some((d) => parseFloat(d) > 0);
    }).map((e) => e.tagName));
    expect(mexe, r).toEqual([]);
  });
});

test("V5: nenhuma cor fixa fora de globals.css em src/components e src/app", async () => {
  const arquivos: string[] = [];
  const anda = (d: string) => readdirSync(d).forEach((n) => {
    const p = join(d, n);
    if (statSync(p).isDirectory()) anda(p);
    else if (/\.(tsx?|jsx?)$/.test(n)) arquivos.push(p);
  });
  anda(join(REPO, "src/components"));
  anda(join(REPO, "src/app"));
  const fixa = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/;
  // "rgba(0, 0, 0, 0)" entre aspas é o que o navegador responde quando não há fundo: compara, não pinta
  const semFundo = /"rgba\(0, 0, 0, 0\)"/g;
  const achados = arquivos.flatMap((f) => readFileSync(f, "utf8").split("\n").map((l, i) => [f.slice(REPO.length), i + 1, l] as const).filter(([, , l]) => fixa.test(l.replace(semFundo, ""))).map(([a, i]) => `${a}:${i}`));
  expect(achados).toEqual([]);
});

test("V6: a casca não rola na horizontal em Execuções, FinOps (com projeto de nome longo) e Ingestão; texto da casca com 12 px ou mais", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r, tela) => {
    if (tela === "FinOps") {
      // um nome de projeto longo (o select estourava a largura: scrollWidth 1545 a 1440 px)
      await expect(page.getByTestId("finops-project")).toBeVisible();
      await page.evaluate(() => {
        const o = document.createElement("option");
        o.value = "projeto-longo";
        o.textContent = "projeto-com-nome-muito-longo-".repeat(8);
        document.querySelector("[data-testid=finops-project]")!.appendChild(o);
      });
    }
    if (tela !== "execução") expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), r).toBe(true);
    const pequeno = await page.evaluate(() => [...document.querySelectorAll("header.top, header.top *")].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.tagName));
    expect(pequeno, r).toEqual([]);
  });
});

const blocos = (tela: string) => COBERTURA[tela] ?? [];

test("V7: axe color-contrast com 0 violações nos blocos cobertos de FinOps e Ingestão", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r, tela) => {
    for (const bloco of blocos(tela)) {
      await expect(page.locator(bloco).first()).toBeVisible();
      const { violations, passes } = await new AxeBuilder({ page }).include(bloco).withRules(["color-contrast"]).analyze();
      expect(passes.length + violations.length, `${r} ${bloco}: axe avaliou texto`).toBeGreaterThan(0);
      expect(violations.flatMap((v) => v.nodes.map((n) => n.html)), `${r} ${bloco}`).toEqual([]);
    }
  });
});

test("V8: todo controle dos blocos cobertos mostra anel de foco sólido de 2 px ou mais, com 3:1 contra o fundo", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r, tela) => {
    let total = 0;
    for (const bloco of blocos(tela)) {
      await expect(page.locator(bloco).first()).toBeVisible();
      await page.keyboard.press("Tab"); // o foco por script só mostra o anel depois de uma tecla
      const achados = await page.evaluate(([b, sel]) => {
        const fundo = (e: Element | null): string => {
          for (; e; e = e.parentElement) {
            const c = getComputedStyle(e).backgroundColor;
            if (!/rgba\(.*, 0\)|transparent/.test(c)) return c;
          }
          return "rgb(255, 255, 255)";
        };
        return [...document.querySelectorAll(`${b} :is(${sel})`)].filter((e) => (e as HTMLElement).checkVisibility()).map((e) => {
          (e as HTMLElement).focus();
          // F6b lista-densa: o anel do título da lista vai na linha inteira (o link se estica sobre ela)
          const s = getComputedStyle(e.matches('.run-nome') ? e.closest('.run-item') ?? e : e);
          return { id: e.outerHTML.slice(0, 60), st: s.outlineStyle, w: parseFloat(s.outlineWidth), c: s.outlineColor, bg: fundo(e.parentElement) };
        });
      }, [bloco, CONTROLES] as const);
      total += achados.length;
      for (const a of achados) {
        expect(a.st, `${r} ${a.id}`).toBe("solid");
        expect(a.w, `${r} ${a.id}`).toBeGreaterThanOrEqual(2);
        expect(razao(a.c, a.bg), `${r} ${a.id}`).toBeGreaterThanOrEqual(3);
      }
    }
    if (tela === "FinOps") expect(total, `${r}: há controles`).toBeGreaterThan(0);
  });
});

test("V9: alvos de toque dos blocos cobertos têm 44 x 44 px a 390 e 24 x 24 px a 1440 (a procedência `.num` fica fora: é texto de dado)", async ({ browser, start }) => {
  const app = await start();
  await cada(browser, app, async (page, r, tela, w) => {
    for (const bloco of blocos(tela)) {
      await expect(page.locator(bloco).first()).toBeVisible();
      const piso = w === 390 ? 44 : 24;
      const pequenos = await page.evaluate(([bloco, seletor, piso]) => {
        return [...document.querySelectorAll<HTMLElement>(`${bloco} :is(${seletor})`)]
          .filter((elemento) => elemento.checkVisibility())
          .flatMap((elemento) => {
            const { top, bottom, left, width, height } = elemento.getBoundingClientRect();
            let alturaDoAlvo = height;
            if (piso === 44 && elemento.matches(".ao-vivo > button")) {
              // A pílula visível tem 32 px. O pseudo-elemento acrescenta 6 px acima e 6 px abaixo.
              const extensao = getComputedStyle(elemento, "::before");
              const acima = -parseFloat(extensao.top);
              const abaixo = -parseFloat(extensao.bottom);
              const x = left + width / 2;
              if (extensao.content !== "none" && acima > 0 && abaixo > 0 &&
                  [top - acima + 0.5, bottom + abaixo - 0.5].every((y) => document.elementFromPoint(x, y)?.closest(".ao-vivo > button") === elemento)) {
                alturaDoAlvo += acima + abaixo;
              }
            }
            if (elemento.matches('.indicador a.abre')) {
              // O pseudo-elemento do link cobre o cartão; o controle de procedência tem sua própria área.
              const antes = getComputedStyle(elemento, "::after");
              const cartao = elemento.closest(".indicador");
              const caixa = cartao?.getBoundingClientRect();
              if (antes.content !== "none" && caixa && caixa.width >= piso && caixa.height >= piso) {
                const pontos = [-1, 1].flatMap(dx => [-1, 1].map(dy => [
                  caixa.left + caixa.width / 2 + dx * (piso / 2 - 0.5),
                  caixa.top + caixa.height / 2 + dy * (piso / 2 - 0.5),
                ]));
                if (pontos.every(([x, y]) => document.elementFromPoint(x!, y!)?.closest("a.abre") === elemento)) return [];
              }
            }
            if (width >= piso - 0.5 && alturaDoAlvo >= piso - 0.5) return [];
            return [`${elemento.outerHTML.slice(0, 60)} ${Math.round(width)}x${Math.round(alturaDoAlvo)}`];
          });
      }, [bloco, CONTROLES, piso] as const);
      expect(pequenos, `${r} ${bloco}`).toEqual([]);
    }
  });
});
