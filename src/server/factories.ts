// Factories: cada uma se declara no factories.yaml, e as execuções e tarefas se juntam a ela por prova do banco.
// Só lê o arquivo e o banco. Os números são os do FinOps: mesmas chamadas, mesmo período.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";
import { papelDaPosicao, type Papel } from "../lib/papel";
import { periodRange } from "../lib/period";
import type { Db } from "./db";
import { descendentesPorSpawn, estadosDe } from "./estados";
import { contaListas, metricasPorGrupo, repositorios } from "./metrics";
import { tarefasDoOrca, type Tarefa } from "./tarefas";

export const PERIODOS = ["dia", "semana", "mes", "6meses"] as const;
export type Periodo = (typeof PERIODOS)[number];

export const SEM_FACTORY = "sem-factory";
export const SEM_NOME = "Sem factory";
const SEM_RESUMO = "O que não é de nenhuma factory declarada.";
/** Ordem da lista: quem trabalha agora primeiro. */
const ORDEM_ESTADO: Record<EstadoFactory, number> = { trabalhando: 0, "esperando-voce": 1, parada: 2, "sem-registro": 3 };
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Execução que escreveu nos últimos 30 min e não tem resultado: pode estar trabalhando agora. */
const JANELA_MS = 30 * 60_000;

export interface DeclaradaFactory {
  id: string;
  nome: string;
  resumo: string;
  repos: string[];
}
export interface Declaracao {
  declaradas: DeclaradaFactory[];
  avisos: string[];
}

const caminhoDaDeclaracao = (): string => process.env.OBS_FACTORIES || join(homedir(), "fabrica", "factories.yaml");
const semDeclaracao = (aviso: string): Declaracao => ({ declaradas: [], avisos: [aviso] });
const registro = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Lista de textos; se algum item não for texto, `null`. */
function textos(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  const itens: unknown[] = v;
  return itens.every((x): x is string => typeof x === "string") ? itens : null;
}

/** Lê o `factories.yaml` (`OBS_FACTORIES`, ou `~/fabrica/factories.yaml`). Factory mal declarada vira aviso com a posição; as outras valem. */
export function lerDeclaracao(arquivo: string = caminhoDaDeclaracao()): Declaracao {
  if (!existsSync(arquivo)) return semDeclaracao("Não encontrei o arquivo factories.yaml.");
  let lida: unknown;
  try {
    lida = parse(readFileSync(arquivo, "utf8"));
  } catch {
    // sem a mensagem do erro: ela pode citar um trecho do arquivo
    return semDeclaracao("Não consegui ler o arquivo factories.yaml.");
  }
  if (!Array.isArray(lida)) return semDeclaracao("O arquivo factories.yaml precisa ser uma lista de factories.");
  const itens: unknown[] = lida;
  const declaradas: DeclaradaFactory[] = [];
  const avisos: string[] = [];
  const dona = new Map<string, DeclaradaFactory>(); // repositório → factory que o declarou primeiro
  for (const [i, item] of itens.entries()) {
    const posicao = `${i + 1}ª`;
    const campos: Record<string, unknown> = registro(item) ? item : {};
    const id = typeof campos.id === "string" && ID.test(campos.id) && campos.id !== SEM_FACTORY ? campos.id : null;
    if (id === null) {
      avisos.push(`factories.yaml: a ${posicao} factory está sem um id válido.`);
      continue;
    }
    if (declaradas.some((d) => d.id === id)) {
      avisos.push(`factories.yaml: a ${posicao} factory repete o id ${id}.`);
      continue;
    }
    const nome = typeof campos.nome === "string" ? campos.nome.trim() : "";
    if (nome === "") {
      avisos.push(`factories.yaml: a ${posicao} factory (${id}) está sem nome.`);
      continue;
    }
    const repos = textos(campos.repos)?.map((r) => r.trim()) ?? [];
    if (repos.length === 0 || repos.includes("")) {
      avisos.push(`factories.yaml: a ${posicao} factory (${id}) está sem repositório.`);
      continue;
    }
    const colisao = repos.flatMap((r) => {
      const d = dona.get(r);
      return d ? [{ r, d }] : [];
    })[0];
    if (colisao) {
      avisos.push(`factories.yaml: a ${posicao} factory (${id}) usa o repositório ${colisao.r}, que já é da ${colisao.d.nome}.`);
      continue;
    }
    const resumoBruto = campos.resumo;
    if (resumoBruto != null && typeof resumoBruto !== "string") avisos.push(`factories.yaml: a ${posicao} factory (${id}) tem resumo que não é texto.`);
    const declarada: DeclaradaFactory = { id, nome, resumo: typeof resumoBruto === "string" ? resumoBruto.trim() : "", repos: [...new Set(repos)] };
    declaradas.push(declarada);
    for (const r of declarada.repos) dona.set(r, declarada);
  }
  return { declaradas, avisos };
}

