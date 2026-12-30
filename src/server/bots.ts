// A conta dos bots (T345, parte 1): uma linha por bot, com as mesmas chamadas e somas do FinOps.
// Só lê. De `event` saem só `run_id`, `name` e a contagem: nenhum texto de conversa entra na resposta.
import { medidas, type Medida } from "../lib/medidas";
import { periodRange } from "../lib/period";
import type { PerguntaDaConta, TokensDaLinha } from "./agentes";
import type { Db } from "./db";
import { SEM_FACTORY } from "./factories";
import { calls, group, metric, type Call } from "./metrics";

export interface GastoDosBots {
  sessoes: number;
  chamadasModelo: number;
  tokens: TokensDaLinha | null;
  nanoUsd: number | null;
  semPreco: number;
}
export interface Chamado extends GastoDosBots {
  inferidas: number;
}
export interface SessaoRecente {
  inicio: string | null;
  duracaoMs: number | null;
  /** o primeiro de "Por modelo" daquela sessão */
  modelo: string | null;
  /** nomes de modelo distintos, sem o `null` */
  modelos: number;
  nanoUsd: number | null;
  semPreco: number;
}
export interface LinhaDoBot {
  nome: string;
  proprio: GastoDosBots;
  chamou: Chamado;
  modelos: { modelo: string | null; chamadas: number; tokens: TokensDaLinha; nanoUsd: number | null; semPreco: number }[];
  ultimaVez: string | null;
  onde: { projeto: string; agentes: number; provados: number; inferidos: number }[];
  ferramentas: { nome: string; chamadas: number }[];
  tarefas: { numero: number; titulo: string; estado: string | null; despachos: number }[];
  /** duração (ms) das sessões próprias com início e fim; `null` sem nenhuma */
  duracao: Medida | null;
  /** sessões próprias sem início ou fim válidos */
  semFim: number;
  /** agentes chamados direto, sem projeto declarado */
  semProjeto: number;
  /** até dez sessões próprias, a mais nova primeiro */
  recentes: SessaoRecente[];
}
export interface ContaDosBots {
  linhas: LinhaDoBot[];
  total: { proprio: GastoDosBots; chamou: Chamado };
  orcaLido: boolean;
}
export interface ApoioDosBots {
  /** execução → factory; sem ela, SEM_FACTORY */
  dona: Map<number, string>;
  /** execução → repositório (`repositorios(db)`) */
  projetos: Map<number, string>;
  tarefas: { numero: number; titulo: string; estado: string | null; bot: string; criadaEm: string | null; atualizadaEm: string | null; despachos: unknown[] }[];
}

interface Sessao {
  id: number;
  external_id: string;
  kind: string;
  role: string | null;
  parent_ext: string | null;
  started_at: string | null;
  ended_at: string | null;
}
interface Aresta {
  from_id: number;
  to_id: number;
  inferred: number;
}

/** O que as origens alcançam pelas arestas, em qualquer profundidade; cada nó é visitado uma vez (o grafo pode ter ciclo). */
function alcancados(origens: Iterable<number>, filhos: Map<number, Aresta[]>, soProvadas: boolean): Set<number> {
  const visitados = new Set(origens);
  const fila = [...visitados];
  for (let i = 0; i < fila.length; i++) {
    for (const a of filhos.get(fila[i]!) ?? []) {
      if ((soProvadas && a.inferred !== 0) || visitados.has(a.to_id)) continue;
      visitados.add(a.to_id);
      fila.push(a.to_id);
    }
  }
  return visitados;
}

/** Os tokens somados das chamadas, separados por categoria. */
const tokensDe = (list: Call[]): TokensDaLinha => {
  const { input, output, cacheWriteShort, cacheWriteLong, cacheRead } = metric(list).tokens;
  return { input, output, cacheWriteShort, cacheWriteLong, cacheRead };
};

/** Por modelo: maior custo primeiro, sem custo no fim; empate, mais chamadas e depois o nome. É a ordem da tela e da tabela. */
function modelosDe(list: Call[]): LinhaDoBot["modelos"] {
  /** Custo em nano dólar para ordenar; sem custo vale -1 e vai para o fim. */
  const custo = (m: { nanoUsd: number | null }) => m.nanoUsd ?? -1;
  return [...group(list, (c) => c.model)]
    .map(([modelo, g]) => {
      const m = metric(g);
      return { modelo, chamadas: m.calls, tokens: tokensDe(g), nanoUsd: m.nanoUsd, semPreco: m.missing };
    })
    .sort((a, b) => custo(b) - custo(a) || b.chamadas - a.chamadas || (a.modelo ?? "").localeCompare(b.modelo ?? ""));
}

/** Duração da sessão em ms: fim menos início; sem um dos dois, ou com fim antes do início, `null`. */
function duracaoDe(s: Sessao): number | null {
  if (s.started_at === null || s.ended_at === null) return null;
  const ms = Date.parse(s.ended_at) - Date.parse(s.started_at);
  return Number.isFinite(ms) && ms >= 0 ? ms : null;
}

/** A mais nova primeiro; sem início, por último. */
function maisNovaPrimeiro(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return Date.parse(b) - Date.parse(a);
}

