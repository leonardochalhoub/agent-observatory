// F18a listas-dados: a lista que cada cartão do Dashboard abre. Só lê o banco. Cada total sai da mesma conta do cartão
// (resumoPorFactory, trabalhoDeAgente, primeiraTentativa e contaDe do Dashboard, e a coluna Concluída do quadro).
import { periodRange } from "../lib/period";
import { botDaPasta, identidade, emOrdemDeUso, indiceDeNascimentos, leRegistros, tipoDaSessao, type NascimentoDaSessao, type OrigemNome, type TipoDeSessao } from "./agentes";
import { loadConfig } from "./config";
import { contaDe, dashboard, PERIODOS, primeiraTentativa, type Folha, type Periodo } from "./dashboard";
import type { Db } from "./db";
import { lerNascimentos } from "./derive";
import { donasDe, intervaloDoPedido, SEM_FACTORY, type DeclaradaFactory } from "./factories";
import { calls, group, metric, nomesDasExecucoes, primeirosPedidos, resumoPorFactory, type Call } from "./metrics";
import { papeisDoGrafo } from "./papeis";
import { quadro } from "./quadro";
import { trabalhoDeAgente } from "./tokenomics";

export const TIPOS = ["custo", "agentes", "tarefas", "aceite", "horas"] as const;
export type Tipo = (typeof TIPOS)[number];
const PARTES = ["agentes", "conversas", "total", "semVinculo"] as const;
export type Parte = (typeof PARTES)[number];

export interface Pedido {
  tipo: Tipo;
  /** Parcela de horas; os aliases `bots` e `todas` são normalizados na leitura. */
  parte: Parte;
  periodo: Periodo | "intervalo";
  /** os dois dias incluídos (aaaa-mm-dd) quando o período é `intervalo`; senão `null` */
  custom: { from: string; to: string } | null;
  /** id de uma factory declarada, ou `sem-factory`; `null` quer dizer todas */
  factory: string | null;
}

/** Uma sessão com chamada no período. `custo` é `null` quando alguma chamada dela não tem preço. */
export interface LinhaSessao {
  id: number;
  /** o nome da execução (a mesma regra da lista de Execuções); nunca o identificador da sessão */
  titulo: string;
  /** o identificador da sessão (o mesmo que a fonte mostra) */
  agente: string | null;
  projeto: string | null;
  factoryId: string;
  /** a primeira chamada da sessão no período (ISO, como o banco guarda) */
  data: string;
  custo: number | null;
}
export interface LinhaTarefa {
  numero: number;
  titulo: string;
  factoryId: string;
  /** o instante em que a tarefa terminou */
  fim: string | null;
}
/** Uma linha da lista Agentes: a identidade da sessão, cada campo com a origem ou o motivo da falta (`null` ou lista vazia). */
export interface LinhaAgente {
  id: number;
  /** o identificador da sessão (o mesmo que a fonte mostra) */
  sessaoId: string;
  projeto: string | null;
  factoryId: string;
  /** a primeira chamada da sessão no período (ISO, como o banco guarda) */
  data: string;
  custo: number | null;
  /** vínculo da Factory (registro ou nascimento), linha Papel exata da primeira mensagem ou pasta de bot; nunca o nome da execução */
  nome: string | null;
  origem: OrigemNome | null;
  motivoNome: string | null;
  /** o tipo da sessão pelo vínculo factual (executor do laço, subagente, conversa de bot ou conversa solta); dito com ou sem nome */
  tipoSessao: TipoDeSessao;
  /** o título da tarefa (nome da execução), em campo próprio */
  tituloTarefa: string | null;
  papel: string | null;
  especialidade: string | null;
  motivoEspecialidade: string | null;
  /** os modelos das chamadas, na ordem de uso, sem repetir */
  modelos: string[];
  motivoModelo: string | null;
  /** os esforços das chamadas, como a fonte os grava (low, medium, high, xhigh, max), na ordem de uso */
  esforcos: string[];
  motivoEsforco: string | null;
}
export interface LinhaFolha {
  folha: string;
  factoryId: string;
  /** a primeira tentativa da folha (ISO) */
  data: string;
  aceita: boolean;
}
export interface LinhaHoras {
  factoryId: string;
  ms: number;
}
export type Resposta =
  | { linhas: LinhaSessao[]; total: { n: number; nanoUsd: number | null } }
  | { linhas: LinhaAgente[]; total: { n: number; nanoUsd: number | null } }
  | { linhas: LinhaTarefa[]; total: { n: number } }
  | { linhas: LinhaFolha[]; total: { aceitas: number; n: number } }
  | { linhas: LinhaHoras[]; total: { ms: number | null } };

