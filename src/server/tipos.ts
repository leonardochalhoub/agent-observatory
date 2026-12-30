// F18a tipos-servidor: a tabela de tipos de tarefa e de etapa (OBS_TIPOS), a classificação de cada caso e as medidas por tipo (tempo, tokens, custo e testes). Só lê: o banco, a tabela e os contratos em cvg/tasks.
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";
import { medidas, type Medida } from "../lib/medidas";
import { periodRange, type PeriodKey } from "../lib/period";
import { text, obj } from "./adapters/types";
import type { Db } from "./db";
import { ciclosDoMedidor, donoDasSessoes, type CicloDoMedidor } from "./etapas";
import { callsByRun, metric } from "./metrics";
import { tarefasDaFactory } from "./recorte";
import { tarefasDoOrca } from "./tarefas";

export type Nivel = "etapa" | "tarefa";
export interface Trilingue {
  pt: string;
  es: string;
  en: string;
}
export interface Tipo {
  id: string;
  nivel: Nivel;
  nome: Trilingue;
  descricao: Trilingue;
  reconhecer: { texto: Trilingue; papel: string[]; especialistas: string[]; caminhos: string[] };
  papel: string;
  especialista: string;
  modelo: string;
  esforco: string;
  pontos: number;
  risco: string;
  testes: { unidade: string; tela: string };
  licoes: string[];
  skills: string[];
  exemplos: string[];
  mudou_em: string;
}
/** Uma unidade a classificar: uma etapa (XS ou S) ou uma tarefa (a união das etapas). */
export interface Unidade {
  nivel: Nivel;
  papeis: string[];
  especialistas: string[];
  arquivos: string[];
}
/** Um caso medido. Tokens, custo e testes são `null` quando não há dado: nunca zero no lugar. */
export interface Caso extends Unidade {
  /** o que identifica o caso: projeto, folha e início (etapa), ou `tarefa-<número>` */
  id: string;
  duracaoS: number;
  tokens: number | null;
  custoNano: number | null;
  testes: number | null;
}
export interface Linha {
  tipo: Tipo;
  casos: number;
  tempo: Medida | null;
  tokens: Medida | null;
  custo: Medida | null;
  testes: Medida | null;
  tokensSemDado: number;
  custoSemDado: number;
  testesSemDado: number;
}
export interface Resumo {
  tipos: Linha[];
  semTipo: Record<Nivel, number>;
}
export type Aviso = { tipo: "sem-tabela" } | { tipo: "sem-contrato"; casos: number };
export interface Resposta extends Resumo {
  avisos: Aviso[];
  /** os dias do período, nas duas pontas incluídas (AAAA-MM-DD, calendário de São Paulo) */
  intervalo: { de: string; ate: string };
}
/** O que a rota decide: o período, o intervalo (só com `periodo` = intervalo) e a factory. */
export interface Filtro {
  periodo: PeriodKey;
  intervalo: { from: string; to: string } | undefined;
  factory: string | null;
}
/** O que um contrato em `cvg/tasks` diz da etapa: os caminhos que toca ou cria, e quantos `eval_N` tem. */
export interface Contrato {
  arquivos: string[];
  testes: number;
}

/** A tabela existe e não passa na conferência: a mensagem diz o campo, nunca o caminho. */
export class TabelaInvalida extends Error {}

/** Caminho da tabela de tipos: `OBS_TIPOS`, senão `~/fabrica/tipos/tipos.json`. */
export function caminhoDaTabela(env: Record<string, string | undefined>): string {
  return env.OBS_TIPOS || join(homedir(), "fabrica", "tipos", "tipos.json");
}

type Dado = Record<string, unknown>;
/** O valor como objeto, ou `undefined` se não for um. */
const dado = (v: unknown): Dado | undefined => (v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Dado) : undefined);
/** Diz se o valor é ausente, null ou texto em branco. */
const vazio = (v: unknown): boolean => v === undefined || v === null || (typeof v === "string" && v.trim() === "");
/** A lista, se todos os itens forem texto; senão `undefined`. */
const lista = (v: unknown): string[] | undefined => {
  if (!Array.isArray(v)) return undefined;
  const itens: unknown[] = v;
  return itens.every((x): x is string => typeof x === "string") ? (itens as string[]) : undefined;
};

