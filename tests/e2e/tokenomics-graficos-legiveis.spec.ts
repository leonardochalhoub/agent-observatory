// Cobertura E2E B-1..B-7. Todos os dados do gráfico e da tabela são inventados.
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { expect, test, type App } from "./app";
import { DADOS_LADO, fabricasDe } from "./tokenomics-dados";
import { rotaTokenomics } from "./tokenomics-leitura";

test.use({ timezoneId: "America/Sao_Paulo", hasTouch: true });
test.describe.configure({ timeout: 240_000 });
expect.configure({ timeout: 15_000 });

const dias = [
  { chave: "2026-12-22", entra: 100, sai: 10, nova: 70, gravada: 20, relida: 10, chamadas: 1 },
  { chave: "2026-12-23", entra: 200, sai: 20, nova: 120, gravada: 50, relida: 30, chamadas: 2 },
  { chave: "2026-12-24", entra: 0, sai: 0, nova: 0, gravada: 0, relida: 0, chamadas: 0 },
  { chave: "2026-12-25", entra: 400, sai: 40, nova: 230, gravada: 100, relida: 70, chamadas: 4 },
];
const minPorHora = [0, 30, 90, 270, 540, 900, ...Array.from({ length: 18 }, () => 0)];
const horasDoDia = {
  padaria: {
    "2026-12-22": minPorHora,
    "2026-12-23": minPorHora,
    "2026-12-24": minPorHora,
    "2026-12-28": minPorHora,
  },
};
const camadas = (url: URL) => ({
  nivel: "tudo",
  caminho: [{ nivel: "tudo", id: "tudo", nome: "Tudo" }],
  linhas: [], quantas: 0, pagina: null, paginas: null,
  total: { chamadas: 7, ferramentas: 0, nova: 420, gravada: 170, relida: 110, sai: 70, raciocinio: 0, nanoUsd: 1, semPreco: 0 },
  noTempo: url.searchParams.get("periodo") === "dia"
    ? Array.from({ length: 24 }, (_, h) => ({ chave: `2026-12-28T${String(h).padStart(2, "0")}`, entra: h === 0 ? 100 : 0, sai: h === 0 ? 10 : 0, nova: h === 0 ? 70 : 0, gravada: h === 0 ? 20 : 0, relida: h === 0 ? 10 : 0, chamadas: h === 0 ? 1 : 0 }))
    : dias,
});

const diasTabela = [{ ...DADOS_LADO.dias[0]!, dia: "2026-12-28" }];
const tarefaTabela = {
  ...DADOS_LADO.tarefas[0]!,
  inicio: "2026-12-28",
  fim: "2026-12-28",
  pessoa: { baixo: 55, provavel: 63, alto: 70, a: [55, 63, 70], b: [55, 63, 70], porque: "Estimativa inventada para o teste." },
};
const dadosTabela = {
  ...DADOS_LADO,
  janela: { de: "2026-12-10", ate: "2026-12-28", geradoEm: "2026-12-28T12:00:00-03:00" },
  dias: diasTabela,
  tarefas: [tarefaTabela],
  dono: { ...DADOS_LADO.dono, porDia: [{ dia: "2026-12-28", baixo: 6, provavel: 8, alto: 10 }] },
};

type Opcoes = { idioma?: "pt" | "es" | "en"; tema?: "claro" | "escuro"; largura?: number; altura?: number; caminho?: string };
const fixturesInstaladas = new WeakSet<Page>();
async function instalaFixtures(page: Page) {
  if (fixturesInstaladas.has(page)) return;
  fixturesInstaladas.add(page);
  await page.route(/\/api\/tokenomics\/camadas(\?.*)?$/, (r) => r.fulfill({ json: camadas(new URL(r.request().url())) }));
  await rotaTokenomics(page, (r) => r.fulfill({ json: {
    ...dadosTabela,
    horasDoDia,
    risco: {
      primeiro: [
        { dia: "2026-12-22", factory: "padaria", segundos: 7200 },
        { dia: "2026-12-28", factory: "padaria", segundos: 7200 },
      ],
      recusadas: [],
    },
  } }));
  await page.route(/\/api\/factories(\?.*)?$/, (r) => r.fulfill({ json: fabricasDe(new URL(r.request().url()).searchParams.get("periodo") ?? "semana") }));
  await page.route(/\/api\/agile\/como$/, (r) => r.fulfill({ json: { estado: "sem-medida", motivo: "fixture inventada" } }));
}

