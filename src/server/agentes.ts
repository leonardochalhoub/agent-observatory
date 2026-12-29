// A conta por agente (T308, parte 1): uma linha por especialidade e papel, com as mesmas chamadas e somas do FinOps.
// Só lê: o banco e o catálogo do dono (OBS_AGENTES). Os números saem de `metric` e `calls`, que o FinOps também usa.
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { medidas, type Medida } from "../lib/medidas";
import { periodRange, type PeriodKey } from "../lib/period";
import { duracaoUnida, trechosDe } from "./contas-tarefas";
import type { Db } from "./db";
import { SEM_FACTORY } from "./factories";
import { calls, group, metric, type Call, type Metric } from "./metrics";
import { papeisDoGrafo, type Papel } from "./papeis";
import type { Nascimento } from "./derive";

// Identidade da lista Agentes (T-20261222): nome, origem e especialidade de cada sessão, lidos só dos registros que já existem.
/** De onde veio o nome: vínculo explícito da Factory (registro ou nascimento), linha Papel exata da primeira mensagem, ou pasta de bot. */
export type OrigemNome = "factory" | "mensagem" | "bot";
/** Tipo da sessão pelo vínculo factual: executor do laço (registro da Factory), subagente (spawn provado no banco), conversa de bot (pasta) ou conversa solta. */
export type TipoDeSessao = "subagente" | "executor-laco" | "conversa-bot" | "conversa-solta";

/** Nome e especialidade de uma sessão, cada um com a origem ou o motivo da falta. Nunca um palpite. */
export interface Identidade {
  nome: string | null;
  origem: OrigemNome | null;
  motivoNome: string | null;
  especialidade: string | null;
  motivoEspecialidade: string | null;
}

const CABECALHO_DA_TAREFA = "=== TASK ===";
/** A forma inteira da linha inicial, com os papéis que o `derive.ts` conhece: `Papel: <papel> <nome> | <especialidade>`. */
const LINHA_PAPEL = /^Papel: (supervisor|worker|sub-worker|juiz) (.+?) \| (.+)$/i;
const IDENTIFICADOR_ESPECIALIDADE = /^[\p{L}\p{N}:_.-]+$/u;
const ESPECIALIDADES_GENERICAS = new Set(["especialista", "agentspec"]);
const PREPOSICOES_INICIAIS = new Set(["a", "ante", "após", "até", "com", "contra", "de", "desde", "em", "entre", "para", "perante", "por", "sem", "sob", "sobre", "trás"]);
/** A sessão está numa pasta de bot do Orca: `.orca/bots/<bot>` no caminho. Outra pasta não conta. */
const PASTA_DE_BOT = /(?:^|\/)\.orca\/bots\/([^/]+)(?:\/|$)/;

/**
 * Nome e especialidade da declaração, quando a forma inteira aparece na primeira linha da mensagem ou na primeira linha útil
 * depois do cabeçalho `=== TASK ===` (o preâmbulo do Orca vem antes). `null` quando nenhuma das duas tem a forma.
 */
export function linhaPapel(mensagem: string | null): { nome: string; especialidade: string } | null {
  if (mensagem === null) return null;
  const linhas = mensagem.split("\n").map((l) => l.trim()).filter((l) => l !== "");
  const apos = linhas.indexOf(CABECALHO_DA_TAREFA);
  for (const linha of [linhas[0], apos >= 0 ? linhas[apos + 1] : undefined]) {
    const m = linha?.match(LINHA_PAPEL);
    const nome = m?.[2]?.trim() ?? "";
    const especialidade = m ? extraiEspecialidade(m[3]!) : null;
    if (m && nome !== "" && especialidade !== null) return { nome, especialidade };
    if (m && nome !== "") return { nome, especialidade: m[3]!.trim() };
  }
  return null;
}

