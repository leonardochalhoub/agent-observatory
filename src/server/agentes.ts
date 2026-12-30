// A conta por agente (T308, parte 1): uma linha por especialidade e papel, com as mesmas chamadas e somas do FinOps.
// Só lê: o banco e o catálogo do dono (OBS_AGENTES). Os números saem de `metric` e `calls`, que o FinOps também usa.
import { readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { medidas, type Medida } from "../lib/medidas";
import { periodRange, type PeriodKey } from "../lib/period";
import { duracaoUnida, trechosDe } from "./contas-tarefas";
import type { Db } from "./db";
import { SEM_FACTORY } from "./factories";
import { execucoesDoPeriodo, group, metric, primeirosPedidos, type Call, type Metric } from "./metrics";
import { papeisDoGrafo, type Papel } from "./papeis";
import { lerNascimentos, type Nascimento } from "./derive";
import { loadConfig } from "./config";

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
const LINHA_PAPEL = /^Papel: (supervisora?|worker|sub-worker|juiz|juíza) (.+?) \| (.+)$/i;
const IDENTIFICADOR_ESPECIALIDADE = /^[\p{L}\p{N}:_.-]+$/u;
const ESPECIALIDADES_GENERICAS = new Set(["especialista", "agentspec"]);
const PREPOSICOES_INICIAIS = new Set(["a", "ante", "após", "até", "com", "contra", "de", "desde", "em", "entre", "para", "perante", "por", "sem", "sob", "sobre", "trás"]);
/** A sessão está numa pasta de bot do Orca: `.orca/bots/<bot>` no caminho. Outra pasta não conta. */
const PASTA_DE_BOT = /(?:^|\/)\.orca\/bots\/([^/]+)(?:\/|$)/;

/**
 * Nome e especialidade da declaração, quando a forma inteira aparece na primeira linha da mensagem ou na primeira linha útil
 * depois do cabeçalho `=== TASK ===` (o preâmbulo do Orca vem antes). `null` quando nenhuma das duas tem a forma.
 */
function declaracaoPapel(mensagem: string | null): { nome: string; especialidade: string; papel: string } | null {
  if (mensagem === null) return null;
  const linhas = mensagem.split("\n").map((l) => l.trim()).filter((l) => l !== "");
  const apos = linhas.indexOf(CABECALHO_DA_TAREFA);
  for (const linha of [linhas[0], apos >= 0 ? linhas[apos + 1] : undefined]) {
    const m = linha?.match(LINHA_PAPEL);
    const nome = m?.[2]?.trim() ?? "";
    const especialidade = m ? extraiEspecialidade(m[3]!) : null;
    if (m && nome !== "" && especialidade !== null) return { nome, especialidade, papel: m[1]! };
    if (m && nome !== "") return { nome, especialidade: m[3]!.trim(), papel: m[1]! };
  }
  return null;
}

/** Nome e especialidade da linha `Papel:` da primeira mensagem; `null` se ela não tem a forma. */
export function linhaPapel(mensagem: string | null): { nome: string; especialidade: string } | null {
  const linha = declaracaoPapel(mensagem);
  return linha && { nome: linha.nome, especialidade: linha.especialidade };
}

/** Usa somente o primeiro termo declarado. Texto posterior nunca vira substituto do identificador. */
function extraiEspecialidade(valor: string): string | null {
  const bruto = valor.trim();
  const termo = bruto.startsWith("<") ? bruto.slice(1).split(">")[0] ?? "" : bruto.split(/\s+/u, 1)[0] ?? "";
  const identificador = termo.replace(/[.,;!?…]+$/u, "");
  if (!IDENTIFICADOR_ESPECIALIDADE.test(identificador) || ESPECIALIDADES_GENERICAS.has(identificador.toLocaleLowerCase("pt-BR"))) return null;
  return identificador;
}

/** Diz se o nome existe, não é vazio e não começa por preposição. */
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

/** O campo `chave` do objeto; `undefined` se não é objeto. */
const campo = (objeto: unknown, chave: string): unknown => (typeof objeto === "object" && objeto !== null ? (objeto as Record<string, unknown>)[chave] : undefined);
/** O texto sem espaços nas pontas; `null` se não é texto ou está vazio. */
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

export interface SessaoAgentes {
  sessaoId: string;
  nome: string | null;
  papel: Papel | "executor" | "supervisora" | "juíza" | null;
  especialidade: string | null;
  modelos: string[];
  esforcos: string[];
  nanoUsd: number | null;
  tarefas: { numero: number; titulo: string }[];
}

type Registro = { id: number; ts: string | null; body: string | null };

interface Provas {
  vinculos: Map<string, NascimentoDaSessao>;
  executores: Set<string>;
}

interface RevisaoDasProvas {
  versao: number;
  mudancas: number;
  evento: number | null;
}

interface ProvasEmCache extends Provas {
  revisao: RevisaoDasProvas;
  agentes: Map<string, NascimentoDaSessao>;
  porSessao: Map<string, Pick<Registro, "id" | "ts">>;
  arquivo: string | undefined;
  fontesFactory: string | null;
  nascidos: Map<string, NascimentoDaSessao>;
}

const cacheProvas = new WeakMap<Db["raw"], ProvasEmCache>();

/** Marca do banco (versão dos dados, escritas da conexão e maior evento) que diz se as provas guardadas ainda valem. */
function revisaoDasProvas(db: Db): RevisaoDasProvas {
  const { data_version: versao } = db.raw.prepare("PRAGMA data_version").get() as { data_version: number };
  return { versao, ...db.raw.prepare("SELECT total_changes() AS mudancas, (SELECT max(id) FROM event) AS evento").get() } as RevisaoDasProvas;
}

/** Acrescenta às provas os executores e nomes dos registros; para a mesma sessão vale a linha mais nova. */
function guardaRegistros(cache: ProvasEmCache, registros: Registro[]) {
  for (const { id, ts, body } of registros) {
    const { agentes, executores } = leRegistros([body]);
    for (const sessao of executores) cache.executores.add(sessao);
    for (const [sessao, agente] of agentes) {
      const anterior = cache.porSessao.get(sessao);
      // A mesma ordem de SQLite em ORDER BY ts, id, inclusive para apêndices retrodatados.
      const maisNovo = !anterior || (ts === anterior.ts
        ? id > anterior.id
        : ts !== null && (anterior.ts === null || ts > anterior.ts));
      if (!maisNovo) continue;
      cache.porSessao.set(sessao, { id, ts });
      cache.agentes.set(sessao, agente);
      if (!cache.nascidos.has(sessao)) cache.vinculos.set(sessao, agente);
    }
  }
}

/** Os cursores dos `factory/runs.jsonl`: uma marca que muda quando um deles muda, e os caminhos. */
function fontesDaFactory(db: Db): { marca: string; caminhos: Set<string> } {
  // Os livros de worktrees também vêm de registroDaPasta, em factory/runs.jsonl.
  const cursores = db.raw.prepare(`SELECT path, inode, size, mtime, offset, line, updated_at, removed, tail
    FROM cursor WHERE path GLOB '*/factory/runs.jsonl' OR path = 'factory/runs.jsonl' ORDER BY path`
  ).all() as { path: string }[];
  return { marca: JSON.stringify(cursores), caminhos: new Set(cursores.map((c) => c.path)) };
}

/** Relê do banco todos os registros da Factory e refaz executores, nomes e vínculos. */
function carregaRegistros(db: Db, cache: ProvasEmCache, fontes: ReturnType<typeof fontesDaFactory>) {
  const registros = db.raw.prepare(`SELECT /* provas-registros-iniciais */ id, ts, body, src_path FROM event
    WHERE type = 'registro' AND run_id IN (SELECT id FROM run WHERE source = 'fabrica') ORDER BY ts, id`
  ).all() as (Registro & { src_path: string })[];
  cache.fontesFactory = fontes.caminhos.size > 0 && registros.every((r) => fontes.caminhos.has(r.src_path)) ? fontes.marca : null;
  cache.agentes = new Map();
  cache.porSessao = new Map();
  cache.executores = new Set();
  cache.vinculos = new Map(cache.nascidos);
  guardaRegistros(cache, registros);
}

/** Monta do zero o cache de provas a partir do banco. */
function carregaProvas(db: Db, revisao: RevisaoDasProvas): ProvasEmCache {
  const cache: ProvasEmCache = {
    revisao, agentes: new Map(), porSessao: new Map(), executores: new Set(), vinculos: new Map(),
    nascidos: new Map(), arquivo: undefined, fontesFactory: null,
  };
  carregaRegistros(db, cache, fontesDaFactory(db));
  return cache;
}

/** Traz o cache à revisão atual lendo só os eventos novos quando é seguro; senão relê os registros. */
function atualizaProvas(db: Db, cache: ProvasEmCache, revisao: RevisaoDasProvas): void {
  const anterior = cache.revisao;
  const escritas = revisao.mudancas - anterior.mudancas;
  const externo = revisao.versao !== anterior.versao;
  const eventoRegrediu = anterior.evento !== null && (revisao.evento === null || revisao.evento < anterior.evento);
  if (!externo && escritas === 0 && revisao.evento === anterior.evento) return;
  const fontes = fontesDaFactory(db);
  if (externo || eventoRegrediu || cache.fontesFactory !== null || fontes.caminhos.size > 0) {
    // O writer atualiza o cursor e as provas na mesma transação. Sem cobertura, por exemplo em banco antigo,
    // um commit externo não pode ser distinguido de uma releitura.
    if (cache.fontesFactory === null || fontes.marca !== cache.fontesFactory) carregaRegistros(db, cache, fontes);
    cache.revisao = revisao;
    return;
  }
  // O ingest usa INSERT OR IGNORE. Se nem toda escrita virou uma linha nova, pode ter havido releitura.
  const eventos = revisao.evento === anterior.evento ? [] : db.raw.prepare(`
    SELECT /* provas-eventos-novos */ e.id, e.ts,
      CASE WHEN e.type = 'registro' AND r.source = 'fabrica' THEN e.body END AS body
    FROM event AS e LEFT JOIN run AS r ON r.id = e.run_id WHERE e.id > ?`
  ).all(anterior.evento ?? -Infinity) as Registro[];
  if (escritas !== eventos.length) {
    carregaRegistros(db, cache, fontes);
  } else {
    guardaRegistros(cache, eventos);
  }
  cache.revisao = revisao;
}

/** Marca do arquivo de nascimentos (nó, datas e tamanho), ou só o caminho se o arquivo não existe. */
function revisaoDosNascimentos(caminho: string | null): string {
  const info = caminho && statSync(caminho, { throwIfNoEntry: false });
  return JSON.stringify(info ? [caminho, info.ino, info.mtimeMs, info.ctimeMs, info.size] : [caminho]);
}

/** Registros da Factory podem provar a sessão mesmo quando o marcador pertence a outra árvore. */
export function provasDasSessoes(db: Db): Provas {
  const revisao = revisaoDasProvas(db);
  // Uma transação pode voltar atrás sem reduzir total_changes().
  const emTransacao = db.raw.isTransaction;
  let cache = emTransacao ? undefined : cacheProvas.get(db.raw);
  if (cache) {
    atualizaProvas(db, cache, revisao);
  } else {
    cache = carregaProvas(db, revisao);
    if (!emTransacao) cacheProvas.set(db.raw, cache);
  }
  const caminho = loadConfig().nascimentos;
  const arquivo = revisaoDosNascimentos(caminho);
  if (cache.arquivo !== arquivo) {
    cache.nascidos = indiceDeNascimentos(lerNascimentos(caminho));
    cache.vinculos = new Map(cache.agentes);
    for (const [sessao, nascimento] of cache.nascidos) cache.vinculos.set(sessao, nascimento);
    cache.arquivo = arquivo;
  }
  return { vinculos: cache.vinculos, executores: cache.executores };
}

type SessaoComPapel = { external_id: string; kind: string; role: string | null; papel: string | null };

/** Papel da sessão: executor do laço é `worker`; senão vale o do grafo, ou o gravado quando o grafo só diz `agente`; `null` sem nenhum. */
function papelDaSessao(run: SessaoComPapel, executores: Set<string>, papelDoGrafo: Papel | null): Papel | null {
  const executorDoLaco = run.kind === "fabrica_role" && run.role === "executor";
  if (executorDoLaco || executores.has(run.external_id)) return "worker";
  if (papelDoGrafo !== null && papelDoGrafo !== "agente") return papelDoGrafo;
  if (run.papel === "worker" || run.papel === "supervisor") return run.papel;
  return papelDoGrafo;
}

/** Nome, especialidade, papel, modelos, esforços e custo em nano dólar de uma sessão; o custo é `null` se alguma chamada não tem preço. */
export function fatosDaSessao(
  run: SessaoComPapel & { cwd: string | null; name: string | null; especialista: string | null },
  mensagem: string | null,
  provas: Provas,
  papelDoGrafo: Papel | null,
  chamadas: Call[],
): Omit<SessaoAgentes, "tarefas"> {
  const { nome, especialidade } = identidade(run.external_id, run.cwd, mensagem, provas.vinculos);
  const custo = metric(chamadas);
  const declarado = declaracaoPapel(mensagem)?.papel.toLowerCase();
  let papel: SessaoAgentes["papel"] = papelDaSessao(run, provas.executores, papelDoGrafo);
  if (papel === "supervisor" && declarado === "supervisora") papel = declarado;
  else if (papel === "juiz" && declarado === "juíza") papel = declarado;
  return {
    sessaoId: run.external_id,
    nome: nome ?? texto(run.name),
    especialidade: especialidade ?? texto(run.especialista),
    papel,
    modelos: emOrdemDeUso(chamadas, (c) => c.model),
    esforcos: emOrdemDeUso(chamadas, (c) => c.effort),
    nanoUsd: custo.missing === 0 ? custo.nanoUsd : null,
  };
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
  sessoes?: SessaoAgentes[];
  /** nome sem o prefixo de catálogo; `null` = sem especialidade declarada */
  especialidade: string | null;
  /** papel pela posição no grafo; `null` só na linha de catálogo que nunca foi chamada */
  papel: Papel | null;
  semEspecialidade: boolean;
  /** execuções distintas da linha com atividade comprovada no período */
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
/** O nome da especialidade sem o prefixo `agentspec:<família>:`. */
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

/** Só os nomes do catálogo, para validar especialista; sem catálogo, conjunto vazio. */
export const nomesDoCatalogo = (): ReadonlySet<string> => new Set((lerCatalogo() ?? []).map((e) => e.nome));

/** Lê uma linha do catálogo; `null` se não é JSON ou falta `nome`, `especialidade` ou `fonte` em texto. */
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

interface SessaoDaConta extends SessaoComPapel {
  id: number;
  source: string;
  started_at: string | null;
  cwd: string | null;
  name: string | null;
  especialista: string | null;
  catalogo: string | null;
}

/** Uma execução com atividade comprovada no período. */
interface Execucao {
  id: number;
  sessao: SessaoAgentes;
  /** o nome como veio na fonte */
  bruto: string | null;
  /** o nome sem o prefixo de catálogo: a chave da linha */
  nome: string | null;
  catalogo: string | null;
  papel: Papel;
  factory: string;
  projeto: string | undefined;
  /** chamadas de modelo da execução dentro do período */
  chamadas: Call[];
}

/** As linhas da conta por agente do período e da factory (`resumoDosAgentes` sem o total de excluídos). */
export function contaDosAgentes(db: Db, q: PerguntaDaConta, apoio: Apoio): LinhaDoAgente[] {
  return resumoDosAgentes(db, q, apoio).rows;
}

/**
 * A conta por agente do período e da factory. Uma linha por (especialidade, papel). Execução fora do período e da factory não entra;
 * a soma das chamadas de modelo é a mesma do FinOps (`calls` com `ts` em [from, to)). Nada é gravado.
 */
export function resumoDosAgentes(db: Db, q: PerguntaDaConta, apoio: Apoio): { rows: LinhaDoAgente[]; registrosFactoryExcluidos: number } {
  const range = periodRange(q.period, q.now, q.from && q.to ? { from: q.from, to: q.to } : undefined);
  const de = range.from.getTime();
  const ate = range.to.getTime();
  const sessoes = db.raw.prepare("SELECT id, external_id, cwd, kind, role, papel, name, especialista, catalogo, source, started_at FROM run ORDER BY id").all() as unknown as SessaoDaConta[];
  const doPeriodo = execucoesDoPeriodo(db, range);
  // o papel vem da mesma regra do FinOps, com todas as execuções (o grafo é global)
  const papeis = papeisDoGrafo(db, sessoes);
  const provas = provasDasSessoes(db);
  const pedidos = primeirosPedidos(db, [...doPeriodo.keys()]);
  const tarefasPorSessao = new Map<number, SessaoAgentes["tarefas"]>();
  for (const { numero, titulo, execucoes } of apoio.tarefas) {
    for (const id of new Set(execucoes)) {
      const tarefas = tarefasPorSessao.get(id) ?? [];
      tarefas.push({ numero, titulo });
      tarefasPorSessao.set(id, tarefas);
    }
  }
  const execucoes: Execucao[] = [];
  let registrosFactoryExcluidos = 0;
  for (const s of sessoes) {
    const factory = apoio.dona.get(s.id) ?? SEM_FACTORY;
    if (q.factory !== undefined && factory !== q.factory) continue;
    if (s.source === "fabrica" && s.kind === "fabrica_role") {
      const inicio = s.started_at === null ? NaN : Date.parse(s.started_at);
      if (inicio >= de && inicio < ate) registrosFactoryExcluidos++;
      continue;
    }
    const chamadas = doPeriodo.get(s.id);
    if (chamadas === undefined) continue;
    const bruto = s.especialista || null;
    execucoes.push({
      id: s.id,
      sessao: {
        ...fatosDaSessao(s, pedidos.get(s.id) ?? null, provas, papeis.get(s.id) ?? null, chamadas),
        tarefas: (tarefasPorSessao.get(s.id) ?? []).sort((a, b) => a.numero - b.numero),
      },
      bruto,
      nome: bruto === null ? null : nomeBase(bruto),
      catalogo: s.catalogo,
      papel: papelDaSessao(s, provas.executores, papeis.get(s.id) ?? null)!,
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
  return { rows: linhas.sort(ordem), registrosFactoryExcluidos };
}

/** Execuções do maior para o menor; empate: nomeados antes, depois especialidade e papel. */
const ordem = (a: LinhaDoAgente, b: LinhaDoAgente) =>
  b.chamadas - a.chamadas ||
  (a.semEspecialidade === b.semEspecialidade ? 0 : a.semEspecialidade ? 1 : -1) ||
  (a.especialidade ?? "").localeCompare(b.especialidade ?? "") ||
  (a.papel ?? "").localeCompare(b.papel ?? "");

/** Soma as execuções de um par especialidade e papel numa linha da conta; tokens e tempo ficam `null` sem dado. */
function linhaDe(execs: Execucao[], apoio: Apoio, doCatalogo: Map<string, EntradaDoCatalogo>): LinhaDoAgente {
  const { nome, papel } = execs[0]!;
  const list = execs.flatMap((e) => e.chamadas);
  const m = metric(list);
  const ids = new Set(execs.map((e) => e.id));
  const cat = nome === null ? undefined : doCatalogo.get(nome);
  return {
    sessoes: execs.map((e) => e.sessao),
    especialidade: nome,
    papel,
    semEspecialidade: nome === null,
    chamadas: execs.length,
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

/** Linha com zeros provados para o especialista do catálogo sem nenhuma execução. */
function semNenhuma(e: EntradaDoCatalogo): LinhaDoAgente {
  return {
    sessoes: [],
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

/** Os tokens da métrica, separados por categoria, sem total. */
const tokensDe = (m: Metric): TokensDaLinha => ({
  input: m.tokens.input,
  output: m.tokens.output,
  cacheWriteShort: m.tokens.cacheWriteShort,
  cacheWriteLong: m.tokens.cacheWriteLong,
  cacheRead: m.tokens.cacheRead,
});

/** Chamadas e custo em nano dólar por modelo (`sem modelo` quando falta), do mais chamado ao menos. */
function modelosDe(list: Call[]): LinhaDoAgente["modelos"] {
  return [...group(list, (c) => c.model ?? "sem modelo")]
    .map(([modelo, g]) => {
      const m = metric(g);
      return { modelo, chamadas: m.calls, nanoUsd: m.nanoUsd, semPreco: m.missing };
    })
    .sort((a, b) => b.chamadas - a.chamadas || a.modelo.localeCompare(b.modelo));
}

/** Chamadas e custo em nano dólar por esforço (`null` quando a fonte não trouxe), do mais chamado ao menos. */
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

/** A hora mais nova entre as chamadas; `null` se nenhuma tem hora. */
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

/** Cada nome como veio na fonte, com o catálogo da primeira execução e a quantidade de execuções. */
function formasDe(execs: Execucao[]): LinhaDoAgente["formas"] {
  const formas: LinhaDoAgente["formas"] = [];
  for (const [nome, g] of group(execs, (e) => e.bruto)) {
    if (nome === null) continue;
    // a primeira execução (menor id) diz o catálogo da forma
    formas.push({ nome, catalogo: g[0]!.catalogo, chamadas: g.length });
  }
  return formas.sort((a, b) => b.chamadas - a.chamadas || a.nome.localeCompare(b.nome));
}