const regexes = new Map<string, RegExp>();
/** Expressão regular do padrão, compilada uma vez; padrão inválido lança. */
function regex(padrao: string): RegExp {
  const achada = regexes.get(padrao);
  if (achada) return achada;
  const nova = new RegExp(padrao);
  regexes.set(padrao, nova);
  return nova;
}

/** Um tipo com todo campo obrigatório; o primeiro que falta diz qual, com o caminho em ponto (`testes.tela`). */
function lerTipo(bruto: unknown): Tipo {
  const d = dado(bruto);
  if (d === undefined || typeof d.id !== "string" || d.id.trim() === "") throw new TabelaInvalida("tipo sem id");
  const id = d.id;
  /** Campo obrigatório pelo caminho de chaves; vazio lança `TabelaInvalida`. */
  const ver = (...chave: string[]): unknown => {
    const v = chave.reduce<unknown>((atual, k) => dado(atual)?.[k], d);
    if (vazio(v)) throw new TabelaInvalida(`${id}: falta ${chave.join(".")}`);
    return v;
  };
  /** Campo obrigatório de texto; outro tipo lança `TabelaInvalida`. */
  const txt = (...chave: string[]): string => {
    const v = ver(...chave);
    if (typeof v !== "string") throw new TabelaInvalida(`${id}: ${chave.join(".")} deve ser texto`);
    return v;
  };
  /** Campo obrigatório de lista de textos; outro formato lança `TabelaInvalida`. */
  const arr = (...chave: string[]): string[] => {
    const v = lista(ver(...chave));
    if (v === undefined) throw new TabelaInvalida(`${id}: ${chave.join(".")} deve ser lista de texto`);
    return v;
  };
  /** Campo obrigatório nos três idiomas (pt, es, en). */
  const trilingue = (...chave: string[]): Trilingue => ({ pt: txt(...chave, "pt"), es: txt(...chave, "es"), en: txt(...chave, "en") });

  const nivel = ver("nivel");
  if (nivel !== "etapa" && nivel !== "tarefa") throw new TabelaInvalida(`${id}: nivel inválido`);
  const reconhecer = {
    texto: trilingue("reconhecer", "texto"),
    papel: arr("reconhecer", "papel"),
    especialistas: arr("reconhecer", "especialistas"),
    caminhos: arr("reconhecer", "caminhos"),
  };
  // reconhecer sem nenhum critério não classifica ninguém: conta como falta
  if (reconhecer.papel.length + reconhecer.especialistas.length + reconhecer.caminhos.length === 0) throw new TabelaInvalida(`${id}: falta reconhecer`);
  for (const caminho of reconhecer.caminhos) {
    try {
      regex(caminho);
    } catch {
      throw new TabelaInvalida(`${id}: caminho inválido em reconhecer.caminhos`);
    }
  }
  const testes = { unidade: txt("testes", "unidade"), tela: txt("testes", "tela") };
  const pontos = ver("pontos");
  if (typeof pontos !== "number" || !Number.isFinite(pontos)) throw new TabelaInvalida(`${id}: pontos deve ser número`);
  return {
    id,
    nivel,
    nome: trilingue("nome"),
    descricao: trilingue("descricao"),
    reconhecer,
    papel: txt("papel"),
    especialista: txt("especialista"),
    modelo: txt("modelo"),
    esforco: txt("esforco"),
    pontos,
    risco: txt("risco"),
    testes,
    licoes: arr("licoes"),
    skills: arr("skills"),
    exemplos: arr("exemplos"),
    mudou_em: txt("mudou_em"),
  };
}

