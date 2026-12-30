// Factories: cada uma se declara no factories.yaml, e as execuções e tarefas se juntam a ela por prova do banco.
// Só lê o arquivo e o banco. Os números são os do FinOps: mesmas chamadas, mesmo período.
import { existsSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";
import { papelDaPosicao, type Papel } from "../lib/papel";
import { PERIODOS, periodRange, type Periodo } from "../lib/period";
import { cruza, intervalos } from "../lib/tarefas-lista";
import { lerRegistro } from "./agile/registro";
import type { Db } from "./db";
import { commitsDo, raizesDeFactory, varredura, type Achado } from "./descoberta";
import { descendentesPorSpawn, estadosDe } from "./estados";
import { contaListas, metricasPorGrupo, repositorios } from "./metrics";
import { fichaDaSpec } from "./spec";
import { tarefasDoOrca, type Marcos, type Tarefa } from "./tarefas";

export { PERIODOS, type Periodo };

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

/** Caminho do `factories.yaml`: `OBS_FACTORIES` ou `~/fabrica/factories.yaml`. */
const caminhoDaDeclaracao = (): string => process.env.OBS_FACTORIES || join(homedir(), "fabrica", "factories.yaml");
/** Declaração sem nenhuma factory, só com o aviso do motivo. */
const semDeclaracao = (aviso: string): Declaracao => ({ declaradas: [], avisos: [aviso] });
/** Diz se o valor é um objeto simples (não nulo e não lista). */
const registro = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Lista de textos; se algum item não for texto, `null`. */
function textos(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  const itens: unknown[] = v;
  return itens.every((x): x is string => typeof x === "string") ? itens : null;
}

/** A lista central: `factories.yaml` (`OBS_FACTORIES`, ou `~/fabrica/factories.yaml`). Factory mal declarada vira aviso com a posição; as outras valem. */
function lerCentral(arquivo: string): Declaracao {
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

/** Lê a lista central e junta as factories achadas em `raizes` (por padrão, `OBS_FACTORY_ROOTS`). A central vem primeiro. */
export function lerDeclaracao(arquivo: string = caminhoDaDeclaracao(), raizes: string[] = raizesDeFactory()): Declaracao {
  return juntaDescobertas(lerCentral(arquivo), varredura(raizes).lista);
}

/** Diz se o id tem o formato válido e não é o reservado de sem factory. */
const idValido = (id: string): boolean => ID.test(id) && id !== SEM_FACTORY;

/** O id de uma pasta sem id declarado: o nome sem acento, em minúsculas, com um traço no lugar de cada sequência de outros caracteres. */
const slug = (nome: string): string => nome.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** O id, o nome e o resumo que o `factory.yaml` do projeto declara; `null` se ele não se lê ou o id é inválido (a mesma regra da central). */
function declaradoNoYaml(a: Achado): { id: string; nome: string; resumo: string } | null {
  const y = a.yaml;
  if (y === null) return null;
  const { id, nome, resumo } = y;
  if (typeof id !== "string" || !idValido(id)) return null;
  return {
    id,
    nome: typeof nome === "string" && nome.trim() !== "" ? nome.trim() : a.pasta, // sem nome: o da pasta
    resumo: typeof resumo === "string" ? resumo.trim() : "",
  };
}

/** Uma factory em montagem: a central (com as pastas que ela declara) ou uma descoberta. */
interface Grupo {
  id: string;
  nome: string;
  resumo: string;
  central: boolean;
  repos: string[];
  /** commits raiz de quem tem `factory.yaml` (e das pastas da central): uma cópia sem `factory.yaml` com o mesmo commit é dele */
  raizes: Set<string>;
}

/** Entre cópias sem `factory.yaml`: a de mais commits, depois a de nome mais curto, depois a de nome em ordem. */
function representante(membros: Achado[]): Achado {
  const commits = new Map(membros.map((m): [Achado, number] => [m, membros.length > 1 ? commitsDo(m.caminho) : 0]));
  /** Compara duas pastas: mais commits primeiro, depois nome mais curto, depois ordem do nome. */
  const ordem = (x: Achado, y: Achado): number =>
    (commits.get(y) ?? 0) - (commits.get(x) ?? 0) || x.pasta.length - y.pasta.length || (x.pasta < y.pasta ? -1 : x.pasta > y.pasta ? 1 : 0);
  return [...membros].sort(ordem)[0];
}

/**
 * A lista central mais as factories achadas no disco. Uma pasta entra na central pelo id do `factory.yaml` ou pelo nome que a
 * central declara. Com `factory.yaml` de id válido, a pasta é uma factory (mesmo id, mesma factory). Sem ele, é cópia de quem tem
 * o mesmo commit raiz; as cópias sem dono se juntam pelo commit, e o representante dá o id. Um nome de pasta é de uma factory só.
 */
function juntaDescobertas(central: Declaracao, achadas: Achado[]): Declaracao {
  const avisos = [...central.avisos];
  const grupos: Grupo[] = central.declaradas.map((d) => ({ id: d.id, nome: d.nome, resumo: d.resumo, central: true, repos: [...d.repos], raizes: new Set<string>() }));
  const porId = new Map(grupos.map((g): [string, Grupo] => [g.id, g]));
  const dono = new Map(grupos.flatMap((g) => g.repos.map((r): [string, Grupo] => [r, g])));
  const feitos = new Set<Achado>();

  for (const a of achadas) if (a.temYaml && declaradoNoYaml(a) === null) avisos.push(`factory.yaml: a pasta ${a.pasta} está sem um id válido.`);

  /** Cria um grupo descoberto, ainda sem pastas, e o registra na lista e no índice por id. */
  const criaGrupo = (id: string, nome: string, resumo: string): Grupo => {
    const g: Grupo = { id, nome, resumo, central: false, repos: [], raizes: new Set<string>() };
    grupos.push(g);
    porId.set(id, g);
    return g;
  };
  // a pasta que já é de outro grupo fica de fora, com aviso
  /** Diz se a pasta já é de outro grupo, registrando o aviso nesse caso. */
  const colide = (g: Grupo | undefined, a: Achado): boolean => {
    const outro = dono.get(a.pasta);
    if (outro === undefined || outro === g) return false;
    avisos.push(`factories: a pasta ${a.pasta} já é da ${outro.nome}, e fica de fora.`);
    return true;
  };
  /** Põe a pasta no grupo e guarda o commit raiz quando ele serve para juntar cópias. */
  const acrescenta = (g: Grupo, a: Achado): void => {
    dono.set(a.pasta, g);
    if (!g.repos.includes(a.pasta)) g.repos.push(a.pasta);
    if (a.raiz !== "" && (a.temYaml || g.central)) g.raizes.add(a.raiz);
  };

  // 1. a central: pelo id do factory.yaml, ou pelo nome de pasta que ela declara
  for (const a of achadas) {
    const dec = declaradoNoYaml(a);
    const g = (dec === null ? undefined : porId.get(dec.id)) ?? dono.get(a.pasta);
    if (g === undefined) continue;
    feitos.add(a);
    if (!colide(g, a)) acrescenta(g, a);
  }
  // 2. as factories com factory.yaml: o id do arquivo, ou o slug da pasta quando o id é inválido (o aviso já saiu)
  for (const a of achadas) {
    if (feitos.has(a) || !a.temYaml) continue;
    feitos.add(a);
    const dec = declaradoNoYaml(a);
    const id = dec?.id ?? slug(a.pasta);
    if (!idValido(id)) continue;
    const g = porId.get(id);
    if (colide(g, a)) continue;
    acrescenta(g ?? criaGrupo(id, dec?.nome ?? a.pasta, dec?.resumo ?? ""), a);
  }
  // 3. cópias sem factory.yaml: vão para quem tem o mesmo commit raiz (a central, ou uma factory com factory.yaml)
  for (const a of achadas) {
    if (feitos.has(a) || a.temYaml || a.raiz === "") continue;
    const g = grupos.find((x) => x.raizes.has(a.raiz));
    if (g === undefined) continue;
    feitos.add(a);
    if (!colide(g, a)) acrescenta(g, a);
  }
  // 4. o que sobra sem factory.yaml e com commit: as cópias se juntam pelo commit; o representante dá o id
  const porRaiz = new Map<string, Achado[]>();
  for (const a of achadas) if (!feitos.has(a) && !a.temYaml && a.raiz !== "") empilha(porRaiz, a.raiz, a);
  for (const membros of porRaiz.values()) {
    const rep = representante(membros);
    const id = slug(rep.pasta);
    if (!idValido(id)) {
      for (const m of membros) avisos.push(`factory.yaml: a pasta ${m.pasta} está sem um id válido.`);
      continue;
    }
    const g = porId.get(id) ?? criaGrupo(id, rep.pasta, "");
    for (const m of membros) if (!colide(g, m)) acrescenta(g, m);
  }

  // as centrais na ordem do arquivo; depois as descobertas por id; grupo sem pasta não existe
  const saida = grupos.filter((g) => g.repos.length > 0);
  const centrais = saida.filter((g) => g.central);
  const descobertas = saida.filter((g) => !g.central).sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
  return {
    declaradas: [...centrais, ...descobertas].map((g): DeclaradaFactory => ({ id: g.id, nome: g.nome, resumo: g.resumo, repos: g.repos })),
    avisos,
  };
}

const DIA_CIVIL = /^\d{4}-\d{2}-\d{2}$/;
/** Um dia `aaaa-mm-dd` que existe no calendário (`2026-02-30` não). */
const diaExiste = (s: string | null): s is string => {
  if (s === null || !DIA_CIVIL.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
};

/** O intervalo `from` e `to` do pedido (dias de São Paulo, incluídos nas duas pontas); `null` se falta um, não existe ou `from` é depois de `to`. */
export function intervaloDoPedido(q: URLSearchParams): { from: string; to: string } | null {
  const [from, to] = [q.get("from"), q.get("to")];
  if (!diaExiste(from) || !diaExiste(to) || from > to) return null;
  return { from, to };
}

/** Roda a consulta no banco e devolve todas as linhas. */
function consulta<T>(db: Db, sql: string): T[] {
  return db.raw.prepare(sql).all() as unknown as T[];
}

/** Acrescenta o valor à lista da chave, criando a lista se falta. */
const empilha = <K, V>(mapa: Map<K, V[]>, chave: K, valor: V): void => {
  const lista = mapa.get(chave);
  if (lista) lista.push(valor);
  else mapa.set(chave, [valor]);
};

/** Os executores que o registro cita: a sessão (id externo) e a pasta. Corpo que não lê, nenhum. */
function executoresDoRegistro(corpo: string | null): { sessao?: string; pasta?: string }[] {
  if (corpo === null) return [];
  let lido: unknown;
  try {
    lido = JSON.parse(corpo);
  } catch {
    return [];
  }
  if (!registro(lido) || !Array.isArray(lido.executores)) return [];
  const itens: unknown[] = lido.executores;
  return itens.filter(registro).map((e) => ({
    sessao: typeof e.sessao === "string" ? e.sessao : undefined,
    pasta: typeof e.pasta === "string" ? e.pasta : undefined,
  }));
}

/**
 * Factory que cada registro dá aos executores que cita: a do repositório declarado onde o registro foi escrito. Cita pela
 * sessão (id externo) ou pela pasta, quando só uma execução tem essa pasta. Sem citação, nada.
 */
function citadasNoRegistro(db: Db, repos: Map<number, string>, dono: Map<string, string>): Map<number, string> {
  const porSessao = new Map<string, number>();
  const porPasta = new Map<string, number[]>();
  for (const r of consulta<{ id: number; external_id: string; cwd: string | null }>(db, "SELECT id, external_id, cwd FROM run")) {
    porSessao.set(r.external_id, r.id);
    if (r.cwd) empilha(porPasta, r.cwd, r.id);
  }
  const citada = new Map<number, string>();
  for (const e of consulta<{ run_id: number; body: string | null }>(db, "SELECT run_id, body FROM event WHERE type = 'registro' ORDER BY id")) {
    const repo = repos.get(e.run_id);
    const fabrica = repo === undefined ? undefined : dono.get(repo);
    if (fabrica === undefined) continue;
    for (const ex of executoresDoRegistro(e.body)) {
      const pasta = ex.pasta === undefined ? undefined : porPasta.get(ex.pasta);
      const id = (ex.sessao === undefined ? undefined : porSessao.get(ex.sessao)) ?? (pasta?.length === 1 ? pasta[0] : undefined);
      if (id !== undefined && !citada.has(id)) citada.set(id, fabrica);
    }
  }
  return citada;
}

/**
 * Factory de cada execução pelo projeto (id → id da factory, ou `sem-factory`), sem olhar as tarefas. A de quem chamou vale
 * primeiro, de cima para baixo (toda aresta de `edge`); sem ela, a do próprio repositório. Laço nos registros não prende a
 * leitura: o menor id que sobra fica com o próprio repositório e o resto segue dele.
 */
export function donasPeloProjeto(db: Db, declaradas: DeclaradaFactory[], repos: Map<number, string> = repositorios(db)): Map<number, string> {
  const dono = new Map<string, string>(); // repositório → id da factory (a primeira vale)
  for (const d of declaradas) for (const r of d.repos) if (!dono.has(r)) dono.set(r, d.id);
  /** A factory do repositório da própria execução; `null` sem repositório ou sem factory que o declare. */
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

  const citada = citadasNoRegistro(db, repos, dono);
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
    // de quem chamou, depois do próprio repositório, depois a citação de um registro
    factory.set(id, herdada ?? propria(id) ?? citada.get(id) ?? null);
    for (const f of filhos.get(id) ?? []) {
      pendentes.set(f, (pendentes.get(f) ?? 0) - 1);
      if (pendentes.get(f) === 0) fila.push(f);
    }
  }
  return new Map(ids.map((id): [number, string] => [id, factory.get(id) ?? SEM_FACTORY]));
}

/** Quem é o despacho mais forte para uma execução: hora mais nova; no empate, a tarefa de número maior; sem hora perde. */
const ganha = (a: { ms: number | null; numero: number }, b: { ms: number | null; numero: number }): boolean => {
  if (a.ms !== b.ms) return b.ms === null || (a.ms !== null && a.ms > b.ms);
  return a.numero > b.numero;
};

/**
 * A base (`donasPeloProjeto`) com a factory de cada tarefa por cima: cada execução de um despacho fica com a factory da
 * tarefa. Execução em mais de uma tarefa vale o despacho mais novo (`ganha`). Pura: devolve uma cópia, não mexe em `base`.
 */
export function seguemATarefa(base: Map<number, string>, tarefas: Tarefa[]): Map<number, string> {
  const vencedora = new Map<number, { ms: number | null; numero: number; factory: string }>();
  for (const t of tarefas) {
    const factory = factoryDaTarefa(t, base);
    for (const d of t.despachos) {
      const ms = d.inicio === null ? null : instante(d.inicio);
      for (const id of d.execucoes) {
        const atual = vencedora.get(id);
        if (atual === undefined || ganha({ ms, numero: t.numero }, atual)) vencedora.set(id, { ms, numero: t.numero, factory });
      }
    }
  }
  const copia = new Map(base);
  for (const [id, v] of vencedora) copia.set(id, v.factory);
  return copia;
}

/** Factory de cada execução, com a regra das tarefas por cima do projeto (`seguemATarefa` sobre `donasPeloProjeto`). */
export function factoryDasExecucoes(db: Db, declaradas: DeclaradaFactory[], repos: Map<number, string> = repositorios(db)): Map<number, string> {
  return seguemATarefa(donasPeloProjeto(db, declaradas, repos), tarefasDoOrca(db));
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
  /** os sete marcos da tarefa (`marcosDaTarefa`), os mesmos do quadro e da lista de Tarefas */
  marcos: Marcos;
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
  /** tarefas `done` cujo fim (`terminadaEm`, ou a última mexida) cai no período */
  concluidas: number;
  /** as tarefas que cruzam o período (`cruza`); o estado usa todas */
  tarefas: TarefaDaFactory[];
  partes: Parte[];
  /** quantas linhas as listas da factory mostram (de sempre, não do período): as mesmas contagens que `contaListas` dá */
  listas: { execucoes: number; traces: number };
}
export interface Resposta {
  periodo: { chave: Periodo | "intervalo"; rotulo: string };
  avisos: string[];
  factories: Factory[];
  sem: Factory;
}

type Categoria = "bots" | "temporaria" | "outras";
/** As partes de "sem factory", nesta ordem; a categoria sai do repositório da execução. */
const PARTES: { categoria: Categoria; nome: string }[] = [
  { categoria: "bots", nome: "Conversas com os bots" },
  { categoria: "temporaria", nome: "Agentes sem SUPERVISOR conhecido" },
  { categoria: "outras", nome: "Outras pastas" },
];
/** Parte de sem factory pelo repositório: conversa de bot, cópia temporária ou outras. */
const categoriaDoSem = (repo: string | undefined): Categoria => (repo?.startsWith("bot ") ? "bots" : repo === "cópia temporária" ? "temporaria" : "outras");
/** Chave que agrupa as métricas de uma parte de sem factory. */
const chaveDaParte = (c: Categoria): string => `${SEM_FACTORY}:${c}`;

/** A data ISO em ms; `null` se não se lê. */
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
  marcos: t.marcos,
});