function consulta<T>(db: Db, sql: string): T[] {
  return db.raw.prepare(sql).all() as unknown as T[];
}

const empilha = <K, V>(mapa: Map<K, V[]>, chave: K, valor: V): void => {
  const lista = mapa.get(chave);
  if (lista) lista.push(valor);
  else mapa.set(chave, [valor]);
};

/**
 * Factory de cada execução (id → id da factory, ou `sem-factory`). A de quem chamou vale primeiro, de cima para baixo
 * (toda aresta de `edge`); sem ela, a do próprio repositório. Laço nos registros não prende a leitura: o menor id que
 * sobra fica com o próprio repositório e o resto segue dele.
 */
export function factoryDasExecucoes(db: Db, declaradas: DeclaradaFactory[], repos: Map<number, string> = repositorios(db)): Map<number, string> {
  const dono = new Map<string, string>(); // repositório → id da factory (a primeira vale)
  for (const d of declaradas) for (const r of d.repos) if (!dono.has(r)) dono.set(r, d.id);
  const propria = (id: number): string | null => {
    const repo = repos.get(id);
    return repo === undefined ? null : (dono.get(repo) ?? null);
  };

  const ids = consulta<{ id: number }>(db, "SELECT id FROM run")
    .map((r) => r.id)
    .sort((a, b) => a - b);
  const conhecido = new Set(ids);
  const pais = new Map<number, number[]>();
  const filhos = new Map<number, number[]>();
  const pendentes = new Map<number, number>(); // pais de cada execução que ainda não têm factory
  for (const e of consulta<{ from_id: number; to_id: number }>(db, "SELECT from_id, to_id FROM edge ORDER BY rowid")) {
    if (!conhecido.has(e.from_id) || !conhecido.has(e.to_id)) continue;
    empilha(pais, e.to_id, e.from_id);
    empilha(filhos, e.from_id, e.to_id);
    pendentes.set(e.to_id, (pendentes.get(e.to_id) ?? 0) + 1);
  }

  const factory = new Map<number, string | null>();
  const fila = ids.filter((id) => !pendentes.has(id));
  let proximo = 0;
  while (factory.size < ids.length) {
    if (fila.length === 0) {
      // laço: o menor id ainda sem factory fica com o próprio repositório
      while (factory.has(ids[proximo])) proximo++;
      fila.push(ids[proximo]);
    }
    const id = fila.pop();
    if (id === undefined || factory.has(id)) continue;
    const herdada = (pais.get(id) ?? []).map((p) => factory.get(p)).find((f): f is string => typeof f === "string");
    factory.set(id, herdada ?? propria(id));
    for (const f of filhos.get(id) ?? []) {
      pendentes.set(f, (pendentes.get(f) ?? 0) - 1);
      if (pendentes.get(f) === 0) fila.push(f);
    }
  }
  return new Map(ids.map((id): [number, string] => [id, factory.get(id) ?? SEM_FACTORY]));
}

/** Números de um grupo: o FinOps soma o mesmo por chamada. `null` quando não há chamada com o que se soma. */
interface Numeros {
  execucoes: number;
  nanoUsd: number | null;
  semPreco: number;
  tokens: number | null;
}
export interface Parte extends Numeros {
  nome: string;
}
export interface TarefaDaFactory {
  numero: number;
  titulo: string;
  estado: string | null;
  atualizadaEm: string | null;
  execucoes: number;
  agora: boolean;
}
export type EstadoFactory = "trabalhando" | "esperando-voce" | "parada" | "sem-registro";
export interface Factory extends Numeros {
  id: string;
  nome: string;
  resumo: string;
  repos: string[];
  estado: EstadoFactory;
  agentesAgora: number;
  ultimaAtividade: string | null;
  tarefas: TarefaDaFactory[];
  partes: Parte[];
  /** quantas linhas as listas da factory mostram (de sempre, não do período): as mesmas contagens que `contaListas` dá */
  listas: { execucoes: number; traces: number };
}
export interface Resposta {
  periodo: { chave: Periodo; rotulo: string };
  avisos: string[];
  factories: Factory[];
  sem: Factory;
}

