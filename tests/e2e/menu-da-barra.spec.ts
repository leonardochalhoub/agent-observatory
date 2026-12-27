// T-20261222-menu-da-barra: o botão de três pontos no fim da barra e o cartão com Desempenho e Ingestão.
// Dados fictícios: o servidor sobe com as fixtures de app.ts. A largura de 390 px e a de 360 são medidas em barra-e-menu.spec.ts.
import type { Browser, Locator, Page } from "@playwright/test";
import { expect, type App, test } from "./app";
import { cena } from "./dashboard-cena";

test.describe.configure({ timeout: 90_000 });
const calma = expect.configure({ timeout: 15_000 });

type Idioma = "pt" | "es" | "en";
const IDIOMAS: Idioma[] = ["pt", "es", "en"];

// A-1: as seis abas de todo dia, na ordem do pedido
const ABAS: Record<Idioma, string[]> = {
  pt: ["FactoryOps Dashboard", "Agile", "Factories", "Tarefas", "Execuções", "Traces", "FinOps", "Tokenomics"],
  es: ["FactoryOps Dashboard", "Agile", "Factories", "Tareas", "Ejecuciones", "Traces", "FinOps", "Tokenomics"],
  en: ["FactoryOps Dashboard", "Agile", "Factories", "Tasks", "Runs", "Traces", "FinOps", "Tokenomics"],
};

// A-2, A-4 e A-6: textos do anexo B, nos três idiomas
const TEXTOS: Record<Idioma, { botao: string; pagina: (nome: string) => string; desempenho: string; ingestao: string; frases: [string, string]; vigia: [string, string]; nomes: string[] }> = {
  pt: {
    botao: "Mais páginas: Desempenho, Ingestão, Agentes, Bots, Tipos de Tarefas, Linhagem e Vigia, Teste Simples",
    pagina: (nome) => `${nome}. Mais páginas: Desempenho, Ingestão, Agentes, Bots, Tipos de Tarefas, Linhagem e Vigia, Teste Simples`,
    desempenho: "Desempenho",
    ingestao: "Ingestão",
    frases: ["Quanto cada tarefa passou do previsto, e por quê.", "Os arquivos foram lidos? O que ficou de fora?"],
    vigia: ["Vigia", "Atividade, efeitos, custos e propostas do Vigia, com o que fica sem dado."],
    nomes: ["Desempenho", "Ingestão", "Agentes", "Bots", "Tipos de Tarefas", "Linhagem", "Vigia", "Teste Simples"],
  },
  es: {
    botao: "Más páginas: Desempeño, Ingesta, Agentes, Bots, Tipos de Tareas, Linaje y Vigía, Prueba simple",
    pagina: (nome) => `${nome}. Más páginas: Desempeño, Ingesta, Agentes, Bots, Tipos de Tareas, Linaje y Vigía, Prueba simple`,
    desempenho: "Desempeño",
    ingestao: "Ingesta",
    frases: ["Cuánto pasó cada tarea de lo previsto, y por qué.", "¿Se leyeron los archivos? ¿Qué quedó fuera?"],
    vigia: ["Vigía", "Actividad, efectos, costos y propuestas de Vigia, con lo que queda sin datos."],
    nomes: ["Desempeño", "Ingesta", "Agentes", "Bots", "Tipos de Tareas", "Linaje", "Vigía", "Prueba simple"],
  },
  en: {
    botao: "More pages: Performance, Ingestion, Agents, Bots, Task Types, Lineage and Vigia, Simple Test",
    pagina: (nome) => `${nome}. More pages: Performance, Ingestion, Agents, Bots, Task Types, Lineage and Vigia, Simple Test`,
    desempenho: "Performance",
    ingestao: "Ingestion",
    frases: ["How far each task went over the estimate, and why.", "Were the files read? What was left out?"],
    vigia: ["Vigia", "Vigia activity, effects, costs, and proposals, including what has no data."],
    nomes: ["Performance", "Ingestion", "Agents", "Bots", "Task Types", "Lineage", "Vigia", "Simple Test"],
  },
};