/** A tabela inteira, na ordem do arquivo. Arquivo ausente lança o erro do sistema (quem chama checa antes); tabela ruim lança `TabelaInvalida`. */
export function lerTabela(caminho: string): Tipo[] {
  const texto = readFileSync(caminho, "utf8");
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto) as unknown;
  } catch {
    throw new TabelaInvalida("tabela: JSON inválido");
  }
  const d = dado(bruto);
  if (d === undefined || d.versao !== 1 || !Array.isArray(d.tipos)) throw new TabelaInvalida("tabela: versão 1 com lista de tipos");
  const tipos = (d.tipos as unknown[]).map(lerTipo);
  const ids = new Set<string>();
  for (const t of tipos) {
    if (ids.has(t.id)) throw new TabelaInvalida(`${t.id}: id repetido`);
    ids.add(t.id);
  }
  return tipos;
}

/** Primeira linha do mesmo nível em que todo critério não vazio casa (AND entre critérios, OU dentro de cada lista). Nenhuma casa: null. */
export function classificar(tabela: Tipo[], u: Unidade): string | null {
  /** Diz se o critério é vazio ou algum valor está nele. */
  const casa = (criterio: string[], valores: string[]) => criterio.length === 0 || valores.some((v) => criterio.includes(v));
  for (const t of tabela) {
    if (t.nivel !== u.nivel) continue;
    const r = t.reconhecer;
    if (!casa(r.papel, u.papeis) || !casa(r.especialistas, u.especialistas)) continue;
    if (r.caminhos.length > 0 && !u.arquivos.some((a) => r.caminhos.some((c) => regex(c).test(a)))) continue;
    return t.id;
  }
  return null;
}

/** Medidas de um tipo. Tokens, custo e testes sem dado saem da conta e são contados; sem nenhum valor, a medida é nula. */
function linhaDe(tipo: Tipo, casos: Caso[]): Linha {
  const tokens = casos.flatMap((c) => (c.tokens === null ? [] : [c.tokens]));
  const custo = casos.flatMap((c) => (c.custoNano === null ? [] : [c.custoNano]));
  const testes = casos.flatMap((c) => (c.testes === null ? [] : [c.testes]));
  return {
    tipo,
    casos: casos.length,
    tempo: medidas(casos.map((c) => c.duracaoS)),
    tokens: medidas(tokens),
    custo: medidas(custo),
    testes: medidas(testes),
    tokensSemDado: casos.length - tokens.length,
    custoSemDado: casos.length - custo.length,
    testesSemDado: casos.length - testes.length,
  };
}

/** Cada tipo da tabela, na ordem dela (mesmo sem caso); cada caso cai no primeiro tipo que casa, e o que não casa conta em `semTipo`. */
export function porTipo(tabela: Tipo[], casos: Caso[]): Resumo {
  const porId = new Map<string, Caso[]>();
  const semTipo: Record<Nivel, number> = { etapa: 0, tarefa: 0 };
  for (const caso of casos) {
    const id = classificar(tabela, caso);
    if (id === null) {
      semTipo[caso.nivel] += 1;
      continue;
    }
    porId.set(id, [...(porId.get(id) ?? []), caso]);
  }
  return { tipos: tabela.map((t) => linhaDe(t, porId.get(t.id) ?? [])), semTipo };
}

// --- contratos e casos do banco ---

const FOLHA = /^[A-Za-z0-9][A-Za-z0-9._-]{0,200}$/;

/** Arquivos e quantidade de `eval_N` de um contrato; sem cabeçalho legível, null. */
function lerContrato(texto: string): Contrato | null {
  const corpo = texto.replace(/\r\n?/g, "\n");
  const cabecalho = /^---\n([\s\S]*?)\n---\n/.exec(corpo)?.[1];
  if (cabecalho === undefined) return null;
  let campos: unknown;
  try {
    campos = parse(cabecalho) as unknown;
  } catch {
    return null;
  }
  const d = dado(campos);
  /** Lista de caminhos do cabeçalho; `(none)` é vazia e outro formato é null. */
  const caminhosDe = (v: unknown): string[] | null => (v === "(none)" ? [] : (lista(v) ?? null));
  const touches = caminhosDe(d?.touches_paths);
  const creates = caminhosDe(d?.creates_paths);
  if (touches === null || creates === null) return null;
  const evals = new Set([...corpo.matchAll(/\beval_(\d+)\b/g)].map((m) => m[1]));
  return { arquivos: [...touches, ...creates], testes: evals.size };
}