/** Usa somente o primeiro termo declarado. Texto posterior nunca vira substituto do identificador. */
function extraiEspecialidade(valor: string): string | null {
  const bruto = valor.trim();
  const termo = bruto.startsWith("<") ? bruto.slice(1).split(">")[0] ?? "" : bruto.split(/\s+/u, 1)[0] ?? "";
  const identificador = termo.replace(/[.,;!?…]+$/u, "");
  if (!IDENTIFICADOR_ESPECIALIDADE.test(identificador) || ESPECIALIDADES_GENERICAS.has(identificador.toLocaleLowerCase("pt-BR"))) return null;
  return identificador;
}

function nomeValido(nome: string | null): nome is string {
  if (nome === null || nome.trim() === "") return false;
  const inicio = nome.trim().split(/\s+/u, 1)[0]!.toLocaleLowerCase("pt-BR").replace(/[.,;:!?]+$/u, "");
  return !PREPOSICOES_INICIAIS.has(inicio);
}

/** O nascimento de uma sessão: nome e especialista da última linha com nome. */
export interface NascimentoDaSessao {
  nome: string;
  especialista: string | null;
}

/** Os nascimentos indexados pelo id da sessão (`sessao`, vínculo explícito). A pasta sozinha não liga. Uma vez por leitura, não por sessão. */
export function indiceDeNascimentos(linhas: Nascimento[]): Map<string, NascimentoDaSessao> {
  const porSessao = new Map<string, NascimentoDaSessao>();
  for (const l of linhas) {
    const nome = (l.nome ?? "").trim();
    if (!l.sessao || nome === "") continue;
    porSessao.set(l.sessao, { nome, especialista: l.especialista?.trim() || null });
  }
  return porSessao;
}

/**
 * O que os registros da Factory (cada linha `registro`) declaram: o nome do worker de cada sessão de executor (por `sessao` do
 * agente ou pelo par único do registro) e as sessões dos `executores` do laço. Numa sessão repetida, vale a linha mais nova
 * (as linhas chegam na ordem de gravação). Uma leitura só.
 */
export function leRegistros(corpos: (string | null)[]): { agentes: Map<string, NascimentoDaSessao>; executores: Set<string> } {
  const agentes = new Map<string, NascimentoDaSessao>();
  const executores = new Set<string>();
  for (const corpo of corpos) {
    if (corpo === null) continue;
    let lido: unknown;
    try {
      lido = JSON.parse(corpo);
    } catch {
      continue; // corpo que não lê como JSON não declara nada
    }
    const sessoesDoRegistro: string[] = [];
    const declarados = campo(lido, "executores");
    if (Array.isArray(declarados)) {
      for (const e of declarados as unknown[]) {
        const sessao = texto(campo(e, "sessao"));
        if (sessao !== null) {
          executores.add(sessao);
          sessoesDoRegistro.push(sessao);
        }
      }
    }
    const nomeados = campo(lido, "agentes");
    if (!Array.isArray(nomeados)) continue;
    // o nome é do worker. Sem `sessao` no agente, ele só vale com um único worker e um único executor no mesmo registro: nunca pela ordem
    const workers = (nomeados as unknown[]).filter((a) => texto(campo(a, "papel")) === "worker");
    const unico = workers.length === 1 && sessoesDoRegistro.length === 1 ? sessoesDoRegistro[0] : null;
    for (const a of workers) {
      const nome = texto(campo(a, "nome"));
      const explicita = texto(campo(a, "sessao"));
      // o vínculo explícito só vale se a sessão for executor deste mesmo registro
      const sessao = explicita !== null ? (sessoesDoRegistro.includes(explicita) ? explicita : null) : unico;
      if (sessao === null || nome === null) continue;
      agentes.set(sessao, { nome, especialista: texto(campo(a, "especialista")) });
    }
  }
  return { agentes, executores };
}

const campo = (objeto: unknown, chave: string): unknown => (typeof objeto === "object" && objeto !== null ? (objeto as Record<string, unknown>)[chave] : undefined);
const texto = (valor: unknown): string | null => (typeof valor === "string" && valor.trim() !== "" ? valor.trim() : null);

/** O bot da pasta `.orca/bots/<bot>` da sessão, ou `null`. */
export function botDaPasta(cwd: string | null): string | null {
  return cwd?.match(PASTA_DE_BOT)?.[1] ?? null;
}