async function abre(page: Page, app: App, o: Opcoes = {}) {
  const idioma = o.idioma ?? "pt";
  const tema = o.tema ?? "claro";
  const largura = o.largura ?? 1272;
  const altura = o.altura ?? 649;
  await page.context().addCookies([
    { name: "obs-idioma-escolhido", value: idioma, url: app.origin },
    { name: "obs-tema", value: tema === "escuro" ? "dark" : "light", url: app.origin },
  ]);
  await page.emulateMedia({ colorScheme: tema === "escuro" ? "dark" : "light" });
  await page.setViewportSize({ width: largura, height: altura });
  await instalaFixtures(page);
  await page.goto(app.url(o.caminho ?? "/tokenomics?periodo=intervalo&de=2026-12-10&ate=2026-12-25&camada=fpadaria"));
  await expect(page.locator("#camadas")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", tema === "escuro" ? "dark" : "light");
}

const grafico = (page: Page, tipo: "entrou" | "saiu" = "entrou") => page.locator(`#camadas [data-grafico="${tipo}"]`);
const grade = (page: Page) => page.locator(".h24");
const render = (page: Page) => page.locator('[data-bloco="risco"] [data-cartao="render"]');
const frasesRender = {
  pt: ["Tempo até a produtividade", "Tempo até o primeiro especialista iniciar"],
  es: ["Tiempo hasta la productividad", "Tiempo hasta que empiece el primer especialista"],
  en: ["Time to productivity", "Time until the first specialist starts"],
} as const;
const fraseProvavel = { pt: "Provável", es: "Probable", en: "Likely" } as const;

async function verificaEscalaDiaria(page: Page, contexto: string) {
  for (const painel of ["entrou", "saiu"] as const) {
    const valores = painel === "entrou" ? ["100", "200", "0", "400"] : ["10", "20", "0", "40"];
    const pontos = grafico(page, painel).locator("button[data-dia]");
    await expect(pontos, `${contexto}/${painel}: dias`).toHaveCount(4);
    const caixas = await pontos.evaluateAll((els) => els.map((el) => ({
      alvo: el.getBoundingClientRect().height,
      barra: el.querySelector<HTMLElement>(".camadas-grafico-barra")?.getBoundingClientRect().height ?? -1,
      escala: el.querySelector<HTMLElement>(".camadas-grafico-barra")?.style.height,
      rotulo: el.getAttribute("aria-label") ?? "",
    })));
    for (const [i, caixa] of caixas.entries()) {
      expect(caixa.alvo, `${contexto}/${painel}: área de toque`).toBeGreaterThanOrEqual(44);
      expect(caixa.barra, `${contexto}/${painel}: geometria interna`).toBeGreaterThanOrEqual(0);
      expect(caixa.rotulo, `${contexto}/${painel}: valor correspondente`).toContain(valores[i]!);
    }
    expect(caixas[0]!.barra).toBeGreaterThan(0);
    expect(caixas[1]!.barra / caixas[0]!.barra, `${contexto}/${painel}: escala 200/100`).toBeCloseTo(2, 1);
    expect(caixas[3]!.barra / caixas[0]!.barra, `${contexto}/${painel}: escala 400/100`).toBeCloseTo(4, 1);
    expect(caixas[2]!.escala, `${contexto}/${painel}: zero na escala`).toBe("0%");
    expect(caixas[2]!.barra, `${contexto}/${painel}: marcador visual de zero preservado`).toBe(2);
    if (process.env.FOTOS_B) console.log(contexto, painel, JSON.stringify(caixas));
  }
}

async function verificaValorJuntoDoTitulo(page: Page, valorEsperado: string, contexto: string) {
  const valor = page.locator('#camadas [data-testid="barra-valor"]');
  await expect(valor, `${contexto}: quantidade em texto`).toContainText(valorEsperado);
  await expect(valor, `${contexto}: quantidade visível`).toBeVisible();
  const caixas = await Promise.all([
    valor.boundingBox(),
    grafico(page).locator(".camadas-grafico-titulo").first().boundingBox(),
  ]);
  expect(caixas[0], `${contexto}: caixa da quantidade`).not.toBeNull();
  expect(caixas[1], `${contexto}: caixa do título`).not.toBeNull();
  const a = caixas[0]!;
  const b = caixas[1]!;
  const dx = Math.max(0, b.x - (a.x + a.width), a.x - (b.x + b.width));
  const dy = Math.max(0, b.y - (a.y + a.height), a.y - (b.y + b.height));
  const distancia = Math.hypot(dx, dy);
  expect(distancia, `${contexto}: quantidade junto ao título`).toBeLessThanOrEqual(24);
  if (process.env.FOTOS_B) console.log(contexto, "distância da quantidade ao título", distancia);
}

async function verificaPartes(page: Page, idioma: "pt" | "es" | "en", contexto: string) {
  const termos = {
    pt: ["entrada nova", "entrada gravada no cache", "entrada lida do cache"],
    es: ["entrada nueva", "entrada escrita en la caché", "entrada leída de la caché"],
    en: ["new input", "input written to cache", "input read from cache"],
  } as const;
  const ponto = grafico(page).locator('button[data-dia="2026-12-23"]');
  for (const parte of ["nova", "gravada", "relida"]) await expect(ponto.locator(`[data-parte="${parte}"]`), `${contexto}: segmento ${parte}`).toHaveCount(1);
  const aria = (await ponto.getAttribute("aria-label"))?.toLocaleLowerCase() ?? "";
  for (const [i, termo] of termos[idioma].entries()) {
    expect(aria, `${contexto}: rótulo e valor acessíveis`).toContain(`${termo}: ${[120, 50, 30][i]}`);
  }
  const cores = await ponto.locator("[data-parte]").evaluateAll((els) => els.map((el) => getComputedStyle(el).background));
  expect(new Set(cores).size, `${contexto}: cores das categorias`).toBe(3);
  const zero = grafico(page).locator('button[data-dia="2026-12-24"]');
  await expect(zero.locator("[data-parte]"), `${contexto}: zero não pinta segmentos`).toHaveCount(0);
  const ariaZero = (await zero.getAttribute("aria-label"))?.toLocaleLowerCase() ?? "";
  for (const termo of termos[idioma]) {
    expect(ariaZero, `${contexto}: categoria zero ${termo}`).toContain(termo);
    expect(ariaZero, `${contexto}: valor zero de ${termo}`).toMatch(new RegExp(`${termo}[^0-9]*0`));
  }
}

async function verificaLegenda(page: Page, idioma: "pt" | "es" | "en", contexto: string, largura: number) {
  const legenda = page.locator(".h24-chave");
  const itens = legenda.locator("li");
  const semRegistro = { pt: "sem registro", es: "sin registro", en: "no record" } as const;
  await expect(itens, `${contexto}: um rótulo por faixa`).toHaveText([
    "0", "0 < n < 1", "1 ≤ n < 3", "3 ≤ n < 6", "6 ≤ n < 12", "12+", semRegistro[idioma],
  ]);
  const css = await legenda.locator("ul").evaluate((el) => {
    const { rowGap, columnGap } = getComputedStyle(el);
    const { fontSize, lineHeight } = getComputedStyle(el.querySelector("li")!);
    return { fontSize, lineHeight, rowGap, columnGap };
  });
  expect(css, `${contexto}: tipografia e espaçamento`).toEqual({ fontSize: "13px", lineHeight: "20px", rowGap: "8px", columnGap: "8px" });
  const aparencia = await itens.evaluateAll((els) => els.map((el) => {
    const todos = [el, ...el.querySelectorAll<HTMLElement>("*")];
    const node = todos.find((n) => [...n.classList].some((classe) => /^f[0-5s]$/.test(classe)));
    return {
      classe: node ? [...node.classList].find((classe) => /^f[0-5s]$/.test(classe)) ?? "" : "",
      fundo: node ? getComputedStyle(node).background : "",
    };
  }));
  expect(aparencia.map((x) => x.classe).sort(), `${contexto}: classes únicas`).toEqual(["f0", "f1", "f2", "f3", "f4", "f5", "fs"]);
  expect(new Set(aparencia.map((x) => x.fundo)).size, `${contexto}: cores únicas`).toBe(7);
  const faixas = await page.locator('.h24-cel[data-dia="2026-12-22"][data-hora]').evaluateAll((els) => els.map((el) => ({
    hora: Number(el.getAttribute("data-hora")),
    faixa: [...el.classList].find((c) => /^f[0-5s]$/.test(c)) ?? "",
    valor: el.getAttribute("data-valor"),
  })));
  expect(faixas.slice(0, 6).map((x) => [x.hora, x.faixa, x.valor]), `${contexto}: valores e faixas reais`).toEqual([
    [0, "f0", "0"], [1, "f1", "0.5"], [2, "f2", "1.5"], [3, "f3", "4.5"], [4, "f4", "9"], [5, "f5", "15"],
  ]);
  await expect(page.locator('.h24-cel.fs[data-dia="2026-12-10"][data-hora="5"]'), `${contexto}: dia sem registro`).toHaveAttribute("data-valor", "");
  const medidas = await itens.evaluateAll((els) => els.map((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
  }));
  const caixaLegenda = await legenda.boundingBox();
  expect(caixaLegenda, `${contexto}: caixa da legenda`).not.toBeNull();
  if (largura === 390) expect(new Set(medidas.map((m) => Math.round(m.top))).size, `${contexto}: quebra em linhas`).toBeGreaterThan(1);
  for (const item of medidas) {
    expect(item.left, `${contexto}: margem esquerda`).toBeGreaterThanOrEqual(caixaLegenda!.x);
    expect(item.right, `${contexto}: margem direita`).toBeLessThanOrEqual(Math.min(largura, caixaLegenda!.x + caixaLegenda!.width));
  }
  if (process.env.FOTOS_B) console.log(contexto, "legenda", JSON.stringify({ ...css, linhas: new Set(medidas.map((m) => Math.round(m.top))).size }));
  for (let a = 0; a < medidas.length; a++) for (let b = a + 1; b < medidas.length; b++) {
    const x = medidas[a]!;
    const y = medidas[b]!;
    const sobrepoe = Math.max(x.left, y.left) < Math.min(x.right, y.right) && Math.max(x.top, y.top) < Math.min(x.bottom, y.bottom);
    expect(sobrepoe, `${contexto}: itens ${a} e ${b} não se sobrepõem`).toBe(false);
  }
}

async function verificaTabela(page: Page, rotulo: string, contexto: string, largura: number) {
  const linha = page.locator('[data-bloco="engenheiro"] table tbody tr').filter({ has: page.getByText(rotulo, { exact: true }) });
  await expect(linha, `${contexto}: linha provável`).toHaveCount(1);
  const cabecalho = linha.locator("th[scope=row]");
  const valor = linha.locator("td").filter({ hasText: /63\s*h/ }).first();
  await expect(cabecalho).toHaveText(rotulo);
  await expect(valor).toContainText(/63\s*h/);
  const caixas = await linha.evaluate((tr) => {
    const retanguloDoTexto = (el: Element) => {
      const faixa = document.createRange();
      faixa.selectNodeContents(el);
      return faixa.getBoundingClientRect();
    };
    const th = retanguloDoTexto(tr.querySelector("th[scope=row]")!);
    const td = retanguloDoTexto([...tr.querySelectorAll("td")].find((el) => /63\s*h/.test(el.textContent ?? ""))!);
    return { rotulo: { left: th.left, right: th.right, width: th.width }, valor: { left: td.left, right: td.right, width: td.width } };
  });
  expect(caixas.rotulo.width, `${contexto}: rótulo visível`).toBeGreaterThan(0);
  expect(caixas.valor.width, `${contexto}: valor visível`).toBeGreaterThan(0);
  expect(caixas.valor.left, `${contexto}: textos separados`).toBeGreaterThan(caixas.rotulo.right);
  expect(caixas.valor.right, `${contexto}: valor dentro da largura`).toBeLessThanOrEqual(largura);
  if (process.env.FOTOS_B) console.log(contexto, "tabela", JSON.stringify(caixas));
}

async function verificaEixo(page: Page, contexto: string, largura: number) {
  const labels = grade(page).locator(".h24-eixo-barras span");
  await expect(labels, `${contexto}: quatro rótulos de hora`).toHaveText(["0 h", "6 h", "12 h", "18 h"]);
  const caixas = await labels.evaluateAll((els) => els.map((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, height: r.height, linhas: (() => {
      const texto = document.createRange();
      texto.selectNodeContents(el);
      return texto.getClientRects().length;
    })() };
  }));
  for (const caixa of caixas) {
    expect(caixa.left, `${contexto}: margem do eixo`).toBeGreaterThanOrEqual(0);
    expect(caixa.right, `${contexto}: rótulo dentro da viewport`).toBeLessThanOrEqual(largura);
    expect(caixa.height, `${contexto}: rótulo sem letras empilhadas`).toBeLessThanOrEqual(20);
    expect(caixa.linhas, `${contexto}: texto do eixo em uma linha`).toBe(1);
  }
  if (process.env.FOTOS_B) console.log(contexto, "eixo", JSON.stringify(caixas));
  for (let i = 1; i < caixas.length; i++) {
    expect(caixas[i]!.left, `${contexto}: rótulos sem sobreposição`).toBeGreaterThanOrEqual(caixas[i - 1]!.right);
  }
}

