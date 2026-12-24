// Apoio dos testes de idioma (F28): abre num idioma e acha o que ficou em português na tela.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Browser, BrowserContextOptions, Page } from "@playwright/test";
import { expect, REPO } from "./app";

export type Idioma = "pt" | "es" | "en";
export const LANG: Record<Idioma, string> = { pt: "pt-BR", es: "es-ES", en: "en-US" };

/** Todas as tabelas de `src/i18n`: texto em português → [espanhol, inglês]. */
const tabela = () => {
  const pasta = join(REPO, "src", "i18n");
  return Object.assign({}, ...readdirSync(pasta).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(pasta, f), "utf8")))) as Record<string, [string, string]>;
};

export async function abrirEm(browser: Browser, url: string, idioma: Idioma, mais: BrowserContextOptions = {}): Promise<Page> {
  const contexto = await browser.newContext({ colorScheme: "dark", viewport: { width: 1248, height: 790 }, ...mais });
  await contexto.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: new URL("/", url).href }]);
  const page = await contexto.newPage();
  await page.goto(url);
  await expect(page.locator("html")).toHaveAttribute("lang", LANG[idioma]);
  return page;
}

/** Texto e nome falado de cada elemento à vista dentro de `escopo`, menos o que está em `fora` (conteúdo de operação). */
export const textos = (page: Page, escopo: string, fora = "[data-operacao]") => page.locator(escopo).first().evaluate((raiz, fora) => {
  const saida: string[] = [];
  const limpo = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();
  const guarda = (s: string) => s && saida.push(s);
  const anda = (e: Element) => {
    if (e.matches(fora) || e.matches("script, style") || !(e as HTMLElement).checkVisibility()) return;
    for (const a of ["aria-label", "title", "placeholder", "alt"]) guarda(limpo(e.getAttribute(a)));
    for (const n of e.childNodes) if (n.nodeType === Node.TEXT_NODE) guarda(limpo(n.textContent));
    // a frase inteira, quando ela mistura texto e números em elementos vizinhos
    if (e.children.length > 0 && e.children.length < 6 && [...e.children].every((c) => c.children.length === 0)) guarda(limpo(e.textContent));
    for (const c of e.children) anda(c);
  };
  anda(raiz);
  return [...new Set(saida)];
}, fora);

/** O que ficou em português: texto igual a uma chave da tabela (com qualquer valor nos lugares) cuja tradução é outra. */
export async function emPortugues(page: Page, idioma: Exclude<Idioma, "pt">, escopo: string, fora?: string): Promise<string[]> {
  const foge = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const formas = Object.entries(tabela())
    .filter(([chave, par]) => par[idioma === "es" ? 0 : 1] !== chave)
    // chave sem palavra própria ("{n} de {total}") só casa com números: com ".+" ela acusava qualquer título com "de"
    .map(([chave]) => new RegExp(`^${chave.split(/\{\w+\}/).map(foge).join(/\p{L}{3}/u.test(chave.replace(/\{\w+\}/g, "")) ? ".+" : "[\\d.,]+")}$`));
  return (await textos(page, escopo, fora)).filter((s) => formas.some((f) => f.test(s)));
}
