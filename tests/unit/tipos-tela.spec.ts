// T-20261225-tipos-tela (eval_1): a ordem e a busca da tela, puras, em src/lib/tipos-tela.ts (B-2, B-3), e a entrada do menu (B-1).
// Tudo inventado: as linhas saem de tests/fixtures/tipos/tabela.json, com medidas à mão.
// Medianas (segundos): tarefa-tela 3900, tela-inventada 1950, dados-inventados 1500, geral-inventado 250, contrato-inventado sem medida.
// Custo (mediana): tarefa-tela 900, geral-inventado 100, os outros sem dado. Casos: 12, 10, 9, 9 e 0.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { buscaTipos, ordenaTipos } from "../../src/lib/tipos-tela";
import type { Linha, Tipo } from "../../src/server/tipos";

const RAIZ = join(__dirname, "..", "..");
const TABELA = JSON.parse(readFileSync(join(RAIZ, "tests/fixtures/tipos/tabela.json"), "utf8")) as { tipos: Tipo[] };
const ORDEM_DA_TABELA = ["tela-inventada", "dados-inventados", "contrato-inventado", "geral-inventado", "tarefa-tela"];

type Med = { casos: number; mediana: number; p90: number | null; p99: number | null; maior: number };
const med = (mediana: number, casos: number): Med => ({ casos, mediana, p90: null, p99: null, maior: mediana });
const linha = (id: string, casos: number, tempo: Med | null, custo: Med | null): Linha => ({
  tipo: TABELA.tipos.find((t) => t.id === id)!,
  casos,
  tempo,
  tokens: null,
  custo,
  testes: null,
  tokensSemDado: casos,
  custoSemDado: custo === null ? casos : 0,
  testesSemDado: casos,
});

// as linhas na ordem da tabela (a que o servidor devolve)
const LINHAS: Linha[] = [
  linha("tela-inventada", 10, med(1950, 10), null),
  linha("dados-inventados", 9, med(1500, 9), null),
  linha("contrato-inventado", 0, null, null),
  linha("geral-inventado", 9, med(250, 9), med(100, 9)),
  linha("tarefa-tela", 12, med(3900, 12), med(900, 12)),
];
const ids = (ls: Linha[]) => ls.map((l) => l.tipo.id);

describe("TT-U1 ordem", () => {
  test("tabela: a ordem da tabela", () => {
    expect(ids(ordenaTipos(LINHAS, "tabela"))).toEqual(ORDEM_DA_TABELA);
  });
  test("tempo: mediana maior primeiro, sem medida no fim", () => {
    expect(ids(ordenaTipos(LINHAS, "tempo"))).toEqual(["tarefa-tela", "tela-inventada", "dados-inventados", "geral-inventado", "contrato-inventado"]);
  });
  test("custo: mediana maior primeiro; sem dado depois, na ordem da tabela", () => {
    expect(ids(ordenaTipos(LINHAS, "custo"))).toEqual(["tarefa-tela", "geral-inventado", "tela-inventada", "dados-inventados", "contrato-inventado"]);
  });
  test("casos: mais casos primeiro; empate (9 e 9) na ordem da tabela", () => {
    expect(ids(ordenaTipos(LINHAS, "casos"))).toEqual(["tarefa-tela", "tela-inventada", "dados-inventados", "geral-inventado", "contrato-inventado"]);
  });
  test("não muda a lista recebida", () => {
    ordenaTipos(LINHAS, "tempo");
    expect(ids(LINHAS)).toEqual(ORDEM_DA_TABELA);
  });
});

describe("TT-U2 busca", () => {
  test("pt: sem caixa, e acento não atrapalha (ínventada acha Tela inventada)", () => {
    expect(ids(buscaTipos(LINHAS, "TELA", "pt"))).toEqual(["tela-inventada", "tarefa-tela"]);
    expect(ids(buscaTipos(LINHAS, "contrato", "pt"))).toEqual(["contrato-inventado"]);
    expect(ids(buscaTipos(LINHAS, "ínventada", "pt"))).toEqual(["tela-inventada"]);
  });
  test("a língua escolhida: 'invented' só acha em inglês", () => {
    expect(buscaTipos(LINHAS, "invented", "pt")).toEqual([]);
    expect(ids(buscaTipos(LINHAS, "invented", "en"))).toEqual(ORDEM_DA_TABELA);
  });
  test("termo vazio devolve tudo na ordem recebida; sem achado, lista vazia", () => {
    expect(ids(buscaTipos(LINHAS, "   ", "es"))).toEqual(ORDEM_DA_TABELA);
    expect(buscaTipos(LINHAS, "zzz", "pt")).toEqual([]);
  });
});

describe("TT-U3 entrada e página", () => {
  test("o menu tem Tipos de Tarefas depois de Agentes", () => {
    const menu = readFileSync(join(RAIZ, "src/components/MaisPaginas.tsx"), "utf8");
    const pos = menu.indexOf('nome: "Tipos de Tarefas", href: "/tipos-de-tarefas"');
    expect(pos, "MaisPaginas.tsx: falta a entrada Tipos de Tarefas").toBeGreaterThan(-1);
    expect(pos).toBeGreaterThan(menu.indexOf('href: "/agentes"'));
  });
  test("a página existe e monta o componente da tela", () => {
    const pagina = join(RAIZ, "src/app/tipos-de-tarefas/page.tsx");
    expect(existsSync(pagina), "falta src/app/tipos-de-tarefas/page.tsx").toBe(true);
    expect(readFileSync(pagina, "utf8")).toMatch(/TiposDeTarefas/);
  });
});