/** O contrato da folha em `cvg/tasks` do primeiro repositório que o tem. Sem o arquivo ou sem cabeçalho legível, nulo. */
export function contratoDe(folha: string, repos: string[]): Contrato | null {
  if (!FOLHA.test(folha) || folha.includes("..")) return null;
  for (const repo of repos) {
    let texto: string;
    try {
      texto = readFileSync(join(repo, "cvg", "tasks", `${folha}.md`), "utf8");
    } catch (erro) {
      const codigo = (erro as NodeJS.ErrnoException).code;
      if (codigo === "ENOENT" || codigo === "ENOTDIR") continue;
      throw erro;
    }
    return lerContrato(texto);
  }
  return null;
}

/** Unidade classificável de uma etapa: papéis, especialistas do registro e arquivos do contrato. */
function unidadeDaEtapa(c: CicloDoMedidor, contrato: Contrato | null): Unidade {
  const executores: unknown[] = Array.isArray(c.linha.executores) ? c.linha.executores : [];
  const supervisor = text(obj(c.linha.supervisor_sessao).claude) !== undefined;
  return {
    nivel: "etapa",
    papeis: [...(supervisor ? ["supervisor"] : []), ...(executores.length > 0 ? ["worker"] : [])],
    especialistas: executores.flatMap((e) => text(obj(e).especialista) ?? []),
    arquivos: contrato?.arquivos ?? [],
  };
}

/**
 * A tarefa é a união das etapas. Tempo e testes somam; tokens e custo só têm soma se todas as etapas têm dado (senão, nulo).
 * Simplificação: a spec deixa em aberto se a medida da tarefa é a soma das etapas ou o relógio da tarefa. Fica a soma;
 * o relógio entra quando a folha 3 decidir (trocar só esta função).
 */
function casoDaTarefa(numero: number, etapas: Caso[]): Caso {
  /** Soma dos valores; null se algum for null. */
  const soma = (valores: (number | null)[]): number | null => (valores.some((v) => v === null) ? null : valores.reduce<number>((s, v) => s + (v ?? 0), 0));
  /** Valores sem repetição, na ordem de entrada. */
  const unicos = (valores: string[]): string[] => [...new Set(valores)];
  return {
    id: `tarefa-${numero}`,
    nivel: "tarefa",
    papeis: unicos(etapas.flatMap((e) => e.papeis)),
    especialistas: unicos(etapas.flatMap((e) => e.especialistas)),
    arquivos: unicos(etapas.flatMap((e) => e.arquivos)),
    duracaoS: etapas.reduce((s, e) => s + e.duracaoS, 0),
    tokens: soma(etapas.map((e) => e.tokens)),
    custoNano: soma(etapas.map((e) => e.custoNano)),
    testes: soma(etapas.map((e) => e.testes)),
  };
}

