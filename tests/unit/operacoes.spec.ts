// F19c operacoes: filtro, ordem, soma, opções e página da lista de operações do FinOps (puro, sem banco).
import { expect, test } from "vitest";
import { filtra, opcoes, ordena, pagina, SEM_FILTRO, soma, type Operacao } from "../../src/lib/operacoes";

const op = (id: number, x: Partial<Operacao> = {}): Operacao => ({
  id, agente: `a${id}`, titulo: `Tarefa ${id}`, quando: `2026-12-22T10:${String(id % 60).padStart(2, "0")}:00.000Z`, projeto: "loja", factory: "sem-factory", papel: "worker",
  modelos: ["claude-sonnet-5-5"], cobranca: "subscription", tokens: 1000, nanoUsd: 1_000_000 * id, missing: 0, calls: 1, ...x,
});
const ids = (l: Operacao[]) => l.map((o) => o.id);

const LISTA = [
  op(1, { titulo: "Revisão do cadastro", projeto: "agenda" }),
  op(2, { titulo: "Juiz: confere a entrega", papel: "juiz", modelos: ["gpt-6.3-astra"], nanoUsd: 90_000 }),
  op(3, {
    titulo: "Escrever os testes", papel: "supervisor", modelos: ["claude-sonnet-5-5", "claude-opus-5-5"], tokens: 900, nanoUsd: 7_000_000, missing: 4, calls: 9,
    porModelo: { "claude-sonnet-5-5": { tokens: 700, nanoUsd: 7_000_000, missing: 0, calls: 5 }, "claude-opus-5-5": { tokens: 200, nanoUsd: null, missing: 4, calls: 4 } },
  }),
  op(4, { titulo: "Ajustar a tabela", projeto: "Ação Social", cobranca: "unknown", nanoUsd: 5_000_000_000, missing: 2 }),
];

test("OP-1: cada filtro sozinho, e todos juntos, devolvem só o que passa em todos", () => {
  const f = (x: Partial<typeof SEM_FILTRO>) => ids(filtra(LISTA, { ...SEM_FILTRO, ...x }));
  expect(f({})).toEqual([1, 2, 3, 4]);
  expect(f({ projeto: "loja" })).toEqual([2, 3]);
  expect(f({ papel: "juiz" })).toEqual([2]);
  expect(f({ modelo: "claude-sonnet-5-5" }), "modelo olha todos os que a execução usou").toEqual([1, 3, 4]);
  expect(f({ cobranca: "unknown" })).toEqual([4]);
  expect(f({ calculado: true })).toEqual([1, 2, 3, 4]);
  expect(f({ modelo: "claude-opus-5-5", calculado: true }), "o custo que conta é o do modelo escolhido").toEqual([]);
  expect(f({ projeto: "loja", papel: "supervisor", modelo: "claude-opus-5-5", cobranca: "subscription" })).toEqual([3]);
  expect(f({ projeto: "loja", cobranca: "unknown" })).toEqual([]);
});

test("OP-2: a busca olha título e projeto, sem caixa, sem acento e sem os espaços das pontas", () => {
  const f = (busca: string) => ids(filtra(LISTA, { ...SEM_FILTRO, busca }));
  expect(f("REVISAO")).toEqual([1]);
  expect(f("acao")).toEqual([4]);
  expect(f("  juiz ")).toEqual([2]);
  expect(f("   ")).toEqual([1, 2, 3, 4]);
  expect(f("nada disso")).toEqual([]);
  expect(f("(.*"), "não é expressão regular").toEqual([]);
});