/** Declaração lida por último, com a versão (tamanho e hora) do arquivo que foi lido: relê só quando ela muda. */
let declaracaoLida: { caminho: string; versao: string; ids: Set<string>; porNome: Map<string, string> } | null = null;

/** A versão (caminho, tamanho e hora) do `factories.yaml`, e o que a varredura das raízes achou: `ausente` se ele não existe. */
function versaoDaDeclaracao(): string {
  const caminho = caminhoDaDeclaracao();
  const s = statSync(caminho, { throwIfNoEntry: false });
  return `${caminho}|${s ? `${s.size}:${s.mtimeMs}` : "ausente"}|${varredura(raizesDeFactory()).assinatura}`;
}

/** Os ids das factories declaradas e o nome → id, lidos uma vez por mudança de arquivo (a função é chamada uma vez por tarefa). */
function declaradasLidas(): { ids: Set<string>; porNome: Map<string, string> } {
  // a versão vem antes da leitura, para que uma escrita no meio force a próxima chamada a reler
  const versao = versaoDaDeclaracao();
  if (declaracaoLida?.versao === versao) return declaracaoLida;
  const declaradas = lerDeclaracao(caminhoDaDeclaracao()).declaradas;
  declaracaoLida = {
    caminho: caminhoDaDeclaracao(),
    versao,
    ids: new Set(declaradas.map((d) => d.id)),
    porNome: new Map(declaradas.map((d): [string, string] => [d.nome, d.id])),
  };
  return declaracaoLida;
}

