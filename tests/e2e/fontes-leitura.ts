// Apoio dos e2e da aba Ingestão (folha B): resposta `leitura` com dado inventado. A forma é a de src/lib/fontes.ts (folha A). Caminhos inventados, nada real.
import type { Browser, Page } from "@playwright/test";
import type { Leitura } from "../../src/lib/fontes";
import { expect } from "./app";
import { LANG, type Idioma } from "./idiomas";

export const AGORA = "2026-12-24T15:00:00.000Z";
/** Instante `s` segundos antes de AGORA, em ISO. */
export const ha = (s: number) => new Date(Date.parse(AGORA) - s * 1000).toISOString();

export function leitura(patch: Partial<Leitura> = {}): Leitura {
  return {
    agora: AGORA,
    situacao: { tipo: "em-dia", quando: ha(4) },
    conferido: AGORA,
    fontes: [
      // quantos: a soma das partes nas fontes de arquivo; no Orca, só as tarefas (src/server/fontes.ts)
      { id: "claude", quantos: 449, partes: [
        { id: "conversas", quantos: 412, linhas: 18540, bytes: 9812000, ultima: ha(4) },
        { id: "subagentes", quantos: 37, linhas: 2310, bytes: 1204000, ultima: ha(30) },
      ], ultima: ha(4), sumiu: false },
      { id: "codex", quantos: 96, partes: [
        { id: "conversas", quantos: 96, linhas: 4120, bytes: 2210000, ultima: ha(7200) },
      ], ultima: ha(7200), sumiu: false },
      { id: "factory", quantos: 81, partes: [
        { id: "recibos", quantos: 58, linhas: 960, bytes: 410000, ultima: ha(60) },
        { id: "licoes", quantos: 14, linhas: 140, bytes: 52000, ultima: ha(600) },
        { id: "decisoes", quantos: 9, linhas: 90, bytes: 31000, ultima: ha(900) },
      ], ultima: ha(60), sumiu: false },
      { id: "orca", quantos: 181, partes: [
        { id: "tarefas", quantos: 181, linhas: null, bytes: null, ultima: ha(20) },
        { id: "chats", quantos: 23, linhas: null, bytes: null, ultima: ha(20) },
        { id: "pastas", quantos: 9, linhas: null, bytes: null, ultima: ha(20) },
        { id: "comentarios", quantos: 4, linhas: null, bytes: null, ultima: ha(20) },
      ], ultima: ha(20), sumiu: false },
    ],
    // 412 + 37 + 96 + 58 + 14 + 9 = 626 arquivos (o Orca não entra: ele conta tarefas, não arquivos)
    total: { arquivos: 626, bytes: 311000000, linhas: 1300000, chamadas: 9800, desde: "2026-11-01T03:00:00.000Z", apagados: 0 },
    avisos: [],
    confianca: { semTokens: 0, semPreco: [] },
    ...patch,
  };
}

type Patch = Partial<Leitura> | (() => Partial<Leitura>);

/** Cada pedido a /api/ingest responde com a leitura inventada (`patch` pode ser uma função para mudar no meio do teste). */
export async function comLeitura(page: Page, patch: Patch = {}, status = 200) {
  await page.route(/\/api\/ingest/, (route) =>
    status === 200
      ? route.fulfill({ json: { leitura: leitura(typeof patch === "function" ? patch() : patch) } })
      : route.fulfill({ status, body: "x" }),
  );
}

/** Abre /ingestao num contexto novo, com idioma pelo cookie que o painel usa, tema e janela. Quem chama fecha `page.context()`. */
export async function abreEm(browser: Browser, url: string, idioma: Idioma, patch: Patch = {}, { tema = "dark", largura = 1272, altura = 649 }: { tema?: "light" | "dark"; largura?: number; altura?: number } = {}): Promise<Page> {
  const contexto = await browser.newContext({ colorScheme: tema, viewport: { width: largura, height: altura } });
  await contexto.addCookies([{ name: "obs-idioma-escolhido", value: idioma, url: new URL("/", url).href }]);
  const page = await contexto.newPage();
  await comLeitura(page, patch);
  await page.goto(url);
  await expect(page.locator("html")).toHaveAttribute("lang", LANG[idioma]);
  await expect(page.getByTestId("fontes-situacao")).toBeVisible();
  return page;
}

/** Caixa de um elemento dentro da janela: o y de baixo tem que caber em `altura`. */
export async function caixa(page: Page, id: string) {
  const b = await page.getByTestId(id).boundingBox();
  if (!b) throw new Error(`${id} sem caixa`);
  return b;
}
