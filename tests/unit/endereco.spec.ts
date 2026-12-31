// R-1: o endereço interno é em português; o visível sai no idioma escolhido. Só os segmentos do caminho mudam.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { canonico, local } from "../../src/lib/endereco";

/** interno, espanhol, inglês */
const TABELA: [string, string, string][] = [
  ["/", "/", "/"],
  ["/agentes", "/agentes", "/agents"],
  ["/bots", "/bots", "/bots"],
  ["/desempenho", "/desempeno", "/performance"],
  ["/execucoes", "/ejecuciones", "/runs"],
  ["/linhagem", "/linaje", "/lineage"],
  ["/ingestao", "/ingesta", "/ingestion"],
  ["/tarefas", "/tareas", "/tasks"],
  ["/tarefas/10", "/tareas/10", "/tasks/10"],
  ["/tarefas/10/tempo", "/tareas/10/tempo", "/tasks/10/tempo"],
  ["/tipos-de-tarefas", "/tipos-de-tareas", "/task-types"],
  ["/vigia", "/vigia", "/watcher"],
  ["/teste-simples", "/teste-simples", "/teste-simples"],
  ["/agile", "/agile", "/agile"],
  ["/agile/epicos/horta", "/agile/epicas/horta", "/agile/epics/horta"],
  ["/factories", "/factories", "/factories"],
  ["/factories/horta", "/factories/horta", "/factories/horta"],
  ["/factory-school", "/factory-school", "/factory-school"],
  ["/finops", "/finops", "/finops"],
  ["/tokenomics", "/tokenomics", "/tokenomics"],
  ["/traces", "/traces", "/traces"],
  ["/traces/abc-1", "/traces/abc-1", "/traces/abc-1"],
  // id ou chave igual a um segmento traduzível não muda
  ["/factories/tarefas", "/factories/tarefas", "/factories/tarefas"],
  ["/traces/execucoes", "/traces/execucoes", "/traces/execucoes"],
  ["/agile/epicos/vigia", "/agile/epicas/vigia", "/agile/epics/vigia"],
  // query e hash ficam iguais
  ["/tarefas?factory=horta", "/tareas?factory=horta", "/tasks?factory=horta"],
  ["/execucoes?volta=/tarefas#/vigia", "/ejecuciones?volta=/tarefas#/vigia", "/runs?volta=/tarefas#/vigia"],
  ["/tarefas/10#spec", "/tareas/10#spec", "/tasks/10#spec"],
  ["/agile?visao=epicos", "/agile?visao=epicos", "/agile?visao=epicos"],
  ["/?run=3", "/?run=3", "/?run=3"],
  ["/lista/custo?periodo=semana", "/lista/custo?periodo=semana", "/list/custo?periodo=semana"],
];

const INTACTOS = ["/api/tarefas/10", "/api/agentes?x=1", "https://exemplo.invalid/tarefas", "//exemplo.invalid/tarefas", "#tarefas", "?volta=/tarefas"];

describe("local e canonico", () => {
  test.each(TABELA)("%s", (interno, es, en) => {
    expect([local(interno, "pt"), local(interno, "es"), local(interno, "en")]).toEqual([interno, es, en]);
    // ida e volta, aceitando qualquer um dos três
    for (const visivel of [interno, es, en]) expect(canonico(visivel), visivel).toBe(interno);
  });

  test.each(INTACTOS)("%s fica igual", (url) => {
    for (const i of ["pt", "es", "en"] as const) expect(local(url, i), i).toBe(url);
    expect(canonico(url)).toBe(url);
  });
});

test("toda pasta de página de src/app tem slug definido na tabela e vai e volta", () => {
  const paginas = (readdirSync(join(__dirname, "..", "..", "src", "app"), { recursive: true }) as string[])
    .filter((f) => /(^|\/)page\.tsx$/.test(f))
    // [id], [numero] e [chave] viram um valor de exemplo
    .map((f) => `/${f.replace(/\/?page\.tsx$/, "")}`.replace(/\[\w+\]/g, "x1"));
  // o /tempo da página de uma tarefa fica depois do id e não muda o slug
  const forma = (u: string) => u.replace(/^(\/(?:tarefas|traces|factories|agile\/epicos|lista))\/[^/]+(\/tempo)?$/, "$1/x1$2");
  const definidas = new Set(TABELA.map(([interno]) => forma(interno)));
  expect(paginas.filter((p) => !definidas.has(p))).toEqual([]);
  for (const p of paginas) for (const i of ["es", "en"] as const) expect(canonico(local(p, i)), `${i} ${p}`).toBe(p);
});