/**
 * Identidade da sessão, pela precedência: (1) vínculo da Factory (registro ou nascimento) com a sessão; (2) linha Papel exata
 * da primeira mensagem; (3) bot, só com a pasta `.orca/bots/<bot>`. Nem o nome da execução nem o título da tarefa entram.
 * Sem nenhuma das três, o nome diz não registrado, com o motivo (o tipo da sessão é de `tipoDaSessao`).
 */
export function identidade(sessao: string, cwd: string | null, mensagem: string | null, vinculos: Map<string, NascimentoDaSessao>): Identidade {
  const vinculo = vinculos.get(sessao) ?? null;
  const linha = linhaPapel(mensagem);
  const bot = botDaPasta(cwd);
  const nomeDeclarado = vinculo?.nome ?? linha?.nome ?? bot ?? null;
  const nome = nomeValido(nomeDeclarado) ? nomeDeclarado : null;
  const especialidadeBruta = vinculo?.especialista ?? linha?.especialidade ?? null;
  const especialidade = especialidadeBruta === null ? null : extraiEspecialidade(especialidadeBruta);
  return {
    nome,
    origem: vinculo ? "factory" : linha ? "mensagem" : bot ? "bot" : null,
    motivoNome: nome !== null ? null : nomeDeclarado !== null ? "nome iniciado por preposição" : mensagem === null ? "sem mensagem inicial, sem vínculo da Factory e fora de pasta de bot" : "primeira mensagem sem a forma Papel, sem vínculo da Factory e fora de pasta de bot",
    especialidade,
    motivoEspecialidade: especialidade !== null ? null : especialidadeBruta !== null ? "especialidade sem identificador inicial válido" : mensagem === null ? "sem mensagem inicial" : "primeira mensagem sem a forma Papel com especialidade",
  };
}

/**
 * O tipo da sessão, só pelo vínculo factual e na ordem em que as provas se sobrepõem: executor do laço (registro da Factory)
 * antes de subagente (spawn provado no banco), que vem antes de conversa de bot (pasta). Sem nenhuma, conversa solta.
 * Não lê o título nem o modelo. O executor vem primeiro porque o laço também grava um spawn para ele.
 */
export function tipoDaSessao(prova: { executorDoLaco: boolean; subagente: boolean; bot: boolean }): TipoDeSessao {
  if (prova.executorDoLaco) return "executor-laco";
  if (prova.subagente) return "subagente";
  if (prova.bot) return "conversa-bot";
  return "conversa-solta";
}

/** Valores distintos na ordem em que as chamadas os usaram (hora, depois id), sem repetir e sem vazio. */
export function emOrdemDeUso<T extends { ts: string | null; id: number }>(chamadas: T[], valor: (c: T) => string | null): string[] {
  const ordem = [...chamadas].sort((a, b) => ((a.ts ?? "") < (b.ts ?? "") ? -1 : (a.ts ?? "") > (b.ts ?? "") ? 1 : a.id - b.id));
  return [...new Set(ordem.map(valor).filter((v): v is string => v !== null && v !== ""))];
}

/** Uma entrada do catálogo: só nome, especialidade (descrição) e fonte. O arquivo do dono tem mais campos, que não são lidos. */
export interface EntradaDoCatalogo {
  nome: string;
  especialidade: string;
  fonte: string;
}

/** Tokens de uma linha, sem total: entrada, saída, escrita de cache (curta e longa) e leitura de cache. */
export interface TokensDaLinha {
  input: number | null;
  output: number | null;
  cacheWriteShort: number | null;
  cacheWriteLong: number | null;
  cacheRead: number | null;
}

