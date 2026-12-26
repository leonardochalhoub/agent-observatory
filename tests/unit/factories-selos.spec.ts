// factories-selos: o que sobrava em português na aba Factories em inglês e espanhol (faixa do topo, selos das tarefas,
// botão de erro, nome do grupo de período e os textos do servidor em "Sem factory"). Dados inventados.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";
import { ListaDeFactories, PaginaDaFactory } from "../../src/components/Factories";
import { define } from "../../src/lib/idioma";

const busca = vi.hoisted(() => ({ atual: {} as { data: unknown; falhou: boolean } }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("../../src/components/data", () => ({
  useBusca: () => ({ ...busca.atual, tentar: () => {}, certo: null }),
  useLiveCalmo: () => 0,
}));

const ESTADOS = ["planned", "in_progress", "needs_you", "waiting", "done", "canceled"];
const factory = (id: string, nome: string, over: object = {}) => ({
  id, nome, resumo: "Cuida da horta.", repos: [], estado: "sem-registro", agentesAgora: 0, ultimaAtividade: null, concluidas: 0,
  execucoes: 0, nanoUsd: null, semPreco: 0, tokens: null, tarefas: [], partes: [], listas: { execucoes: 0, traces: 0 }, ...over,
});
const tarefas = ESTADOS.map((estado, i) => ({ numero: i + 1, titulo: `Canteiro ${i + 1}`, estado, atualizadaEm: null, execucoes: 0, agora: false, marcos: { pedida: null, comecou: null, esperandoVoce: null, esperando: null, ultimoSinal: null, concluida: null, cancelada: null } }));
const parte = (nome: string) => ({ nome, execucoes: 1, nanoUsd: null, semPreco: 0, tokens: null });
const RESPOSTA = {
  periodo: { chave: "mes", rotulo: "01/11/2026 a 30/11/2026" },
  avisos: [],
  factories: [factory("horta", "Horta", { estado: "trabalhando", tarefas }), factory("padaria", "Padaria de Bairro")],
  sem: factory("sem-factory", "Sem factory", {
    resumo: "O que não é de nenhuma factory declarada.",
    partes: ["Conversas com os bots", "Agentes sem SUPERVISOR conhecido", "Outras pastas"].map(parte),
  }),
};

const ESPERADO = {
  en: {
    topo: "1 of 2 factories",
    selos: ["Planned", "In progress", "Waiting for you", "Waiting", "Done", "Canceled"],
    periodo: "Period",
    denovo: "Try again",
    resumo: "Not part of any declared factory.",
    partes: ["Conversations with the bots", "Agents with no known SUPERVISOR", "Other folders"],
  },
  es: {
    topo: "1 de 2 factories",
    selos: ["Planificada", "En curso", "Esperando tu respuesta", "En espera", "Completada", "Cancelada"],
    periodo: "Período",
    denovo: "Reintentar",
    resumo: "Lo que no es de ninguna factory declarada.",
    partes: ["Conversaciones con los bots", "Agentes sin SUPERVISOR conocido", "Otras carpetas"],
  },
} as const;

const tela = (pagina: ReturnType<typeof createElement>, falhou = false) => {
  busca.atual = { data: falhou ? null : RESPOSTA, falhou };
  return renderToStaticMarkup(pagina);
};
const lista = () => createElement(ListaDeFactories);
const pagina = (id: string) => createElement(PaginaDaFactory, { id });
const selos = (html: string) => [...html.matchAll(/data-testid="factory-tarefa-estado"[^>]*><span aria-hidden="true">[^<]*<\/span>([^<]*)</g)].map((m) => m[1]);
const nomes = (html: string) => [...html.matchAll(/class="factory-parte-nome">([^<]*)</g)].map((m) => m[1]);

afterEach(() => define("pt"));

for (const idioma of ["en", "es"] as const) {
  const e = ESPERADO[idioma];

  test(`FS-1 (${idioma}) a faixa do topo diz quantas trabalham no idioma`, () => {
    define(idioma);
    expect(tela(lista())).toContain(`<dd>${e.topo}</dd>`);
  });

  test(`FS-2 (${idioma}) os selos de estado das tarefas saem no idioma`, () => {
    define(idioma);
    // needs_you sobe para o começo: compara sem depender da ordem
    expect(selos(tela(pagina("horta"))).sort()).toEqual([...e.selos].sort());
  });

  test(`FS-3 (${idioma}) o botão de tentar de novo sai no idioma (o grupo de período, agora na faixa, é provado pelo PF-1)`, () => {
    define(idioma);
    for (const p of [lista(), pagina("horta")]) {
      const html = tela(p, true);
      expect(html).toContain(`>${e.denovo}</button>`);
    }
  });

  test(`FS-4 (${idioma}) em Sem factory, o resumo e as partes que vêm do servidor saem no idioma; nome e resumo do factories.yaml não mudam`, () => {
    define(idioma);
    const sem = tela(pagina("sem-factory"));
    expect(sem).toContain(`>${e.resumo}</p>`);
    expect(nomes(sem)).toEqual(e.partes);
    const todas = tela(lista());
    expect(todas).toContain(">Padaria de Bairro</a>");
    expect(todas).toContain(">Cuida da horta.</p>");
  });
}

test("FS-5 em português a tela mostra o que mostra hoje", () => {
  expect(tela(lista())).toContain("<dd>1 de 2 factories</dd>");
  expect(selos(tela(pagina("horta"))).sort()).toEqual(["Cancelada", "Concluída", "Em andamento", "Esperando", "Esperando você", "Planejada"]);
  expect(nomes(tela(pagina("sem-factory")))).toEqual(["Conversas com os bots", "Agentes sem SUPERVISOR conhecido", "Outras pastas"]);
});