type Trecho = { from: Date; to: Date };

/** Lê a consulta da lista. Tipo, parte, período ou factory que não existem dão `null` (a rota responde 400). Sem período, a semana. */
export function lePedido(q: URLSearchParams, declaradas: readonly string[]): Pedido | null {
  const tipo = TIPOS.find((t) => t === q.get("tipo"));
  if (tipo === undefined) return null;
  const recebida = q.get("parte") ?? "total";
  const parte = recebida === "bots" ? "conversas" : recebida === "todas" ? "total" : PARTES.find((p) => p === recebida);
  if (parte === undefined || (q.has("parte") && tipo !== "horas")) return null;
  const raw = q.get("periodo") ?? "semana";
  const custom = raw === "intervalo" ? intervaloDoPedido(q) : null;
  if (raw === "intervalo" && custom === null) return null;
  const periodo = raw === "intervalo" ? "intervalo" : PERIODOS.find((p) => p === raw);
  if (periodo === undefined) return null;
  const factory = q.get("factory");
  if (factory !== null && factory !== SEM_FACTORY && !declaradas.includes(factory)) return null;
  return { tipo, parte, periodo, custom, factory };
}

/** A lista de um cartão: as linhas somam no total, e o total é o número que o cartão mostra. */
export function lista(db: Db, pedido: Pedido, agora: Date): Resposta {
  const { dona, declaradas, projetos } = donasDe(db);
  const atual = periodRange(pedido.periodo, agora, pedido.custom ?? undefined);
  switch (pedido.tipo) {
    // o cartão Agentes e o Equivalente em API contam as mesmas sessões
    case "custo":
    case "agentes":
      return sessoes(db, pedido, atual, dona, declaradas, projetos);
    case "tarefas":
      return tarefas(db, pedido, agora);
    case "aceite":
      return aceites(db, pedido, atual, dona);
    case "horas":
      return horas(db, pedido, atual, dona, declaradas, agora);
  }
}

/** A factory da linha passa no filtro do pedido (sem filtro, todas). */
const daFactory = (pedido: Pedido, id: string): boolean => pedido.factory === null || pedido.factory === id;

/** Ordem de tempo (texto ISO, do mais antigo ao mais novo); no empate, pela chave. */
const porTempo = (a: string, b: string, chaveA: string | number, chaveB: string | number): number =>
  a === b ? (chaveA < chaveB ? -1 : chaveA > chaveB ? 1 : 0) : a < b ? -1 : 1;

/** Linhas por sessão no período, de agentes ou de custo, com o total igual ao do cartão. */
function sessoes(db: Db, pedido: Pedido, atual: Trecho, dona: Map<number, string>, declaradas: DeclaradaFactory[], projetos: Map<number, string>): Resposta {
  // o total e o de cada factory saem de resumoPorFactory, a conta do cartão Agentes e do Equivalente em API
  const conta = resumoPorFactory(db, atual, dona, declaradas);
  const resumo = pedido.factory === null ? conta.total : conta.porFactory[pedido.factory];
  const list = calls(db, "ts >= ? AND ts < ?", atual.from.toISOString(), atual.to.toISOString()).filter((c) => daFactory(pedido, dona.get(c.runId) ?? SEM_FACTORY));
  const porSessao = [...group(list, (c) => c.runId)];
  const total = { n: resumo.metric.agents, nanoUsd: resumo.metric.nanoUsd };
  // a lista Agentes mostra a identidade de cada sessão; a de custo, o custo. As mesmas sessões e o mesmo total.
  return pedido.tipo === "agentes" ? { linhas: linhasAgentes(db, porSessao, dona, projetos), total } : { linhas: linhasCusto(db, porSessao, dona, projetos), total };
}