type Categoria = "bots" | "temporaria" | "outras";
/** As partes de "sem factory", nesta ordem; a categoria sai do repositório da execução. */
const PARTES: { categoria: Categoria; nome: string }[] = [
  { categoria: "bots", nome: "Conversas com os bots" },
  { categoria: "temporaria", nome: "Agentes sem supervisor conhecido" },
  { categoria: "outras", nome: "Outras pastas" },
];
const categoriaDoSem = (repo: string | undefined): Categoria => (repo?.startsWith("bot ") ? "bots" : repo === "cópia temporária" ? "temporaria" : "outras");
const chaveDaParte = (c: Categoria): string => `${SEM_FACTORY}:${c}`;

const instante = (iso: string): number | null => {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : t;
};

/** Soma que fica `null` só quando nenhuma parcela tem valor (o mesmo critério do FinOps). */
const somaNula = (xs: (number | null)[]): number | null => (xs.every((x) => x === null) ? null : xs.reduce<number>((a, x) => a + (x ?? 0), 0));

/** Mais recente primeiro; sem instante vai para o fim. */
const porAtividade = (a: string | null, b: string | null): number => {
  const [x, y] = [a === null ? null : instante(a), b === null ? null : instante(b)];
  if (x === y) return 0;
  if (x === null) return 1;
  if (y === null) return -1;
  return y - x;
};

interface RunLinha {
  id: number;
  kind: string;
  role: string | null;
  outcome: string | null;
  mtime: number | null;
  started_at: string | null;
  ended_at: string | null;
}

/** Execuções que trabalham agora: sem resultado, com escrita nos últimos 30 min, e estado `andamento` ou `esperando` (o de `estadosDe`). */
function trabalhandoAgora(db: Db, runs: RunLinha[], agora: number): Set<number> {
  const candidatas = runs
    .filter((r) => {
      const escrita = r.mtime ?? (r.ended_at === null ? null : instante(r.ended_at));
      return r.outcome === null && escrita !== null && agora - escrita <= JANELA_MS;
    })
    .map((r) => r.id);
  if (candidatas.length === 0) return new Set();
  const descendentes = descendentesPorSpawn(db, candidatas);
  const porId = new Map(runs.map((r) => [r.id, r] as const));
  // o papel só decide o juiz em `estadosDe`; o resto do estado vem das provas
  const papel = new Map(candidatas.map((id): [number, Papel] => [id, papelDaPosicao({ juiz: porId.get(id)?.role === "judge", executor: false, raiz: true, comFilhos: (descendentes.get(id) ?? []).length > 1, pai: null })]));
  const estados = estadosDe(db, candidatas, { agora, papel, descendentes });
  return new Set([...estados].filter(([, e]) => e.codigo === "andamento" || e.codigo === "esperando").map(([id]) => id));
}

/** Tarefa do Orca como a factory a mostra: o estado do Orca, a última mexida, quantas execuções e se alguém trabalha nela. */
const daTarefa = (t: Tarefa, ativos: Set<number>): TarefaDaFactory => ({
  numero: t.numero,
  titulo: t.titulo,
  estado: t.estado,
  atualizadaEm: t.atualizadaEm,
  execucoes: t.execucoes.length,
  agora: t.execucoes.some((id) => ativos.has(id)),
});

/** A factory de uma tarefa: a do último supervisor que trabalhou nela (o primeiro de cada despacho com sessão); sem nenhum, "sem factory". */
export function factoryDaTarefa(t: Tarefa, dona: Map<number, string>): string {
  const supervisor = t.despachos.flatMap((d) => d.execucoes.slice(0, 1)).at(-1);
  return supervisor === undefined ? SEM_FACTORY : (dona.get(supervisor) ?? SEM_FACTORY);
}

/**
 * Factories e "sem factory" do período. Um número por chamada, lida uma vez; execução com chamada conta uma vez, na
 * factory dela. Sem chamada no período, custo e tokens são `null` (não zero).
 */
