// Apoio dos testes de idioma (F28): confere uma tela inteira em espanhol e em inglês, contra ela mesma em português.
import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, REPO } from "./app";
import { emPortugues, type Idioma } from "./idiomas";

export interface Tela {
  /** troca rotas do servidor antes de abrir */
  prepara?: (page: Page) => Promise<unknown>;
  /** a tela terminou de carregar */
  pronta: (page: Page) => Promise<unknown>;
  /** o pedaço da página que esta etapa traduz */
  escopo: string;
  /** conteúdo de operação (pedido, título, nome de agente, trace), que é igual nos três idiomas */
  operacao: string;
  /** textos da interface que nunca podem ser cortados nem quebrar em mais linhas que no português */
  inteiros: string;
  /** textos que são iguais em espanhol e português por natureza (ex.: a palavra WORKERS); só os casos citados, o mais estreito possível */
  iguais?: RegExp;
  /** regras do axe que a tela já não cumpria antes desta etapa; só as citadas, com o motivo ao lado */
  semRegras?: string[];
}

const JANELAS = [[1248, 790], [984, 662], [390, 780]] as const;

/** Textos que a tabela diz serem iguais ao português naquele idioma, com qualquer valor nos lugares. */
const iguaisNaTabela = (i: Exclude<Idioma, "pt">) => {
  const pasta = join(REPO, "src", "i18n");
  const foge = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return readdirSync(pasta).filter((f) => f.endsWith(".json"))
    .flatMap((f) => Object.entries(JSON.parse(readFileSync(join(pasta, f), "utf8")) as Record<string, [string, string]>))
    .filter(([chave, par]) => par[i === "es" ? 0 : 1] === chave)
    .map(([chave]) => new RegExp(`^${chave.split(/\{\w+\}/).map(foge).join(".+")}$`));
};

/** Cada pedaço de texto e cada nome falado à vista, um por um, fora do conteúdo de operação. */
const pedacos = (page: Page, escopo: string, operacao: string) => page.locator(escopo).first().evaluate((raiz, operacao) => {
  const saida = new Set<string>();
  const guarda = (s: string | null) => { const limpo = (s ?? "").replace(/\s+/g, " ").trim(); if (/\p{L}{3}/u.test(limpo)) saida.add(limpo); };
  for (const e of [raiz, ...raiz.querySelectorAll("*")]) {
    if (e.closest(operacao) || e.matches("script, style") || !(e as HTMLElement).checkVisibility()) continue;
    for (const a of ["aria-label", "aria-description", "title", "placeholder", "alt"]) guarda(e.getAttribute(a));
    for (const n of e.childNodes) if (n.nodeType === Node.TEXT_NODE) guarda(n.textContent);
  }
  return [...saida];
}, operacao);
/** "26 min", "1 h 5 min": as unidades de tempo são as mesmas nos três idiomas. */
const TEMPO = /^(\d+ (h|min|s) ?)+$/;

/** Abre a tela num idioma, numa janela só; quem chama fecha o contexto. */
export async function abreTelaEm(browser: Browser, url: string, i: Idioma, { prepara, pronta }: Pick<Tela, "prepara" | "pronta">, [width, height]: readonly [number, number] = JANELAS[0], colorScheme: "dark" | "light" = "dark") {
  const contexto = await browser.newContext({ colorScheme, viewport: { width, height } });
  await contexto.addCookies([{ name: "obs-idioma-escolhido", value: i, url: new URL("/", url).href }]);
  const page = await contexto.newPage();
  await prepara?.(page);
  await page.goto(url);
  await pronta(page);
  return page;
}

/** Nada em português sobrando, conteúdo de operação intacto, tudo cabendo nas três janelas e axe limpo. */
export async function confereTela(browser: Browser, url: string, tela: Tela) {
  const { escopo, operacao, inteiros } = tela;
  const conteudo = (page: Page) => page.locator(escopo).first().locator(operacao).evaluateAll((es) => es.map((e) => (e.textContent ?? "").trim()));
  const linhas = (page: Page) => page.locator(escopo).first().locator(inteiros).evaluateAll((es) => es.filter((e) => (e as HTMLElement).checkVisibility()).map((e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    return { texto: (e.textContent ?? "").trim(), linhas: new Set([...r.getClientRects()].map((c) => Math.round(c.bottom))).size, corta: e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== "visible" };
  }));
  // a lista fechada refaz quantos cartões cabem um instante depois de a janela mudar: mede só quando parar de mudar
  const assentada = async (page: Page) => {
    let antes = "";
    await expect.poll(async () => { const agora = JSON.stringify(await linhas(page)); const igual = agora === antes; antes = agora; return igual; }, { message: "a tela assenta", intervals: [250] }).toBe(true);
    return linhas(page);
  };
  const base = await abreTelaEm(browser, url, "pt", tela);
  const nomes = await conteudo(base);
  expect(nomes.length, "a cena mostra conteúdo de operação").toBeGreaterThan(0);
  const emPt = new Set(await pedacos(base, escopo, operacao));
  const medidas: Record<number, Awaited<ReturnType<typeof linhas>>> = {};
  for (const [width, height] of JANELAS) {
    await base.setViewportSize({ width, height });
    medidas[width] = await assentada(base);
  }
  await base.context().close();

  for (const i of ["es", "en"] as const) {
    const page = await abreTelaEm(browser, url, i, tela);
    const iguais = iguaisNaTabela(i);
    expect(await emPortugues(page, i, escopo, operacao), `${i}: textos da tabela que ficaram em português`).toEqual([]);
    expect((await pedacos(page, escopo, operacao)).filter((s) => emPt.has(s) && !TEMPO.test(s) && !iguais.some((f) => f.test(s)) && !tela.iguais?.test(s)), `${i}: textos iguais ao português que não estão na tabela`).toEqual([]);
    expect(await conteudo(page), `${i}: conteúdo de operação`).toEqual(nomes);
    for (const [width, height] of JANELAS) {
      const r = `${i} ${width}`;
      await page.setViewportSize({ width, height });
      // o gráfico se redesenha um instante depois de a janela mudar: espera assentar antes de acusar rolagem
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), { message: `${r}: a página não rola de lado`, timeout: 3000 }).toBeLessThanOrEqual(0);
      const [m, antes] = [await assentada(page), medidas[width]!];
      expect(m.length, `${r}: os mesmos textos à vista`).toBe(antes.length);
      expect(m.filter((x, k) => x.corta || x.linhas > Math.max(1, antes[k]!.linhas)), `${r}: textos cortados ou com mais linhas que em português`).toEqual([]);
      if (width !== 984) {
        // o nome falado do "Ao vivo" acompanha a largura na batida seguinte (meio segundo): só conta a falha que fica
        await expect.poll(async () => (await new AxeBuilder({ page }).include(escopo).disableRules(tela.semRegras ?? []).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]!.html.slice(0, 90)}`), { message: `${r}: axe`, timeout: 5000 }).toEqual([]);
      }
    }
    await page.context().close();
  }
}