test("B-1: alvos diários têm ao menos 44 px e as barras internas mantêm a escala", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await verificaEscalaDiaria(page, "PT/claro/1272x649");
});

test("B-2: foco e toque mostram a quantidade junto do título antes de abrir o dia", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, { largura: 390, altura: 844 });
  const texto = page.locator('#camadas [data-testid="barra-valor"]');
  await expect(texto).toBeHidden();
  await grafico(page).locator('button[data-dia="2026-12-23"]').focus();
  await verificaValorJuntoDoTitulo(page, "200", "foco PT/claro/390x844");
  await page.keyboard.press("Escape");
  await expect(texto).toBeHidden();
  const toque = grafico(page).locator('button[data-dia="2026-12-25"]');
  await toque.tap();
  await verificaValorJuntoDoTitulo(page, "400", "primeiro toque PT/claro/390x844");
  await expect(page).toHaveURL(/periodo=intervalo&de=2026-12-10&ate=2026-12-25/);
  await toque.tap();
  await expect(page).toHaveURL(/periodo=intervalo&de=2026-12-25&ate=2026-12-25/);
});

test("B-3: nova, gravada e relida têm segmentos, cores e nomes acessíveis distintos", async ({ page, start }) => {
  const app = await start();
  await abre(page, app);
  await verificaPartes(page, "pt", "PT/claro/1272x649");
});