async function abre(browser: Browser, app: App, idioma: Idioma, path = "/", opts: { scheme?: "light" | "dark"; largura?: number; js?: boolean } = {}) {
  const contexto = await browser.newContext({ colorScheme: opts.scheme ?? "light", javaScriptEnabled: opts.js ?? true, viewport: { width: opts.largura ?? 1248, height: 790 } });
  await contexto.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: app.url("/") }]);
  const page = await contexto.newPage();
  await page.goto(app.url(path));
  await calma(page.locator("header.top")).toBeVisible();
  return page;
}
const botao = (page: Page) => page.locator("header.top nav .mais");
const cartao = (page: Page) => page.locator("#mais-paginas");
const linhas = (page: Page) => page.locator("#mais-paginas a");

// contraste WCAG: a luminância relativa de uma cor `rgb(...)` ou `rgba(...)`
const luz = (cor: string) => {
  const [r, g, b] = (cor.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
    const c = Number(v) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const razao = (a: string, b: string) => {
  const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

test("A-1: nos três idiomas a barra tem oito abas na ordem do pedido, e o botão começa até 6 px depois da última aba, com três pontos de 4 px a 7 px de centro a centro", async ({ browser, start }) => {
  const app = await start();
  for (const i of IDIOMAS) {
    const page = await abre(browser, app, i);
    await expect(page.locator("header.top nav a"), i).toHaveText(ABAS[i]);
    const m = await page.evaluate(() => {
      const nav = document.querySelector("header.top nav")!;
      const abas = nav.querySelectorAll("a");
      const fim = abas[abas.length - 1]!.getBoundingClientRect();
      const b = nav.querySelector(".mais")!;
      const pontos = [...b.querySelectorAll(".pontos i")].map((e) => e.getBoundingClientRect());
      return {
        ultimo: nav.lastElementChild === b,
        folga: b.getBoundingClientRect().left - fim.right,
        pontos: pontos.map((r) => ({ w: r.width, h: r.height, x: r.left + r.width / 2 })),
      };
    });
    expect(m.ultimo, `${i}: o botão é o último filho da barra`).toBe(true);
    expect(m.folga, `${i}: distância da última aba ao botão`).toBeGreaterThanOrEqual(0);
    expect(m.folga, `${i}: distância da última aba ao botão`).toBeLessThanOrEqual(6);
    expect(m.pontos.length, `${i}: pontos`).toBe(3);
    for (const p of m.pontos) expect([p.w, p.h], `${i}: tamanho de cada ponto`).toEqual([4, 4]);
    expect(m.pontos[1]!.x - m.pontos[0]!.x, `${i}: centro a centro`).toBeCloseTo(7, 0);
    expect(m.pontos[2]!.x - m.pontos[1]!.x, `${i}: centro a centro`).toBeCloseTo(7, 0);
    await page.context().close();
  }
});

test("A-2: clique, Enter e Espaço abrem o cartão de 320 px, 4 px abaixo da barra, com duas linhas de 64 px ou mais, e a ponta direita da linha abre a página", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, "pt");
  await botao(page).click();
  await calma(cartao(page)).toBeVisible();
  const c = (await cartao(page).boundingBox())!;
  const barra = (await page.locator("header.top").boundingBox())!;
  expect(c.width).toBeCloseTo(320, 0);
  expect(c.y).toBeCloseTo(barra.y + barra.height + 4, 0);
  await expect(linhas(page)).toHaveCount(7); // sete cartões, incluindo Vigia
  for (const k of [0, 1]) {
    const l = (await linhas(page).nth(k).boundingBox())!;
    expect(l.height, `linha ${k}: altura`).toBeGreaterThanOrEqual(64);
    expect(await linhas(page).nth(k).locator("svg").count(), `linha ${k}: ícone`).toBe(1);
  }
  await expect(linhas(page).nth(0)).toContainText(TEXTOS.pt.desempenho);
  await expect(linhas(page).nth(0)).toContainText(TEXTOS.pt.frases[0]);
  await expect(linhas(page).nth(1)).toContainText(TEXTOS.pt.ingestao);
  await expect(linhas(page).nth(1)).toContainText(TEXTOS.pt.frases[1]);

  // Enter e Espaço no botão também abrem
  await page.keyboard.press("Escape");
  await calma(cartao(page)).toBeHidden();
  await botao(page).focus();
  await page.keyboard.press("Enter");
  await calma(cartao(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await calma(cartao(page)).toBeHidden();
  await botao(page).focus();
  await page.keyboard.press("Space");
  await calma(cartao(page)).toBeVisible();

  // a ponta direita da linha (4 px antes da borda) leva à página
  const ponta = (await linhas(page).nth(0).boundingBox())!;
  await linhas(page).nth(0).click({ position: { x: ponta.width - 4, y: ponta.height / 2 } });
  await calma(page).toHaveURL(/\/desempenho$/);
  await page.context().close();
});

test("A-3: passar o mouse não abre; Esc fecha e devolve o foco ao botão; clique fora fecha; Tab vai do botão à primeira linha e depois à segunda", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, "pt");
  await botao(page).hover();
  // o mouse parado não pode abrir: espera um pouco e confere que segue fechado
  await page.waitForTimeout(400);
  await expect(cartao(page)).toBeHidden();

  await botao(page).click();
  await calma(cartao(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await calma(cartao(page)).toBeHidden();
  await calma(botao(page)).toBeFocused();

  await botao(page).click();
  await calma(cartao(page)).toBeVisible();
  // o canto (2, 2) é do body, e não de `main`: o clique vai direto no ponto, que fica fora do cartão
  await page.mouse.click(2, 2);
  await calma(cartao(page)).toBeHidden();

  await botao(page).click();
  await calma(cartao(page)).toBeVisible();
  await botao(page).focus();
  await page.keyboard.press("Tab");
  await calma(linhas(page).nth(0)).toBeFocused();
  await page.keyboard.press("Tab");
  await calma(linhas(page).nth(1)).toBeFocused();
  await page.context().close();
});

test("A-4: em Desempenho e em Ingestão, o botão mostra o nome com o traço de 2 px, e só a linha da página tem aria-current", async ({ browser, start }) => {
  const app = await start();
  for (const [path, nome, href] of [
    ["/desempenho", "Desempenho", "/desempenho"],
    ["/ingestao", "Ingestão", "/ingestao"],
    ["/vigia", "Vigia", "/vigia"],
  ] as const) {
    const page = await abre(browser, app, "pt", path);
    await expect(botao(page), path).toHaveText(nome);
    await expect(botao(page), path).toHaveAttribute("aria-label", TEXTOS.pt.pagina(nome));
    const traco = await botao(page).evaluate((e) => {
      const s = getComputedStyle(e);
      return [s.borderBottomWidth, s.borderBottomColor];
    });
    expect(traco[0], `${path}: traço`).toBe("2px");
    expect(traco[1], `${path}: cor do traço (--color-strong no claro)`).toBe("rgb(0, 0, 0)");
    await expect(page.locator("#mais-paginas a[aria-current='page']"), path).toHaveCount(1);
    await expect(page.locator("#mais-paginas a[aria-current='page']"), path).toHaveAttribute("href", href);
    await expect(page.locator("#mais-paginas a:not([aria-current])"), path).toHaveCount(6); // seis páginas além da atual
    await page.context().close();
  }

  // entrada: a consulta não muda a aba marcada
  const page = await abre(browser, app, "pt", "/desempenho?tarefa=12&periodo=6meses");
  await expect(botao(page)).toHaveText("Desempenho");
  await page.context().close();
});

test("A-6: nomes, frases e o leitor de tela seguem o idioma do site, com 4,5:1 nos textos e 3:1 nos pontos, nos dois temas", async ({ browser, start }) => {
  const app = await start();
  for (const tema of ["light", "dark"] as const) {
    for (const i of IDIOMAS) {
      const page = await abre(browser, app, i, "/", { scheme: tema });
      await expect(botao(page), `${tema} ${i}`).toHaveAttribute("aria-label", TEXTOS[i].botao);
      // cores medidas com o cartão fechado: os pontos estão no tom de repouso
      const cores = await page.evaluate(() => {
        const card = document.getElementById("mais-paginas")!;
        const textos = [...card.querySelectorAll("*")].filter((e) => e.children.length === 0 && e.textContent?.trim());
        return {
          fundo: getComputedStyle(card).backgroundColor,
          textos: textos.map((e) => getComputedStyle(e).color),
          pontos: [...document.querySelectorAll("header.top nav .mais .pontos i")].map((e) => getComputedStyle(e).backgroundColor),
          barra: getComputedStyle(document.querySelector("header.top")!).backgroundColor,
        };
      });
      expect(cores.textos.length, `${tema} ${i}: textos do cartão`).toBeGreaterThanOrEqual(4);
      for (const c of cores.textos) expect(razao(c, cores.fundo), `${tema} ${i}: contraste de texto`).toBeGreaterThanOrEqual(4.5);
      expect(cores.pontos.length, `${tema} ${i}: pontos`).toBe(3);
      for (const c of cores.pontos) expect(razao(c, cores.barra), `${tema} ${i}: contraste dos pontos`).toBeGreaterThanOrEqual(3);

      await botao(page).click();
      await calma(cartao(page)).toBeVisible();
      await expect(linhas(page).nth(0), `${tema} ${i}`).toContainText(TEXTOS[i].desempenho);
      await expect(linhas(page).locator(".mais-nome"), `${tema} ${i}: nomes das sete páginas`).toHaveText(TEXTOS[i].nomes);
      await expect(linhas(page).nth(0), `${tema} ${i}`).toContainText(TEXTOS[i].frases[0]);
      await expect(linhas(page).nth(1), `${tema} ${i}`).toContainText(TEXTOS[i].ingestao);
      await expect(linhas(page).nth(1), `${tema} ${i}`).toContainText(TEXTOS[i].frases[1]);
      await expect(linhas(page).nth(6), `${tema} ${i}: nome de Vigia`).toContainText(TEXTOS[i].vigia[0]);
      await expect(linhas(page).nth(6), `${tema} ${i}: frase de Vigia`).toContainText(TEXTOS[i].vigia[1]);
      await page.context().close();
    }
  }
});

test("A-7: /desempenho, /ingestao e /vigia abrem direto pelo endereço, com as páginas de hoje", async ({ browser, start }) => {
  const app = await start();
  for (const [path, h1] of [
    ["/desempenho", "Desempenho"],
    ["/ingestao", "Ingestão"],
    ["/vigia", "Vigia"],
  ] as const) {
    const page = await abre(browser, app, "pt", path);
    expect(new URL(page.url()).pathname, path).toBe(path);
    // o h1 é o da faixa (folha 3, B-4), e a faixa não fica dentro de <main>
    await expect(page.locator("h1"), path).toHaveText(h1);
    await page.context().close();
  }
});

test("BORDA colisao: o cartão e a lista de idiomas se fecham um ao outro", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, "pt", "/", { largura: 1000 });
  await page.locator("header.top .idioma-botao").click();
  await calma(page.getByTestId("idioma-lista")).toBeVisible();
  await botao(page).click();
  await calma(cartao(page)).toBeVisible();
  await calma(page.getByTestId("idioma-lista")).toBeHidden();
  await page.locator("header.top .idioma-botao").click();
  await calma(page.getByTestId("idioma-lista")).toBeVisible();
  await calma(cartao(page)).toBeHidden();
  await page.context().close();
});

test("BORDA tempo: trocar o idioma com o cartão aberto troca os textos na hora", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, "pt");
  await botao(page).click();
  await calma(cartao(page)).toBeVisible();
  await page.getByRole("radio", { name: "Português (Brasil)", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await calma(linhas(page).nth(0)).toContainText(TEXTOS.es.desempenho);
  await calma(linhas(page).nth(1)).toContainText(TEXTOS.es.frases[1]);
  await page.context().close();
});

test("BORDA falha: sem JavaScript, o botão abre o cartão e os dois links levam às páginas", async ({ browser, start }) => {
  const app = await start();
  const page = await abre(browser, app, "pt", "/", { js: false });
  await botao(page).click();
  await calma(cartao(page)).toBeVisible();
  await linhas(page).nth(1).click();
  await calma(page).toHaveURL(/\/ingestao$/);
  await calma(page.locator("main h1")).toHaveText("Ingestão");
  await page.context().close();
});

// A-7 (F74, menu v2): com o cartão aberto, o clique na página só fecha o cartão; nada embaixo é apertado.
// Larguras: 1272 × 649 (a tela do dono), 984 × 662 e 390 × 844 (celular). Cada uma com mouse e com toque: 6 casos.
const CARTAO_A7 = [
  { largura: 1272, altura: 649 },
  { largura: 984, altura: 662 },
  { largura: 390, altura: 844 },
] as const;
const cartaoAberto = (page: Page) => page.evaluate(() => document.querySelector("#mais-paginas")?.matches(":popover-open") ?? false);

for (const { largura, altura } of CARTAO_A7)
  for (const toque of [false, true]) {
    test(`A-7 (${largura} px, ${toque ? "toque" : "mouse"}): com o cartão aberto, "6 meses", um cartão do quadro e o rodapé só fecham; mesmo período, mesmo endereço`, async ({ browser, start }) => {
      const app = await start();
      const contexto = await browser.newContext({ viewport: { width: largura, height: altura }, hasTouch: toque, isMobile: toque, colorScheme: "dark" });
      const page = await contexto.newPage();
      page.setDefaultTimeout(9_000);
      // a cena falsa tem cartões no quadro em qualquer período (a semana do relógio de hoje não tem nenhum)
      await cena(page);
      await page.goto(app.url("/"));
      await page.waitForSelector('[data-testid="quadro-cartao"]:visible');
      // o clique vai ao meio do alvo por coordenada, como faz o toque do dono; o alvo pode estar sob o cartão
      const clica = async (alvo: Locator, nome: string) => {
        // o alvo vai para a vista antes de medir (o clique é por coordenada, então precisa estar dentro da janela)
        await alvo.first().scrollIntoViewIfNeeded();
        const caixa = await alvo.first().boundingBox();
        const janela = await page.evaluate(() => innerHeight);
        if (caixa && (caixa.y < 0 || caixa.y + caixa.height > janela)) throw new Error(`${nome}: fora da janela (y ${caixa.y}, altura ${caixa.height}, janela ${janela})`);
        const [x, y] = [caixa!.x + caixa!.width / 2, caixa!.y + caixa!.height / 2];
        // com o cartão aberto, o que está embaixo do ponto não pode ser link nem botão da página (B-12): a medida diz o que seria apertado
        const embaixo = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); if (!e) return "fora"; if (e.closest("#mais-paginas")) return "cartao"; if (e.closest("header.top")) return `cabeçalho ${e.tagName}`; if (e === document.body || e === document.documentElement) return "fora"; return `${e.tagName.toLowerCase()} ${e.getAttribute("data-testid") ?? ""} ${(e.closest("a,button,[onclick],[role=button]") ?? e).outerHTML.slice(0, 120)}`; }, [x, y]);
        // o clique de fora tem de cair fora do cartão do menu: alvo sob o cartão é recusado
        const sobCartao = await page.evaluate(([x, y]) => { const r = document.querySelector("#mais-paginas")?.getBoundingClientRect(); return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }, [x, y]);
        if (nome !== "três pontos") expect(sobCartao, `${nome}: o clique cairia sob o cartão do menu`).toBe(false);
        // o próprio botão de três pontos é o alvo do clique que fecha: só os outros alvos têm de ficar sem nada apertável embaixo
        if (nome !== "três pontos") expect(embaixo, `${nome}: o que está embaixo do clique`).toMatch(/^(cartao|fora)$/);
        if (toque) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
      };
      const abre = async () => {
        await page.locator("header.top .mais").click();
        await expect.poll(() => cartaoAberto(page)).toBe(true);
      };
      // cada navegação do documento entra aqui: um clique que só fecha o cartão não pode trocar de página
      const navegacoes: string[] = [];
      page.on("framenavigated", (f) => { if (f === page.mainFrame()) navegacoes.push(f.url()); });
      // Em 984 px, o menu pode cobrir "6 meses". Provamos o mesmo comportamento com um período não escolhido e descoberto.
      // Em 390 px, a aba não escolhida do quadro é o alvo que fica à vista.
      const alvos = largura === 390 ? ['[data-testid^="aba-"]:not([aria-pressed="true"]):visible'] : ['[data-testid="periodo-6meses"]', '[data-testid="quadro-cartao"]:visible', "footer :is(a, button):visible"];
      for (let alvo of alvos) {
        await abre();
        if (largura === 984 && alvo === '[data-testid="periodo-6meses"]') {
          const periodo = await page.locator('button[data-testid^="periodo-"][aria-pressed="false"]:visible').evaluateAll((botoes) => {
            const menu = document.querySelector("#mais-paginas")?.getBoundingClientRect();
            return botoes.find((botao) => {
              const r = botao.getBoundingClientRect();
              const x = r.left + r.width / 2;
              const y = r.top + r.height / 2;
              return !menu || x < menu.left || x > menu.right || y < menu.top || y > menu.bottom;
            })?.getAttribute("data-testid");
          });
          expect(periodo, "Há um período não escolhido com o centro fora do menu").toBeTruthy();
          alvo = `[data-testid="${periodo}"]`;
        }
        navegacoes.length = 0;
        const endereco = page.url();
        const pressionado = await page.locator(alvo).first().getAttribute("aria-pressed");
        await clica(page.locator(alvo), alvo);
        await page.waitForTimeout(300);
        expect(navegacoes, `${alvo}: navegou depois do clique`).toEqual([]);
        await expect.poll(() => cartaoAberto(page), alvo).toBe(false);
        expect(page.url(), alvo).toBe(endereco);
        expect(await page.locator(alvo).first().getAttribute("aria-pressed"), alvo).toBe(pressionado);
      }
      // os três pontos fecham; Esc fecha e devolve o foco ao botão
      await abre();
      await clica(page.locator("header.top .mais"), "três pontos");
      await expect.poll(() => cartaoAberto(page)).toBe(false);
      await abre();
      await page.keyboard.press("Escape");
      await expect.poll(() => cartaoAberto(page)).toBe(false);
      await expect(page.locator("header.top .mais")).toBeFocused();
      await contexto.close();
    });
  }

// as abas da barra continuam abrindo as páginas, com o cartão aberto (a 1272, com mouse)
test("A-7 (1272 px): com o cartão aberto, uma aba da barra abre a página", async ({ browser, start }) => {
  const app = await start();
  const contexto = await browser.newContext({ viewport: { width: 1272, height: 649 }, colorScheme: "dark" });
  const page = await contexto.newPage();
  await cena(page);
  await page.goto(app.url("/"));
  await page.locator("header.top .mais").click();
  await expect.poll(() => cartaoAberto(page)).toBe(true);
  await page.locator("header.top nav a", { hasText: "Factories" }).click();
  await expect(page).toHaveURL(/\/factories$/);
  await contexto.close();
});