export function factories(db: Db, periodo: Periodo, agora: Date, declaracao: Declaracao = lerDeclaracao()): Resposta {
  const { from, to, label } = periodRange(periodo, agora);
  const repos = repositorios(db);
  const dona = factoryDasExecucoes(db, declaracao.declaradas, repos);
  const grupoDe = (id: number): string => {
    const f = dona.get(id) ?? SEM_FACTORY;
    return f === SEM_FACTORY ? chaveDaParte(categoriaDoSem(repos.get(id))) : f;
  };
  const metricas = metricasPorGrupo(db, { from, to }, grupoDe);
  const numerosDe = (chaves: string[]): Numeros => {
    const ms = chaves.map((k) => metricas.get(k));
    return {
      execucoes: ms.reduce((s, m) => s + (m?.agents ?? 0), 0),
      nanoUsd: somaNula(ms.map((m) => m?.nanoUsd ?? null)),
      semPreco: ms.reduce((s, m) => s + (m?.missing ?? 0), 0),
      tokens: somaNula(ms.map((m) => m?.tokens.total ?? null)),
    };
  };

  const runs = consulta<RunLinha>(db, "SELECT id, kind, role, outcome, mtime, started_at, ended_at FROM run WHERE kind <> 'fabrica_role'");
  const ativos = trabalhandoAgora(db, runs, agora.getTime());
  const agentesAgora = new Map<string, number>();
  const ultima = new Map<string, { ms: number; texto: string }>();
  const comRegistro = new Set<string>();
  const sessoesDaFactory = new Map<string, Set<number>>();
  for (const r of runs) {
    const f = dona.get(r.id) ?? SEM_FACTORY;
    comRegistro.add(f);
    sessoesDaFactory.set(f, (sessoesDaFactory.get(f) ?? new Set<number>()).add(r.id));
    if (ativos.has(r.id)) agentesAgora.set(f, (agentesAgora.get(f) ?? 0) + 1);
    const texto = r.ended_at ?? r.started_at;
    const ms = texto === null ? null : instante(texto);
    if (texto !== null && ms !== null && (ultima.get(f)?.ms ?? -Infinity) < ms) ultima.set(f, { ms, texto });
  }

  // a tarefa é da factory do último supervisor que trabalhou nela
  const tarefasDaFactory = new Map<string, TarefaDaFactory[]>();
  for (const t of tarefasDoOrca(db)) empilha(tarefasDaFactory, factoryDaTarefa(t, dona), daTarefa(t, ativos));
  const ordemTarefas = (a: TarefaDaFactory, b: TarefaDaFactory): number => porAtividade(a.atualizadaEm, b.atualizadaEm) || b.numero - a.numero;

  const monta = (base: { id: string; nome: string; resumo: string; repos: string[] }, numeros: Numeros, partes: Parte[]): Factory => {
    const tarefas = [...(tarefasDaFactory.get(base.id) ?? [])].sort(ordemTarefas);
    const agentes = agentesAgora.get(base.id) ?? 0;
    const estado: EstadoFactory =
      agentes > 0
        ? "trabalhando"
        : tarefas.some((t) => t.estado === "needs_you")
          ? "esperando-voce"
          : comRegistro.has(base.id) || tarefas.length > 0
            ? "parada"
            : "sem-registro";
    const listas = contaListas(db, sessoesDaFactory.get(base.id) ?? new Set<number>());
    return { ...base, ...numeros, estado, agentesAgora: agentes, ultimaAtividade: ultima.get(base.id)?.texto ?? null, tarefas, partes, listas };
  };

  const semNumeros = numerosDe(PARTES.map((p) => chaveDaParte(p.categoria)));
  const partes: Parte[] = PARTES.flatMap((p) => {
    const n = numerosDe([chaveDaParte(p.categoria)]);
    return n.execucoes > 0 ? [{ nome: p.nome, ...n }] : [];
  });
  const sem = monta({ id: SEM_FACTORY, nome: SEM_NOME, resumo: SEM_RESUMO, repos: [] }, semNumeros, partes);
  const lista = declaracao.declaradas
    .map((d) => monta({ id: d.id, nome: d.nome, resumo: d.resumo, repos: d.repos }, numerosDe([d.id]), []))
    .sort((a, b) => ORDEM_ESTADO[a.estado] - ORDEM_ESTADO[b.estado] || porAtividade(a.ultimaAtividade, b.ultimaAtividade) || a.nome.localeCompare(b.nome));

  return { periodo: { chave: periodo, rotulo: label }, avisos: declaracao.avisos, factories: lista, sem };
}