/** A data da sessão é a da primeira chamada no período. */
const primeiraChamada = (chamadas: Call[]): string => chamadas.map((c) => c.ts ?? "").reduce((a, t) => (t < a ? t : a));

/** O custo da sessão: `null` quando alguma chamada dela não tem preço (nunca a soma pela metade). */
function custoDaSessao(chamadas: Call[]): number | null {
  const m = metric(chamadas);
  return m.missing === 0 ? m.nanoUsd : null;
}

/** Linhas de custo por sessão, da mais antiga para a mais nova. */
function linhasCusto(db: Db, porSessao: [number, Call[]][], dona: Map<number, string>, projetos: Map<number, string>): LinhaSessao[] {
  const ids = porSessao.map(([id]) => id);
  const agentes = new Map((db.raw.prepare("SELECT id, external_id FROM run WHERE id IN (SELECT value FROM json_each(?))").all(JSON.stringify(ids)) as { id: number; external_id: string }[]).map((r) => [r.id, r.external_id]));
  const nomes = nomesDasExecucoes(db, ids);
  const linhas = porSessao.map(([id, chamadas]): LinhaSessao => ({
    id,
    // toda sessão com chamada é uma execução do banco: o nome sempre existe
    titulo: nomes.get(id)!,
    agente: agentes.get(id) ?? null,
    projeto: projetos.get(id) ?? null,
    factoryId: dona.get(id) ?? SEM_FACTORY,
    data: primeiraChamada(chamadas),
    custo: custoDaSessao(chamadas),
  }));
  linhas.sort((a, b) => porTempo(a.data, b.data, a.id, b.id));
  return linhas;
}

/** A linha de cada sessão da lista Agentes: identidade por `identidade`, papel do grafo, título da execução e modelos e esforços em uso. */
function linhasAgentes(db: Db, porSessao: [number, Call[]][], dona: Map<number, string>, projetos: Map<number, string>): LinhaAgente[] {
  const ids = porSessao.map(([id]) => id);
  const execucoes = new Map((db.raw.prepare("SELECT id, external_id, cwd FROM run WHERE id IN (SELECT value FROM json_each(?))").all(JSON.stringify(ids)) as RunDaSessao[]).map((r): [number, RunDaSessao] => [r.id, r]));
  // o papel sai do grafo inteiro, como o cartão Agentes: um supervisor fora do período e da factory também conta
  const papeis = papeisDoGrafo(db, db.raw.prepare("SELECT id, role, papel FROM run").all() as RunDoGrafo[]);
  // a abertura de cada sessão da lista é lida uma vez: o título e a identidade usam o mesmo 1º pedido
  const pedidos = primeirosPedidos(db, ids);
  const titulos = nomesDasExecucoes(db, ids, pedidos);
  const { vinculos, executores } = vinculosDaFactory(db);
  const spawns = subagentesDe(db, ids);
  const linhas = porSessao.map(([id, chamadas]): LinhaAgente => {
    const run = execucoes.get(id);
    // a chamada sempre tem a execução dela no banco: sem ela, o dado está quebrado e a resposta falha em vez de inventar a linha
    if (!run) throw new Error(`execução ${id} sem linha na tabela run`);
    const ident = identidade(run.external_id, run.cwd, pedidos.get(id) ?? null, vinculos);
    const modelos = emOrdemDeUso(chamadas, (c) => c.model);
    const esforcos = emOrdemDeUso(chamadas, (c) => c.effort);
    return {
      id,
      sessaoId: run.external_id,
      projeto: projetos.get(id) ?? null,
      factoryId: dona.get(id) ?? SEM_FACTORY,
      data: primeiraChamada(chamadas),
      custo: custoDaSessao(chamadas),
      nome: ident.nome,
      origem: ident.origem,
      motivoNome: ident.motivoNome,
      tipoSessao: tipoDaSessao({ executorDoLaco: executores.has(run.external_id), subagente: spawns.has(id), bot: botDaPasta(run.cwd) !== null }),
      tituloTarefa: titulos.get(id) ?? null,
      // a presença em executores[] da Factory prova o papel de worker, mesmo sem papel no grafo
      papel: executores.has(run.external_id) ? "worker" : (papeis.get(id) ?? null),
      especialidade: ident.especialidade,
      motivoEspecialidade: ident.motivoEspecialidade,
      modelos,
      motivoModelo: modelos.length > 0 ? null : "sem modelo nas chamadas do período",
      esforcos,
      motivoEsforco: esforcos.length > 0 ? null : "sem esforço nas chamadas do período",
    };
  });
  linhas.sort((a, b) => porTempo(a.data, b.data, a.id, b.id));
  return linhas;
}