/** O bot está no cadastro do Orca (`meta.orca`, campo `bots`); `null` = o cadastro não foi lido. */
function cadastro(db: Db): string[] | null {
  const valor = (db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string } | undefined)?.value;
  const bots = valor === undefined ? undefined : (JSON.parse(valor) as { bots?: Record<string, string> }).bots;
  return bots ? Object.values(bots) : null;
}

/** Conta dos bots no período e na factory: gasto próprio, o que cada um chamou, tarefas, ferramentas e o total. */
export function contaDosBots(db: Db, q: PerguntaDaConta, apoio: ApoioDosBots): ContaDosBots {
  const range = periodRange(q.period, q.now, q.from && q.to ? { from: q.from, to: q.to } : undefined);
  const [de, ate] = [range.from.toISOString(), range.to.toISOString()];
  /** Diz se a data cai no período; sem data, não. */
  const noPeriodo = (iso: string | null) => {
    const ms = iso === null ? NaN : Date.parse(iso);
    return ms >= range.from.getTime() && ms < range.to.getTime();
  };

  const sessoes = db.raw.prepare("SELECT id, external_id, kind, role, parent_ext, started_at, ended_at FROM run ORDER BY id").all() as unknown as Sessao[];
  const porId = new Map(sessoes.map((s) => [s.id, s]));
  const subagentesDe = group(
    sessoes.filter((s) => s.parent_ext !== null),
    (s) => s.parent_ext!,
  );
  const doPeriodo = group(calls(db, "ts >= ? AND ts < ?", de, ate), (c) => c.runId);
  const arestas = db.raw.prepare("SELECT from_id, to_id, inferred FROM edge WHERE kind = 'spawn'").all() as unknown as Aresta[];
  const filhos = group(arestas, (a) => a.from_id);

  /** Entra na conta: começou no período ou tem chamada nele; com factory, só as dela. */
  const daFactory = (id: number) => q.factory === undefined || (apoio.dona.get(id) ?? SEM_FACTORY) === q.factory;
  /** Diz se a sessão entra na conta: é da factory e tem chamada ou começou no período. */
  const entra = (id: number) => daFactory(id) && (doPeriodo.has(id) || noPeriodo(porId.get(id)?.started_at ?? null));
  /** As chamadas do período das sessões dadas. */
  const chamadasDe = (ids: number[]) => ids.flatMap((id) => doPeriodo.get(id) ?? []);
  /** Sessões, chamadas, tokens e custo em nano dólar do grupo; tokens `null` sem chamada. */
  const gasto = (ids: number[], quantasSessoes: number): GastoDosBots => {
    const list = chamadasDe(ids);
    const m = metric(list);
    return { sessoes: quantasSessoes, chamadasModelo: m.calls, tokens: list.length ? tokensDe(list) : null, nanoUsd: m.nanoUsd, semPreco: m.missing };
  };

  // as sessões próprias de cada bot (de qualquer data): as `bot` dele e os subagentes delas
  const proprias = new Map<string, Set<number>>();
  const botDaSessao = new Map<string, string>();
  /** O conjunto de sessões próprias do bot, criado se falta. */
  const propriasDe = (nome: string) => {
    let ids = proprias.get(nome);
    if (!ids) proprias.set(nome, (ids = new Set()));
    return ids;
  };
  for (const s of sessoes) {
    if (s.kind !== "bot" || !s.role) continue;
    botDaSessao.set(s.external_id, s.role);
    propriasDe(s.role).add(s.id);
  }
  for (const s of sessoes) {
    const bot = s.kind === "subagent" && s.parent_ext !== null ? botDaSessao.get(s.parent_ext) : undefined;
    if (bot !== undefined) propriasDe(bot).add(s.id);
  }
  // sessão própria de qualquer bot nunca é "chamada": senão o total a contaria duas vezes
  const deAlgumBot = new Set([...proprias.values()].flatMap((ids) => [...ids]));
  /** Diz se a sessão pode contar como chamada por um bot: existe e não é de bot nenhum. */
  const chamavel = (id: number) => !deAlgumBot.has(id) && porId.has(id) && porId.get(id)!.kind !== "bot";

  const tarefas = group(
    apoio.tarefas.filter((t) => noPeriodo(t.atualizadaEm ?? t.criadaEm)),
    (t) => t.bot,
  );

  // ferramentas: uma consulta para todas as sessões próprias, pelo índice `event(run_id)`
  const proprioQueEntra = [...deAlgumBot].filter(entra);
  const usos = db.raw
    .prepare(
      "SELECT run_id, name, count(*) AS n FROM event WHERE run_id IN (SELECT value FROM json_each(?)) AND type = 'tool_call' AND name != '' AND ts >= ? AND ts < ? GROUP BY run_id, name",
    )
    .all(JSON.stringify(proprioQueEntra), de, ate) as unknown as { run_id: number; name: string; n: number }[];
  const usosDe = group(usos, (u) => u.run_id);

  const doCadastro = cadastro(db);
  const nomes = new Set([...(doCadastro ?? []), ...proprias.keys(), ...tarefas.keys()].filter(Boolean));

  const totalProprio = new Set<number>();
  const totalChamado = new Set<number>();
  const totalProvado = new Set<number>();
  let sessoesDeBot = 0;
  const linhas: LinhaDoBot[] = [];

  for (const nome of nomes) {
    const minhas = proprias.get(nome) ?? new Set<number>();
    const proprio = [...minhas].filter(entra);
    const provado = alcancados(minhas, filhos, true);
    const chamados = [...alcancados(minhas, filhos, false)].filter((id) => chamavel(id) && entra(id));
    const doBot = tarefas.get(nome) ?? [];
    const fixo = q.factory === undefined && (doCadastro?.includes(nome) ?? false);
    if (!fixo && !proprio.length && !chamados.length && !doBot.length) continue;

    const sessoesBot = proprio.map((id) => porId.get(id)!).filter((s) => s.kind === "bot");
    const principais = sessoesBot.length;
    sessoesDeBot += principais;
    const duracoes = sessoesBot.map(duracaoDe);
    for (const id of proprio) totalProprio.add(id);
    for (const id of chamados) {
      totalChamado.add(id);
      if (provado.has(id)) totalProvado.add(id);
    }

    const list = chamadasDe(proprio);
    let ultimaVez: string | null = null;
    for (const iso of [...list.map((c) => c.ts), ...proprio.map((id) => porId.get(id)!.started_at)]) {
      if (iso !== null && (ultimaVez === null || Date.parse(iso) > Date.parse(ultimaVez))) ultimaVez = iso;
    }

    // onde: os agentes chamados direto; provado se alguma aresta direta dele é provada
    const diretos = new Map<number, boolean>();
    for (const id of proprio) {
      for (const a of filhos.get(id) ?? []) {
        if (!chamavel(a.to_id) || porId.get(a.to_id)!.kind === "subagent" || !daFactory(a.to_id)) continue;
        diretos.set(a.to_id, (diretos.get(a.to_id) ?? false) || a.inferred === 0);
      }
    }
    const semProjeto = [...diretos.keys()].filter((id) => apoio.projetos.get(id) === undefined).length;
    const onde = [...group([...diretos], ([id]) => apoio.projetos.get(id))]
      .flatMap(([projeto, agentes]) => {
        if (projeto === undefined) return [];
        const provados = agentes.filter(([, p]) => p).length;
        return [{ projeto, agentes: agentes.length, provados, inferidos: agentes.length - provados }];
      })
      .sort((a, b) => b.agentes - a.agentes || a.projeto.localeCompare(b.projeto));

    const ferramentas = [...group(proprio.flatMap((id) => usosDe.get(id) ?? []), (u) => u.name)]
      .map(([ferramenta, g]) => ({ nome: ferramenta, chamadas: g.reduce((t, u) => t + u.n, 0) }))
      .sort((a, b) => b.chamadas - a.chamadas || a.nome.localeCompare(b.nome));

    linhas.push({
      nome,
      proprio: gasto(proprio, principais),
      chamou: { ...gasto(chamados, chamados.length), inferidas: chamados.filter((id) => !provado.has(id)).length },
      modelos: modelosDe(list),
      ultimaVez,
      onde,
      ferramentas,
      tarefas: doBot
        .map((t) => ({ numero: t.numero, titulo: t.titulo, estado: t.estado, despachos: t.despachos.length }))
        .sort((a, b) => b.numero - a.numero),
      duracao: medidas(duracoes.filter((d): d is number => d !== null)),
      semFim: duracoes.filter((d) => d === null).length,
      semProjeto,
      // todas as sessões do bot no período, a mais nova primeiro; a tela mostra 10 e expande
      recentes: [...sessoesBot]
        .sort((a, b) => maisNovaPrimeiro(a.started_at, b.started_at))
        .map((s) => {
          const ids = [s.id, ...(subagentesDe.get(s.external_id) ?? []).map((x) => x.id).filter(entra)];
          const chamadas = chamadasDe(ids);
          const m = metric(chamadas);
          const modelos = modelosDe(chamadas);
          return {
            inicio: s.started_at,
            duracaoMs: duracaoDe(s),
            modelo: modelos[0]?.modelo ?? null,
            modelos: modelos.filter((x) => x.modelo !== null).length,
            nanoUsd: chamadas.length ? m.nanoUsd : null,
            semPreco: m.missing,
          };
        }),
    });
  }

  // sem custo (`null`) vai para o fim; o custo nunca é negativo
  /** Custo próprio em nano dólar para ordenar; sem custo vale -1. */
  const custo = (l: LinhaDoBot) => l.proprio.nanoUsd ?? -1;
  linhas.sort((a, b) => custo(b) - custo(a) || b.proprio.sessoes - a.proprio.sessoes || a.nome.localeCompare(b.nome));

  return {
    linhas,
    total: {
      proprio: gasto([...totalProprio], sessoesDeBot),
      chamou: { ...gasto([...totalChamado], totalChamado.size), inferidas: totalChamado.size - totalProvado.size },
    },
    orcaLido: doCadastro !== null,
  };
}