export interface LinhaDoAgente {
  /** nome sem o prefixo de catálogo; `null` = sem especialidade declarada */
  especialidade: string | null;
  /** papel pela posição no grafo; `null` só na linha de catálogo que nunca foi chamada */
  papel: Papel | null;
  semEspecialidade: boolean;
  /** execuções da linha que começaram no período */
  chamadas: number;
  /** chamadas de modelo do período (o `calls` do FinOps) */
  chamadasModelo: number;
  tarefas: { numero: number; titulo: string }[];
  /** `null` sem chamada de modelo (sem dado); zeros só na linha de catálogo nunca chamado (zero provado) */
  tokens: TokensDaLinha | null;
  /** `null` quando nenhuma chamada tem preço */
  nanoUsd: number | null;
  /** chamadas sem preço */
  semPreco: number;
  modelos: { modelo: string; chamadas: number; nanoUsd: number | null; semPreco: number }[];
  /** `temperatura` é o `effort` da chamada; `null` = a fonte não trouxe */
  temperaturas: { temperatura: string | null; chamadas: number; nanoUsd: number | null }[];
  ultimaVez: string | null;
  /** tempo de trabalho por execução, em segundos; `null` sem caso */
  tempo: Medida | null;
  /** o nome como veio na fonte, o catálogo que a execução declarou e quantas execuções têm esse nome */
  formas: { nome: string; catalogo: string | null; chamadas: number }[];
  descricao: string | null;
  origem: string | null;
  projetos: string[];
  factories: string[];
}

/** O que a rota já leu do banco e do catálogo: a conta não busca nada por conta própria. */
export interface Apoio {
  /** execução → factory; sem ela, "sem-factory" */
  dona: Map<number, string>;
  /** tarefas do Orca e as execuções que trabalharam nelas (a forma de `tarefasDoOrca`) */
  tarefas: { numero: number; titulo: string; execucoes: number[] }[];
  /** execução → repositório (`repositorios(db)`) */
  projetos: Map<number, string>;
  /** o catálogo lido; `null` = não lido, e a conta sai sem as linhas de zero */
  catalogo: EntradaDoCatalogo[] | null;
}

export interface PerguntaDaConta {
  period: PeriodKey;
  from?: string;
  to?: string;
  factory?: string;
  now: Date;
}

/** Prefixo de catálogo: `agentspec:<família>:<nome>` vira `<nome>`; sem o padrão, o nome fica como veio. */
const PREFIXO_DE_CATALOGO = /^agentspec:[^:]+:(.+)$/;
export function nomeBase(nome: string): string {
  return PREFIXO_DE_CATALOGO.exec(nome)?.[1] ?? nome;
}

/**
 * O catálogo do dono (padrão `~/fabrica/agentes/indice.jsonl`, ou `OBS_AGENTES`). Só nome, especialidade e fonte.
 * Sem arquivo, ou com uma linha que não lê, `null`: a conta não tem a lista toda, e nunca uma lista vazia por falha.
 */
export function lerCatalogo(caminho: string = process.env.OBS_AGENTES || join(homedir(), "fabrica", "agentes", "indice.jsonl")): EntradaDoCatalogo[] | null {
  let texto: string;
  try {
    texto = readFileSync(caminho, "utf8");
  } catch {
    return null;
  }
  const entradas: EntradaDoCatalogo[] = [];
  for (const linha of texto.split("\n")) {
    if (linha.trim() === "") continue;
    const entrada = entradaDe(linha);
    if (entrada === null) return null;
    entradas.push(entrada);
  }
  return entradas;
}

function entradaDe(linha: string): EntradaDoCatalogo | null {
  let valor: unknown;
  try {
    valor = JSON.parse(linha);
  } catch {
    return null;
  }
  if (typeof valor !== "object" || valor === null) return null;
  const { nome, especialidade, fonte } = valor as Record<string, unknown>;
  return typeof nome === "string" && typeof especialidade === "string" && typeof fonte === "string" ? { nome, especialidade, fonte } : null;
}

interface SessaoDaConta {
  id: number;
  role: string | null;
  papel: string | null;
  especialista: string | null;
  catalogo: string | null;
  started_at: string | null;
}

/** Uma execução que entra na conta: começou no período, ou tem chamada nele. */
interface Execucao {
  id: number;
  /** o nome como veio na fonte */
  bruto: string | null;
  /** o nome sem o prefixo de catálogo: a chave da linha */
  nome: string | null;
  catalogo: string | null;
  papel: Papel;
  comecou: boolean;
  factory: string;
  projeto: string | undefined;
  /** chamadas de modelo da execução dentro do período */
  chamadas: Call[];
}