/**
 * A factory de uma tarefa, pela ordem: o épico dela (a história do registro aponta para um épico que existe, e a factory dele é
 * declarada ou `sem-factory`); senão, a do último supervisor que trabalhou nela (o primeiro de cada despacho com sessão), mesmo que
 * ele não esteja na base; senão, a factory da ficha da spec registrada (pelo nome declarado ou pelo id); sem nada, `sem-factory`.
 */
export function factoryDaTarefa(t: Tarefa, dona: Map<number, string>): string {
  const registro = lerRegistro();
  const chave = registro.historias.get(t.numero)?.epico;
  const doEpico = chave ? registro.epicos.get(chave)?.factory : undefined;
  const { ids, porNome } = declaradasLidas();
  if (doEpico !== undefined && (doEpico === SEM_FACTORY || ids.has(doEpico))) return doEpico;
  const supervisor = t.despachos.flatMap((d) => d.execucoes.slice(0, 1)).at(-1);
  if (supervisor !== undefined) return dona.get(supervisor) ?? SEM_FACTORY;
  const daSpec = fichaDaSpec(t.numero)?.factory;
  if (daSpec === undefined) return SEM_FACTORY;
  return porNome.get(daSpec) ?? (ids.has(daSpec) ? daSpec : SEM_FACTORY);
}

