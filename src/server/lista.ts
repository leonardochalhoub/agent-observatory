// F18a listas-dados: a lista que cada cartão do Dashboard abre. Só lê o banco. Cada total sai da mesma conta do cartão
// (resumoPorFactory, trabalhoDeAgente, primeiraTentativa e contaDe do Dashboard, e a coluna Concluída do quadro).
import { periodRange } from "../lib/period";
import { contaDe, PERIODOS, primeiraTentativa, type Folha, type Periodo } from "./dashboard";
import type { Db } from "./db";
import { donasDe, intervaloDoPedido, SEM_FACTORY, type DeclaradaFactory } from "./factories";
import { calls, group, metric, nomesDasExecucoes, repositorios, resumoPorFactory } from "./metrics";
import { quadro } from "./quadro";
import { trabalhoDeAgente } from "./tokenomics";

export const TIPOS = ["custo", "agentes", "tarefas", "aceite", "horas"] as const;
export type Tipo = (typeof TIPOS)[number];
const PARTES = ["todas", "bots"] as const;
export type Parte = (typeof PARTES)[number];

export interface Pedido {
  tipo: Tipo;
  /** `bots` (a parte Sem factory) só existe em `horas` */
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
  | { linhas: LinhaTarefa[]; total: { n: number } }
  | { linhas: LinhaFolha[]; total: { aceitas: number; n: number } }
  | { linhas: LinhaHoras[]; total: { ms: number | null } };

type Trecho = { from: Date; to: Date };

/** Lê a consulta da lista. Tipo, parte, período ou factory que não existem dão `null` (a rota responde 400). Sem período, a semana. */
export function lePedido(q: URLSearchParams, declaradas: readonly string[]): Pedido | null {
  const tipo = TIPOS.find((t) => t === q.get("tipo"));
  if (tipo === undefined) return null;
  const parte = PARTES.find((p) => p === (q.get("parte") ?? "todas"));
  if (parte === undefined || (parte === "bots" && tipo !== "horas")) return null;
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
  const { dona, declaradas } = donasDe(db);
  const atual = periodRange(pedido.periodo, agora, pedido.custom ?? undefined);
  switch (pedido.tipo) {
    // o cartão Agentes e o Equivalente em API contam as mesmas sessões
    case "custo":
    case "agentes":
      return sessoes(db, pedido, atual, dona, declaradas);
    case "tarefas":
      return tarefas(db, pedido, agora);
    case "aceite":
      return aceites(db, pedido, atual, dona);
    case "horas":
      return horas(db, pedido, atual, dona, declaradas);
  }
}

/** A factory da linha passa no filtro do pedido (sem filtro, todas). */
const daFactory = (pedido: Pedido, id: string): boolean => pedido.factory === null || pedido.factory === id;

/** Ordem de tempo (texto ISO, do mais antigo ao mais novo); no empate, pela chave. */
const porTempo = (a: string, b: string, chaveA: string | number, chaveB: string | number): number =>
  a === b ? (chaveA < chaveB ? -1 : chaveA > chaveB ? 1 : 0) : a < b ? -1 : 1;

function sessoes(db: Db, pedido: Pedido, atual: Trecho, dona: Map<number, string>, declaradas: DeclaradaFactory[]): Resposta {
  // o total e o de cada factory saem de resumoPorFactory, a conta do cartão Agentes e do Equivalente em API
  const conta = resumoPorFactory(db, atual, dona, declaradas);
  const resumo = pedido.factory === null ? conta.total : conta.porFactory[pedido.factory];
  const list = calls(db, "ts >= ? AND ts < ?", atual.from.toISOString(), atual.to.toISOString()).filter((c) => daFactory(pedido, dona.get(c.runId) ?? SEM_FACTORY));
  const porSessao = [...group(list, (c) => c.runId)];
  const ids = porSessao.map(([id]) => id);
  const agentes = new Map((db.raw.prepare("SELECT id, external_id FROM run WHERE id IN (SELECT value FROM json_each(?))").all(JSON.stringify(ids)) as { id: number; external_id: string }[]).map((r) => [r.id, r.external_id]));
  const projetos = repositorios(db);
  const nomes = nomesDasExecucoes(db, ids);
  const linhas = porSessao.map(([id, chamadas]): LinhaSessao => {
    const m = metric(chamadas);
    return {
      id,
      // toda sessão com chamada é uma execução do banco: o nome sempre existe
      titulo: nomes.get(id)!,
      agente: agentes.get(id) ?? null,
      projeto: projetos.get(id) ?? null,
      factoryId: dona.get(id) ?? SEM_FACTORY,
      data: chamadas.map((c) => c.ts ?? "").reduce((a, t) => (t < a ? t : a)),
      // a sessão com uma chamada sem preço não tem custo calculado: `null`, nunca a soma pela metade
      custo: m.missing === 0 ? m.nanoUsd : null,
    };
  });
  linhas.sort((a, b) => porTempo(a.data, b.data, a.id, b.id));
  return { linhas, total: { n: resumo.metric.agents, nanoUsd: resumo.metric.nanoUsd } };
}

function tarefas(db: Db, pedido: Pedido, agora: Date): Resposta {
  // a coluna Concluída do quadro: as mesmas tarefas, uma vez cada, sem as que estão em Revisão
  const concluidas = quadro(db, pedido.periodo, agora, pedido.custom ?? undefined).colunas.flatMap((c) => (c.id === "concluida" ? c.cartoes : []));
  const linhas = concluidas
    .filter((c) => daFactory(pedido, c.factoryId))
    .map((c): LinhaTarefa => ({ numero: c.numero, titulo: c.titulo, factoryId: c.factoryId, fim: c.desde }));
  linhas.sort((a, b) => porTempo(a.fim ?? "", b.fim ?? "", a.numero, b.numero));
  return { linhas, total: { n: linhas.length } };
}

function aceites(db: Db, pedido: Pedido, atual: Trecho, dona: Map<number, string>): Resposta {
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

function horas(db: Db, pedido: Pedido, atual: Trecho, dona: Map<number, string>, declaradas: DeclaradaFactory[]): Resposta {
  // as horas de agente de cada factory: o mesmo mapa que o cartão Tempo dos agentes soma
  const trabalho = trabalhoDeAgente(db, atual, dona);
  const ids = [...new Set([...declaradas.map((d) => d.id), SEM_FACTORY, ...Object.keys(trabalho)])];
  const escolhidas = pedido.parte === "bots" ? [SEM_FACTORY] : ids;
  const linhas = escolhidas.filter((id) => daFactory(pedido, id)).map((id): LinhaHoras => ({ factoryId: id, ms: trabalho[id] ?? 0 }));
  // a parte bots com uma factory escolhida não tem número: `null`, nunca zero
  const semNumero = pedido.parte === "bots" && pedido.factory !== null && pedido.factory !== SEM_FACTORY;
  return { linhas, total: { ms: semNumero ? null : linhas.reduce((s, l) => s + l.ms, 0) } };
}