/**
 * A conta por agente do período e da factory. Uma linha por (especialidade, papel). Execução fora do período e da factory não entra;
 * a soma das chamadas de modelo é a mesma do FinOps (`calls` com `ts` em [from, to)). Nada é gravado.
 */
export function contaDosAgentes(db: Db, q: PerguntaDaConta, apoio: Apoio): LinhaDoAgente[] {
  const range = periodRange(q.period, q.now, q.from && q.to ? { from: q.from, to: q.to } : undefined);
  const sessoes = db.raw.prepare("SELECT id, role, papel, especialista, catalogo, started_at FROM run ORDER BY id").all() as unknown as SessaoDaConta[];
  const doPeriodo = group(calls(db, "ts >= ? AND ts < ?", range.from.toISOString(), range.to.toISOString()), (c) => c.runId);
  // o papel vem da mesma regra do FinOps, com todas as execuções (o grafo é global)
  const papeis = papeisDoGrafo(db, sessoes);
  const comecouNoPeriodo = (iso: string | null) => {
    const ms = iso === null ? NaN : Date.parse(iso);
    return ms >= range.from.getTime() && ms < range.to.getTime();
  };

  const execucoes: Execucao[] = [];
  for (const s of sessoes) {
    const chamadas = doPeriodo.get(s.id) ?? [];
    const comecou = comecouNoPeriodo(s.started_at);
    if (!comecou && chamadas.length === 0) continue;
    const factory = apoio.dona.get(s.id) ?? SEM_FACTORY;
    if (q.factory !== undefined && factory !== q.factory) continue;
    const bruto = s.especialista || null;
    execucoes.push({
      id: s.id,
      bruto,
      nome: bruto === null ? null : nomeBase(bruto),
      catalogo: s.catalogo,
      papel: papeis.get(s.id)!,
      comecou,
      factory,
      projeto: apoio.projetos.get(s.id),
      chamadas,
    });
  }

  // o catálogo por nome; se o mesmo nome vier duas vezes, vale a primeira linha
  const doCatalogo = new Map<string, EntradaDoCatalogo>();
  for (const e of apoio.catalogo ?? []) if (!doCatalogo.has(e.nome)) doCatalogo.set(e.nome, e);

  const linhas = [...group(execucoes, (e) => JSON.stringify([e.nome, e.papel]))].map(([, execs]) => linhaDe(execs, apoio, doCatalogo));
  // catálogo sem nenhuma execução (com a factory e o período pedidos): zero provado, não falta de dado
  const comLinha = new Set(linhas.map((l) => l.especialidade));
  for (const e of doCatalogo.values()) if (!comLinha.has(e.nome)) linhas.push(semNenhuma(e));
  return linhas.sort(ordem);
}

/** B-14: chamadas do maior para o menor; empate: nomeados antes, depois especialidade e papel. Entre as de chamadas 0, a que tem chamada de modelo vem antes do catálogo nunca chamado. */
const ordem = (a: LinhaDoAgente, b: LinhaDoAgente) =>
  b.chamadas - a.chamadas ||
  (a.chamadas === 0 ? b.chamadasModelo - a.chamadasModelo : 0) ||
  (a.semEspecialidade === b.semEspecialidade ? 0 : a.semEspecialidade ? 1 : -1) ||
  (a.especialidade ?? "").localeCompare(b.especialidade ?? "") ||
  (a.papel ?? "").localeCompare(b.papel ?? "");