/** Os casos do período: cada etapa XS ou S uma vez (pela chave do medidor) e a união das etapas de cada tarefa. Só lê. */
export function casosDoBanco(db: Db, r: { from: Date; to: Date; factory: string | null }, repos: string[]): { casos: Caso[]; semContrato: number } {
  const noPeriodo = ciclosDoMedidor(db).filter((c) => {
    if (c.tamanho !== "XS" && c.tamanho !== "S") return false;
    const fim = Date.parse(c.etapa.fim);
    return fim >= r.from.getTime() && fim < r.to.getTime();
  });
  const dono = donoDasSessoes(db, noPeriodo.flatMap((c) => c.sessoes));
  /** Número da tarefa dona de alguma sessão da etapa; sem prova, null. */
  const numeroDe = (c: CicloDoMedidor): number | null => {
    for (const sessao of c.sessoes) {
      const numero = dono(sessao, Date.parse(c.etapa.inicio));
      if (numero !== null) return numero;
    }
    return null;
  };
  const daFactory = r.factory === null ? null : new Set(tarefasDaFactory(db, tarefasDoOrca(db), r.factory).map((t) => t.numero));
  const ciclos = noPeriodo.flatMap((c) => {
    const numero = numeroDe(c);
    return daFactory === null || (numero !== null && daFactory.has(numero)) ? [{ c, numero }] : [];
  });

  // as execuções de todas as sessões, numa consulta; as chamadas de cada uma, numa consulta
  const sessoes = [...new Set(ciclos.flatMap(({ c }) => c.sessoes))];
  const execucoes = new Map(
    (db.raw.prepare("SELECT id, external_id FROM run WHERE external_id IN (SELECT value FROM json_each(?))").all(JSON.stringify(sessoes)) as { id: number; external_id: string }[]).map(
      (l): [string, number] => [l.external_id, l.id],
    ),
  );
  const chamadas = callsByRun(db, [...new Set(execucoes.values())]);
  /** Tokens e custo em nano dólar das sessões da etapa; custo com chamada sem preço é null. */
  const medidoDe = (sessoesDaEtapa: string[]): { tokens: number | null; custoNano: number | null } => {
    const ids = new Set(sessoesDaEtapa.flatMap((s) => { const id = execucoes.get(s); return id === undefined ? [] : [id]; }));
    const m = metric([...ids].flatMap((id) => chamadas.get(id) ?? []));
    // custo com algum modelo sem preço seria soma parcial: sem dado, nulo
    return { tokens: m.tokens.total, custoNano: m.missing === 0 ? m.nanoUsd : null };
  };

  const contratos = new Map<string, Contrato | null>();
  /** Contrato da folha, lido uma vez por chamada; ausente, null. */
  const contratoDaFolha = (folha: string): Contrato | null => {
    if (!contratos.has(folha)) contratos.set(folha, contratoDe(folha, repos));
    return contratos.get(folha) ?? null;
  };
  let semContrato = 0;
  const etapas: Caso[] = [];
  const porTarefa = new Map<number, Caso[]>();
  for (const { c, numero } of ciclos) {
    const contrato = contratoDaFolha(c.etapa.folha);
    if (contrato === null) semContrato += 1;
    const medido = medidoDe(c.sessoes);
    const caso: Caso = {
      id: JSON.stringify([c.projeto, c.etapa.folha, c.etapa.inicio]),
      ...unidadeDaEtapa(c, contrato),
      duracaoS: (Date.parse(c.etapa.fim) - Date.parse(c.etapa.inicio)) / 1000,
      tokens: medido.tokens,
      custoNano: medido.custoNano,
      testes: contrato?.testes ?? null,
    };
    etapas.push(caso);
    if (numero !== null) porTarefa.set(numero, [...(porTarefa.get(numero) ?? []), caso]);
  }
  const tarefas = [...porTarefa].map(([numero, da]) => casoDaTarefa(numero, da));
  return { casos: [...etapas, ...tarefas], semContrato };
}

const DIA_SP = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });

/** O dia civil de São Paulo de um instante, AAAA-MM-DD. */
function diaSP(at: Date): string {
  const partes = DIA_SP.formatToParts(at);
  /** Parte da data (ano, mês ou dia); ausente, texto vazio. */
  const pega = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? "";
  return `${pega("year")}-${pega("month")}-${pega("day")}`;
}

/** Um dia AAAA-MM-DD que existe de verdade (30 de fevereiro não). A rota usa para responder 400. */
export function diaValido(s: string | null): s is string {
  if (s === null || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
}

/** A resposta de `GET /api/tipos`. Sem tabela, todo caso fica sem tipo e o aviso diz por quê. */
export function tiposDoBanco(db: Db, tabela: Tipo[] | null, filtro: Filtro, agora: Date, repos: string[]): Resposta {
  const { from, to } = periodRange(filtro.periodo, agora, filtro.intervalo);
  const { casos, semContrato } = casosDoBanco(db, { from, to, factory: filtro.factory }, repos);
  const avisos: Aviso[] = [];
  if (tabela === null) avisos.push({ tipo: "sem-tabela" });
  if (semContrato > 0) avisos.push({ tipo: "sem-contrato", casos: semContrato });
  // `to` é exclusivo: o último dia incluído é o da véspera da meia-noite final
  return { ...porTipo(tabela ?? [], casos), avisos, intervalo: { de: diaSP(from), ate: diaSP(new Date(to.getTime() - 1)) } };
}