/** A execução de uma sessão, só as colunas que a identidade lê. (`type`, não `interface`: o cast da linha do banco exige a assinatura implícita.) */
type RunDaSessao = {
  id: number;
  external_id: string;
  cwd: string | null;
};

/** Uma execução do banco, só as colunas que o grafo de papéis lê. */
type RunDoGrafo = { id: number; role: string | null; papel: string | null };

/**
 * O que a Factory declara deste pedido: o nome de cada sessão (o `agentes` de cada linha `registro`, do repositório dela, e o
 * registro de nascimento da configuração) e as sessões dos executores do laço. Lidos uma vez por pedido, sem cache entre
 * pedidos. O nascimento vale mais que o registro no nome.
 */
function vinculosDaFactory(db: Db): { vinculos: Map<string, NascimentoDaSessao>; executores: Set<string> } {
  const corpos = (db.raw.prepare("SELECT body FROM event WHERE type = 'registro' AND run_id IN (SELECT id FROM run WHERE source = 'fabrica') ORDER BY ts, id").all() as { body: string | null }[]).map((r) => r.body);
  const { agentes, executores } = leRegistros(corpos);
  const nascimento = loadConfig().nascimentos;
  const nascidos = nascimento ? indiceDeNascimentos(lerNascimentos(nascimento)) : new Map<string, NascimentoDaSessao>();
  return { vinculos: new Map([...agentes, ...nascidos]), executores };
}

/** As sessões da lista que são filhas de um spawn provado no banco: `edge` de spawn, não inferida e ainda com a prova na origem. Uma consulta, em lote. */
function subagentesDe(db: Db, ids: number[]): Set<number> {
  const filhas = db.raw.prepare("SELECT DISTINCT to_id FROM edge WHERE kind = 'spawn' AND inferred = 0 AND origin_removed = 0 AND to_id IN (SELECT value FROM json_each(?))").all(JSON.stringify(ids)) as { to_id: number }[];
  return new Set(filhas.map((r) => r.to_id));
}

/** Tarefas concluídas do período no quadro, sem as que estão em Revisão. */
function tarefas(db: Db, pedido: Pedido, agora: Date): Resposta {
  // a coluna Concluída do quadro: as mesmas tarefas, uma vez cada, sem as que estão em Revisão
  const concluidas = quadro(db, pedido.periodo, agora, pedido.custom ?? undefined).colunas.flatMap((c) => (c.id === "concluida" ? c.cartoes : []));
  const linhas = concluidas
    .filter((c) => daFactory(pedido, c.factoryId))
    .map((c): LinhaTarefa => ({ numero: c.numero, titulo: c.titulo, factoryId: c.factoryId, fim: c.desde }));
  linhas.sort((a, b) => porTempo(a.fim ?? "", b.fim ?? "", a.numero, b.numero));
  return { linhas, total: { n: linhas.length } };
}