function linhaDe(execs: Execucao[], apoio: Apoio, doCatalogo: Map<string, EntradaDoCatalogo>): LinhaDoAgente {
  const { nome, papel } = execs[0]!;
  const list = execs.flatMap((e) => e.chamadas);
  const m = metric(list);
  const ids = new Set(execs.map((e) => e.id));
  const cat = nome === null ? undefined : doCatalogo.get(nome);
  return {
    especialidade: nome,
    papel,
    semEspecialidade: nome === null,
    chamadas: execs.filter((e) => e.comecou).length,
    chamadasModelo: m.calls,
    tarefas: apoio.tarefas
      .filter((t) => t.execucoes.some((id) => ids.has(id)))
      .map(({ numero, titulo }) => ({ numero, titulo }))
      .sort((a, b) => a.numero - b.numero),
    // sem chamada de modelo não há tokens: null, nunca zero
    tokens: list.length ? tokensDe(m) : null,
    nanoUsd: m.nanoUsd,
    semPreco: m.missing,
    modelos: modelosDe(list),
    temperaturas: temperaturasDe(list),
    ultimaVez: ultimaVez(list),
    tempo: medidas(temposDe(execs)),
    formas: formasDe(execs),
    descricao: cat?.especialidade ?? null,
    origem: cat?.fonte ?? null,
    projetos: [...new Set(execs.flatMap((e) => (e.projeto === undefined ? [] : [e.projeto])))].sort((a, b) => a.localeCompare(b)),
    factories: [...new Set(execs.map((e) => e.factory))].sort((a, b) => a.localeCompare(b)),
  };
}

function semNenhuma(e: EntradaDoCatalogo): LinhaDoAgente {
  return {
    especialidade: e.nome,
    papel: null,
    semEspecialidade: false,
    chamadas: 0,
    chamadasModelo: 0,
    tarefas: [],
    tokens: { input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0 },
    nanoUsd: 0,
    semPreco: 0,
    modelos: [],
    temperaturas: [],
    ultimaVez: null,
    tempo: null,
    formas: [],
    descricao: e.especialidade,
    origem: e.fonte,
    projetos: [],
    factories: [],
  };
}

const tokensDe = (m: Metric): TokensDaLinha => ({
  input: m.tokens.input,
  output: m.tokens.output,
  cacheWriteShort: m.tokens.cacheWriteShort,
  cacheWriteLong: m.tokens.cacheWriteLong,
  cacheRead: m.tokens.cacheRead,
});

function modelosDe(list: Call[]): LinhaDoAgente["modelos"] {
  return [...group(list, (c) => c.model ?? "sem modelo")]
    .map(([modelo, g]) => {
      const m = metric(g);
      return { modelo, chamadas: m.calls, nanoUsd: m.nanoUsd, semPreco: m.missing };
    })
    .sort((a, b) => b.chamadas - a.chamadas || a.modelo.localeCompare(b.modelo));
}

function temperaturasDe(list: Call[]): LinhaDoAgente["temperaturas"] {
  return [...group(list, (c) => c.effort)]
    .map(([temperatura, g]) => ({ temperatura, chamadas: g.length, nanoUsd: metric(g).nanoUsd }))
    .sort((a, b) => {
      if (a.chamadas !== b.chamadas) return b.chamadas - a.chamadas;
      if (a.temperatura === null) return b.temperatura === null ? 0 : 1;
      if (b.temperatura === null) return -1;
      return a.temperatura.localeCompare(b.temperatura);
    });
}

function ultimaVez(list: Call[]): string | null {
  let ultima: string | null = null;
  for (const c of list) if (c.ts !== null && (ultima === null || Date.parse(c.ts) > Date.parse(ultima))) ultima = c.ts;
  return ultima;
}

/** Uma medida por execução com chamadas no período: a união dos trechos das chamadas (pausa de até 10 min é trabalho); zero não entra. */
function temposDe(execs: Execucao[]): number[] {
  return execs.flatMap((e) => {
    const instantes = e.chamadas.map((c) => Date.parse(c.ts ?? "")).filter((ms) => !Number.isNaN(ms));
    const ms = duracaoUnida(trechosDe(instantes));
    return ms > 0 ? [ms / 1000] : [];
  });
}

function formasDe(execs: Execucao[]): LinhaDoAgente["formas"] {
  const formas: LinhaDoAgente["formas"] = [];
  for (const [nome, g] of group(execs, (e) => e.bruto)) {
    if (nome === null) continue;
    // a primeira execução (menor id) diz o catálogo da forma
    formas.push({ nome, catalogo: g[0]!.catalogo, chamadas: g.filter((e) => e.comecou).length });
  }
  return formas.sort((a, b) => b.chamadas - a.chamadas || a.nome.localeCompare(b.nome));
}