test("OP-3: recentes, mais caras (sem custo no fim) e nome, sem mexer na lista recebida", () => {
  const antes = ids(LISTA);
  expect(ids(ordena(LISTA, "recentes"))).toEqual([4, 3, 2, 1]);
  expect(ids(ordena(LISTA, "caras"))).toEqual([4, 3, 1, 2]);
  expect(ids(ordena([op(5, { nanoUsd: null, missing: 1 }), ...LISTA], "caras")), "sem custo no fim").toEqual([4, 3, 1, 2, 5]);
  expect(ids(ordena(LISTA, "nome"))).toEqual([4, 3, 2, 1]);
  expect(ids(LISTA)).toEqual(antes);
  // empate: a mais recente; mesma hora, o maior id
  const iguais = [op(7, { quando: "2026-12-22T09:00:00.000Z", nanoUsd: 5 }), op(9, { quando: "2026-12-22T09:00:00.000Z", nanoUsd: 5 }), op(8, { quando: "2026-12-22T11:00:00.000Z", nanoUsd: 5 })];
  for (const o of ["recentes", "caras"] as const) expect(ids(ordena(iguais, o)), o).toEqual([8, 9, 7]);
});

test("OP-4: soma e contagem; nulo só quando nenhuma tem custo", () => {
  const sem = op(6, { nanoUsd: null, missing: 1 });
  expect(soma([...LISTA, sem])).toEqual({ n: 5, nanoUsd: 1_000_000 + 90_000 + 7_000_000 + 5_000_000_000, semCusto: 1 });
  expect(soma([sem])).toEqual({ n: 1, nanoUsd: null, semCusto: 1 });
  expect(soma([])).toEqual({ n: 0, nanoUsd: null, semCusto: 0 });
  expect(soma([op(5, { nanoUsd: 0 })]).nanoUsd, "zero é custo calculado").toBe(0);
});

test("OP-5: toda opção oferecida devolve ao menos uma linha", () => {
  const o = opcoes(LISTA);
  expect(o).toEqual({ projetos: ["Ação Social", "agenda", "loja"], papeis: ["supervisor", "worker", "juiz"], modelos: ["claude-opus-5-5", "claude-sonnet-5-5", "gpt-6.3-astra"], cobrancas: ["subscription", "unknown"] });
  for (const projeto of o.projetos) expect(filtra(LISTA, { ...SEM_FILTRO, projeto }).length, projeto).toBeGreaterThan(0);
  for (const modelo of o.modelos) expect(filtra(LISTA, { ...SEM_FILTRO, modelo }).length, modelo).toBeGreaterThan(0);
  expect(opcoes([])).toEqual({ projetos: [], papeis: [], modelos: [], cobrancas: [] });
});

test("OP-7: com modelo escolhido, a operação conta só o que gastou nele, sem mexer na lista recebida", () => {
  const f = (modelo: string) => filtra(LISTA, { ...SEM_FILTRO, modelo }).find((o) => o.id === 3)!;
  const { porModelo, ...inteira } = LISTA[2]!;
  expect(f("claude-sonnet-5-5")).toMatchObject({ tokens: 700, nanoUsd: 7_000_000, missing: 0, calls: 5, modelos: inteira.modelos });
  expect(f("claude-opus-5-5")).toMatchObject({ tokens: 200, nanoUsd: null, missing: 4, calls: 4 });
  expect(filtra(LISTA, SEM_FILTRO).find((o) => o.id === 3), "sem modelo escolhido, ela inteira").toMatchObject(inteira);
  expect(LISTA[2]).toMatchObject(inteira);
  expect(soma(filtra(LISTA, { ...SEM_FILTRO, modelo: "claude-sonnet-5-5" })).nanoUsd).toBe(1_000_000 + 7_000_000 + 5_000_000_000);
});

test("OP-6: páginas de 50, sem repetir nem pular; fora do intervalo vai para a mais próxima", () => {
  const muitas = Array.from({ length: 120 }, (_, i) => op(i + 1));
  const p = [0, 1, 2].map((n) => pagina(muitas, n));
  expect(p.map((x) => [x.de, x.ate, x.paginas, x.linhas.length])).toEqual([[1, 50, 3, 50], [51, 100, 3, 50], [101, 120, 3, 20]]);
  expect(new Set(p.flatMap((x) => ids(x.linhas))).size).toBe(120);
  expect([pagina(muitas, 99).p, pagina(muitas, -1).p]).toEqual([2, 0]);
  expect(pagina([], 0)).toEqual({ linhas: [], p: 0, paginas: 1, de: 0, ate: 0 });
});