/** A conta das donas (`donasDe`): a base pelo projeto, a factory de cada execução e as tarefas do Orca. */
export interface ContasDeDonas {
  /** execução → factory pelo projeto (sem a regra das tarefas) */
  peloProjeto: Map<number, string>;
  /** execução → repositório (`repositorios`), lido uma vez por conta: a base pelo projeto e a lista Agentes usam este mapa */
  projetos: Map<number, string>;
  /** execução → factory, com a regra das tarefas por cima (a de `factoryDasExecucoes`) */
  dona: Map<number, string>;
  declaradas: DeclaradaFactory[];
  tarefas: Tarefa[];
}

/** Validade da conta guardada, pelo relógio real (não o `OBS_NOW`): 10 s depois de pronta ela é refeita mesmo sem mudança no banco. */
const VALE_MS = 10_000;
const CONTAS = new WeakMap<Db, { chave: string; em: number; contas: ContasDeDonas }>();

/** A chave do banco: mudança de linha (`total_changes`, por conexão), a maior execução, a maior aresta e o `factories.yaml`. */
function chaveDasContas(db: Db): string {
  const linha = db.raw.prepare("SELECT total_changes() AS mudou, (SELECT max(id) FROM run) AS ultima, (SELECT max(rowid) FROM edge) AS aresta").get();
  return JSON.stringify([linha, versaoDaDeclaracao()]);
}