test("B-4: legenda tem uma entrada por faixa, valores e cores reais e sem registro separado", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, { largura: 390, altura: 844 });
  await verificaLegenda(page, "pt", "PT/claro/390x844", 390);
});

test("B-5: eixo mantém 0/6/12/18 h íntegros e a tabela separa Provável de 63 h", async ({ page, start }) => {
  const app = await start();
  await abre(page, app, { largura: 390, altura: 844 });
  await page.goto(app.url("/tokenomics?periodo=dia&camada=fpadaria"));
  await verificaEixo(page, "PT/claro/390x844", 390);
  await verificaTabela(page, "Provável", "PT/claro/390x844", 390);
});

test("B-6: o cartão de render distingue produtividade do primeiro especialista nos três idiomas", async ({ page, start }) => {
  const app = await start();
  for (const idioma of ["pt", "es", "en"] as const) {
    await abre(page, app, { idioma });
    const medidas = render(page).locator(".risco-medida");
    await expect(medidas, idioma).toHaveCount(2);
    await expect(medidas, idioma).toHaveText([...frasesRender[idioma]]);
  }
});

test("B-7: gráfico, mapa, eixo, tabela e tempos cobertos em 3 idiomas, 2 temas e 2 larguras", async ({ page, start }) => {
  const app = await start();
  const destino = process.env.FOTOS_B;
  if (destino) {
    test.setTimeout(480_000);
    for (const tema of ["claro", "escuro"] as const) {
      for (const [largura, altura] of [[1272, 649], [390, 844]] as const) {
        await abre(page, app, { tema, largura, altura });
        await grafico(page).locator('button[data-dia="2026-12-23"]').focus();
        const fotografa = async (secao: string, alvo: ReturnType<Page["locator"]>) => {
          await alvo.evaluate((el) => {
            window.scrollTo(0, window.scrollY + el.getBoundingClientRect().top - 112);
          });
          await page.screenshot({
            path: join(destino, `${secao}-${tema}-${largura}x${altura}.png`),
            timeout: 30_000,
            animations: "disabled",
          });
        };
        await fotografa("diario", grafico(page));
        await fotografa("mapa", grade(page));
        await fotografa("render", render(page));
        await page.goto(app.url("/tokenomics?periodo=dia&camada=fpadaria"));
        await fotografa("eixo", grade(page));
        await fotografa("tabela", page.locator('[data-bloco="engenheiro"] table'));
      }
    }
  }
  for (const idioma of ["pt", "es", "en"] as const) {
    for (const tema of ["claro", "escuro"] as const) {
      for (const [largura, altura] of [[1272, 649], [390, 844]] as const) {
        const contexto = `${idioma}/${tema}/${largura}x${altura}`;
        await abre(page, app, { idioma, tema, largura, altura });
        await verificaEscalaDiaria(page, contexto);
        await expect(render(page).locator(".risco-medida"), `${contexto}: conceitos de render antes da interação`).toHaveText([...frasesRender[idioma]]);
        const texto = page.locator('#camadas [data-testid="barra-valor"]');
        await expect(texto, `${contexto}: sem quantidade antes da seleção`).toBeHidden();
        await grafico(page).locator('button[data-dia="2026-12-22"]').focus();
        await verificaValorJuntoDoTitulo(page, "100", `${contexto}: foco`);
        await grafico(page).locator('button[data-dia="2026-12-23"]').tap();
        await verificaValorJuntoDoTitulo(page, "200", `${contexto}: toque`);
        await expect(page, `${contexto}: primeiro toque mantém o intervalo`).toHaveURL(/periodo=intervalo&de=2026-12-10&ate=2026-12-25/);
        await verificaPartes(page, idioma, contexto);
        await verificaLegenda(page, idioma, contexto, largura);
        const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(sobra, `${contexto}: sem rolagem lateral`).toBeLessThanOrEqual(0);

        await page.goto(app.url("/tokenomics?periodo=dia&camada=fpadaria"));
        await verificaEixo(page, contexto, largura);
        await verificaTabela(page, fraseProvavel[idioma], contexto, largura);
      }
    }
  }
});
