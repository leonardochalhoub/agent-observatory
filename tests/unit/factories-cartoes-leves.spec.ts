// factories-cartoes-leves (tarefa 324): cartão sem preenchimento, exemplo de execução com borda que pulsa,
// "N factories" com plural real e "Sem factory" fora da grade. Dados inventados.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { ListaDeFactories } from "../../src/components/Factories";
import { define } from "../../src/lib/idioma";

const busca = vi.hoisted(() => ({ atual: null as unknown }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("../../src/components/data", () => ({
  useBusca: () => ({ data: busca.atual, falhou: false, tentar: () => {}, certo: null }),
  useLiveCalmo: () => 0,
}));
afterEach(() => define("pt"));

const factory = (id: string, over: object = {}) => ({
  id, nome: `Loja ${id}`, resumo: "Vende frutas.", repos: [], estado: "sem-registro", agentesAgora: 0, ultimaAtividade: null, concluidas: 0,
  execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, tarefas: [], partes: [], listas: { execucoes: 0, traces: 0 }, ...over,
});
const IDS = ["aurora", "boreal", "cais", "duna", "eira", "faro", "gruta"];
const tela = (n: number, over: (id: string, i: number) => object = () => ({})) => {
  busca.atual = {
    periodo: { chave: "mes", rotulo: "01/11/2026 a 30/11/2026" }, avisos: [],
    factories: IDS.slice(0, n).map((id, i) => factory(id, over(id, i))),
    // Sem factory trabalhando: não entra na contagem de factories
    sem: factory("sem-factory", { nome: "Sem factory", estado: "trabalhando", agentesAgora: 1 }),
  };
  return renderToStaticMarkup(createElement(ListaDeFactories));
};

const TOTAIS = {
  pt: { 1: "1 de 1 factory", 6: "1 de 6 factories", 7: "1 de 7 factories", fora: "Fora de factories" },
  es: { 1: "1 de 1 factory", 6: "1 de 6 factories", 7: "1 de 7 factories", fora: "Fuera de factories" },
  en: { 1: "1 of 1 factory", 6: "1 of 6 factories", 7: "1 of 7 factories", fora: "Outside factories" },
} as const;

for (const idioma of ["pt", "es", "en"] as const) {
  for (const n of [1, 6, 7] as const) {
    test(`CL-1 (${idioma}, ${n}) o texto diz o número real de factories e Sem factory não entra na grade nem na contagem`, () => {
      define(idioma);
      const html = tela(n, (_, i) => (i === 0 ? { estado: "trabalhando" } : {}));
      expect(html).toContain(`<dd>${TOTAIS[idioma][n]}</dd>`);
      expect(html.match(/data-testid="factory-cartao"/g)).toHaveLength(n);
      const depoisDaGrade = html.slice(html.indexOf('data-testid="factory-fora"'));
      expect(depoisDaGrade).toContain(TOTAIS[idioma].fora);
      expect(depoisDaGrade).not.toContain('data-testid="factory-cartao"');
    });
  }
}

test("CL-2 o tempo do brilho fica entre 5 e 9 s, é diferente para cada factory e não depende da ordem", async () => {
  const mod: any = await import("../../src/lib/factories");
  expect(typeof mod.temposDoBrilho, "src/lib/factories.ts exporta temposDoBrilho").toBe("function");
  // ids de dois dígitos até o teto de 41 tempos (5,0 a 9,0 de 0,1 em 0,1: (9 - 5) / 0,1 + 1 = 41)
  for (const ids of [IDS, Array.from({ length: 41 }, (_, i) => `loja-${i}`)]) {
    const t = mod.temposDoBrilho(ids) as Record<string, number>;
    const valores = ids.map((id) => t[id]!);
    expect(Math.min(...valores)).toBeGreaterThanOrEqual(5);
    expect(Math.max(...valores)).toBeLessThanOrEqual(9);
    expect(new Set(valores).size).toBe(ids.length);
    expect(mod.temposDoBrilho([...ids].reverse())).toEqual(t);
  }
});

test("CL-3 só quem trabalha ou espera tem o exemplo de execução; as que trabalham têm tempos diferentes", () => {
  const html = tela(4, (_, i) => [{ estado: "trabalhando" }, { estado: "trabalhando" }, { estado: "esperando-voce" }, { estado: "parada", ultimaAtividade: "2026-11-10T15:30:00Z" }][i]!);
  const exemplos = [...html.matchAll(/<[a-z]+ [^>]*class="[^"]*\bfac-exec\b[^"]*"[^>]*>/g)].map((m) => /data-estado="([^"]*)"/.exec(m[0])?.[1]);
  expect(exemplos).toEqual(["andamento", "andamento", "esperando"]);
  const tempos = [...html.matchAll(/--brilho-t:([0-9.]+)s/g)].map((m) => m[1]);
  expect(tempos).toHaveLength(2);
  // o estado já está no selo do alto: a caixa não repete o rótulo
  expect(html).not.toContain("factory-rotulo");
  expect(new Set(tempos).size).toBe(2);
  // 15:30Z é 12:30 em São Paulo
  expect(html).toContain("Última atividade em 10/11/2026 12:30");
});

test("CL-4 o CSS para o brilho com movimento reduzido e com a pausa, anima só opacidade e não corta com reticências", () => {
  const css = readFileSync(join(process.cwd(), "src/components/factories.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.fac-exec[^{]*::after\s*\{[^}]*animation:\s*none[^}]*opacity:\s*0?\.7/);
  expect(css).toMatch(/\[data-pausado\][^{]*\.fac-exec[^{]*::after\s*\{[^}]*animation:\s*none[^}]*opacity:\s*0?\.7/);
  const quadros = [...css.matchAll(/@keyframes [\w-]+\s*\{((?:[^{}]*\{[^}]*\})*)\s*\}/g)];
  expect(quadros).toHaveLength(1);
  expect(quadros[0]![1]).toMatch(/opacity:\s*0?\.45/);
  expect([...quadros[0]![1]!.matchAll(/([\w-]+)\s*:/g)].every((m) => m[1] === "opacity")).toBe(true);
  expect(css).not.toMatch(/text-overflow:\s*ellipsis|line-clamp/);
});