/** Bancos com uma resposta em montagem: a conta de donas não se refaz no meio dela. */
const FIXAS = new WeakSet<Db>();

/**
 * Faz a conta de donas uma vez e a mantém enquanto `f` roda (dentro de uma transação de leitura o dado não muda). Sem isto,
 * a conta que passa de `VALE_MS` se refaz a cada chamada da mesma resposta.
 */
export function comDonasFixas<T>(db: Db, f: () => T): T {
  donasDe(db);
  FIXAS.add(db);
  try {
    return f();
  } finally {
    FIXAS.delete(db);
  }
}

/**
 * A conta de donas do banco, numa conta só e guardada por banco: a mesma enquanto a chave não muda e não passaram 10 s;
 * senão, refaz. Quem chama lê daqui a base, a factory de cada execução e as tarefas, sem refazer a conta.
 */
export function donasDe(db: Db): ContasDeDonas {
  // a chave é tirada antes da leitura: uma escrita no meio força a próxima chamada a refazer
  const chave = chaveDasContas(db);
  const agora = Date.now();
  const guardada = CONTAS.get(db);
  if (guardada !== undefined && (FIXAS.has(db) || (guardada.chave === chave && agora - guardada.em < VALE_MS))) return guardada.contas;
  const declaradas = lerDeclaracao().declaradas;
  // os repositórios saem uma vez por conta e seguem para a base pelo projeto (sem outra leitura igual)
  const projetos = repositorios(db);
  const peloProjeto = donasPeloProjeto(db, declaradas, projetos);
  const tarefas = tarefasDoOrca(db);
  const contas: ContasDeDonas = { peloProjeto, projetos, dona: seguemATarefa(peloProjeto, tarefas), declaradas, tarefas };
  // a validade conta do fim: a conta que leva mais que `VALE_MS` não nasce vencida
  CONTAS.set(db, { chave, em: Date.now(), contas });
  return contas;
}