/** Primeira tentativa de cada folha no período, com quantas foram aceitas. */
function aceites(db: Db, pedido: Pedido, atual: Trecho, dona: Map<number, string>): Resposta {
  /** Factory da folha, ou "sem factory". */
  const factoryDe = (f: Folha): string => dona.get(f.runId) ?? SEM_FACTORY;
  // o cartão Aceitas na 1ª tentativa: a primeira tentativa de cada folha, contada no período
  const folhas = primeiraTentativa(db).filter((f) => daFactory(pedido, factoryDe(f)));
  const total = contaDe(folhas, atual);
  const linhas = folhas
    .filter((f) => f.at >= atual.from.getTime() && f.at < atual.to.getTime())
    .map((f): LinhaFolha => ({ folha: f.nome, factoryId: factoryDe(f), data: new Date(f.at).toISOString(), aceita: f.aceita }));
  linhas.sort((a, b) => porTempo(a.data, b.data, a.folha, b.folha));
  return { linhas, total: { aceitas: total.aceitas, n: total.total } };
}

/** Horas de agente (ms) e custo (centavos) por factory, conforme a parte pedida; custo `null` sem preço. */
function horas(db: Db, pedido: Pedido, atual: Trecho, dona: Map<number, string>, declaradas: DeclaradaFactory[], agora: Date): Resposta {
  // as horas de agente de cada factory: o mesmo mapa que o cartão Tempo dos agentes soma
  const trabalho = trabalhoDeAgente(db, atual, dona);
  const ids = [...new Set([...declaradas.map((d) => d.id), SEM_FACTORY, ...Object.keys(trabalho)])];
  // O cartão já fecha horas e centavos por origem num rateio global. Reusar esse resultado mantém os arredondamentos iguais.
  const painel = dashboard(db, pedido.periodo, agora, undefined, dona, pedido.custom ?? undefined);
  const recorte = pedido.factory === null || pedido.parte === "semVinculo" ? painel : painel.porFactory[pedido.factory];
  const origens = recorte?.origens;
  if (!origens) return { linhas: [], total: { ms: null, centavos: null } } as Resposta;
  const escolhidas = pedido.parte === "semVinculo" ? [SEM_FACTORY] : ids.filter((id) => daFactory(pedido, id));
  /** Soma duas origens em ms e centavos; centavos `null` se uma delas não tiver. */
  const soma = (a: { horas: number; custoCentavos: number | null }, b: { horas: number; custoCentavos: number | null }) => ({
    ms: (a.horas + b.horas) * 3_600_000,
    centavos: a.custoCentavos === null || b.custoCentavos === null ? null : a.custoCentavos + b.custoCentavos,
  });
  const selecionada = pedido.parte === "agentes" ? { ms: origens.agentes.horas * 3_600_000, centavos: origens.agentes.custoCentavos }
    : pedido.parte === "semVinculo" ? { ms: origens.semVinculo.horas * 3_600_000, centavos: origens.semVinculo.custoCentavos }
    : pedido.parte === "conversas" ? (pedido.factory === null ? soma(origens.conversasVinculadas, origens.semVinculo) : { ms: origens.conversasVinculadas.horas * 3_600_000, centavos: origens.conversasVinculadas.custoCentavos })
    : { ms: origens.total.horas * 3_600_000, centavos: origens.total.custoCentavos };
  const linhas = escolhidas.map((id): LinhaHoras => {
    if (id === SEM_FACTORY && (pedido.parte === "total" || pedido.parte === "conversas" || pedido.parte === "semVinculo")) return { factoryId: id, ms: painel.origens.semVinculo.horas * 3_600_000 };
    const porFactory = painel.porFactory[id]?.origens;
    const bloco = pedido.parte === "agentes" ? porFactory?.agentes : pedido.parte === "conversas" ? porFactory?.conversasVinculadas : porFactory?.total;
    return { factoryId: id, ms: bloco ? bloco.horas * 3_600_000 : trabalho[id] ?? 0 };
  });
  return { linhas, total: { ms: selecionada.ms, centavos: selecionada.centavos } } as Resposta;
}