/**
 * Factories e "sem factory" do período. Um número por chamada, lida uma vez; execução com chamada conta uma vez, na
 * factory dela. Sem chamada no período, custo e tokens são `null` (não zero).
 * `contas`: a conta de `donasDe` já feita com a mesma declaração; com ela, projeto, tarefas e donas não são lidos de novo.
 */
export function factories(db: Db, periodo: Periodo | "intervalo", agora: Date, declaracao: Declaracao = lerDeclaracao(), custom?: { from: string; to: string }, contas?: ContasDeDonas): Resposta {
  const { from, to, label } = periodRange(periodo, agora, custom);
  const [de, ate] = [from.getTime(), to.getTime()];
  /** Diz se a data cai dentro do período pedido; sem data, não. */
  const dentro = (iso: string | null): boolean => {
    const ms = iso === null ? NaN : Date.parse(iso);
    return ms >= de && ms < ate;
  };
  const repos = contas?.projetos ?? repositorios(db);
  const tarefas = contas?.tarefas ?? tarefasDoOrca(db); // lidas uma vez: a factory de cada execução e a de cada tarefa saem delas
  const base = contas?.peloProjeto ?? donasPeloProjeto(db, declaracao.declaradas, repos);
  const dona = contas?.dona ?? seguemATarefa(base, tarefas);
  /** Grupo de métricas da execução: a factory dela ou a parte de sem factory. */
  const grupoDe = (id: number): string => {
    const f = dona.get(id) ?? SEM_FACTORY;
    return f === SEM_FACTORY ? chaveDaParte(categoriaDoSem(repos.get(id))) : f;
  };
  const metricas = metricasPorGrupo(db, { from, to }, grupoDe);
  /** Soma execuções, custo em nano dólar, chamadas sem preço e tokens dos grupos; custo e tokens `null` sem dado. */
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
  // a atividade mais recente da factory: fim (ou início) da execução ou da linha da Fábrica
  /** Guarda na factory o fim (ou início) mais recente entre as execuções vistas. */
  const mexeu = (f: string, r: RunLinha) => {
    const texto = r.ended_at ?? r.started_at;
    const ms = texto === null ? null : instante(texto);
    if (texto !== null && ms !== null && (ultima.get(f)?.ms ?? -Infinity) < ms) ultima.set(f, { ms, texto });
  };
  for (const r of runs) {
    const f = dona.get(r.id) ?? SEM_FACTORY;
    comRegistro.add(f);
    sessoesDaFactory.set(f, (sessoesDaFactory.get(f) ?? new Set<number>()).add(r.id));
    if (ativos.has(r.id)) agentesAgora.set(f, (agentesAgora.get(f) ?? 0) + 1);
    mexeu(f, r);
  }
  // a linha da Fábrica (`fabrica_role`) conta a atividade e o registro da factory dona do repositório; não entra em execuções, custo, tokens nem listas
  for (const r of consulta<RunLinha>(db, "SELECT id, kind, role, outcome, mtime, started_at, ended_at FROM run WHERE kind = 'fabrica_role'")) {
    const f = dona.get(r.id) ?? SEM_FACTORY;
    comRegistro.add(f);
    mexeu(f, r);
  }

  // a tarefa é da factory do último supervisor que trabalhou nela (a base); o estado olha todas, o período só as que cruzam
  const tarefasDaFactory = new Map<string, TarefaDaFactory[]>();
  const tarefasNoPeriodo = new Map<string, TarefaDaFactory[]>();
  const concluidasDaFactory = new Map<string, number>();
  for (const t of tarefas) {
    const f = factoryDaTarefa(t, base);
    const linha = daTarefa(t, ativos);
    empilha(tarefasDaFactory, f, linha);
    if (cruza(intervalos(t, agora.getTime()), de, ate)) empilha(tarefasNoPeriodo, f, linha);
    const fim = t.terminadaEm ?? t.atualizadaEm;
    if (t.estado === "done" && dentro(fim)) concluidasDaFactory.set(f, (concluidasDaFactory.get(f) ?? 0) + 1);
  }
  /** Ordena tarefas da mexida mais nova à mais antiga; no empate, número maior primeiro. */
  const ordemTarefas = (a: TarefaDaFactory, b: TarefaDaFactory): number => porAtividade(a.atualizadaEm, b.atualizadaEm) || b.numero - a.numero;

  /** Monta a factory com números, partes, tarefas do período, estado, agentes agora, concluídas e contagens das listas. */
  const monta = (base: { id: string; nome: string; resumo: string; repos: string[] }, numeros: Numeros, partes: Parte[]): Factory => {
    const todas = tarefasDaFactory.get(base.id) ?? [];
    const tarefas = [...(tarefasNoPeriodo.get(base.id) ?? [])].sort(ordemTarefas);
    const agentes = agentesAgora.get(base.id) ?? 0;
    const estado: EstadoFactory =
      agentes > 0
        ? "trabalhando"
        : todas.some((t) => t.estado === "needs_you")
          ? "esperando-voce"
          : comRegistro.has(base.id) || todas.length > 0
            ? "parada"
            : "sem-registro";
    const listas = contaListas(db, sessoesDaFactory.get(base.id) ?? new Set<number>(), { from, to });
    return { ...base, ...numeros, estado, agentesAgora: agentes, ultimaAtividade: ultima.get(base.id)?.texto ?? null, concluidas: concluidasDaFactory.get(base.id) ?? 0, tarefas, partes, listas };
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
