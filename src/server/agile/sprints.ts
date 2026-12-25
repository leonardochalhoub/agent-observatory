// Início e revisão das sprints, no `sprints.jsonl` da pasta do registro. Só cresce: cada ação é uma linha nova; nada é apagado nem reescrito.
// Não lê o banco nem o Orca: quem fecha passa as histórias. Linha que não lê é contada e avisada no log, sem conteúdo.
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { diaDeSP, proximaSprint, sprintDe, sprintDoAno, type Sprint, type SprintRef } from "../../lib/sprint";
import { lerRegistro, objeto, pasta } from "./registro";

export type Destino = "proxima" | "backlog";
/** Uma história como a rota a entrega. `coluna` nula é cancelada e não entra na revisão. */
export interface HistoriaDaRevisao {
  numero: number;
  titulo: string;
  pontos: number | null;
  coluna: string | null;
}
export interface Feita {
  numero: number;
  titulo: string;
  pontos: number | null;
}
export interface NaoTerminada extends Feita {
  coluna: string;
  destino: Destino;
}
/** A revisão de uma sprint fechada, como ficou no dia. */
export interface Revisao extends SprintRef {
  fechouEm: string;
  feitas: Feita[];
  naoTerminadas: NaoTerminada[];
}
export interface Aberta extends SprintRef {
  iniciouEm: string;
}
export interface Estado {
  factory: string;
  aberta: Aberta | null;
  /** a que Iniciar começa; nula com uma sprint aberta */
  proxima: Sprint | null;
  revisoes: Revisao[];
}
export type Motivo = "ja-aberta" | "sem-aberta" | "destino-invalido" | "factory-desconhecida";
export type Resultado<T> = { ok: true; valor: T } | { ok: false; motivo: Motivo };

type Linha =
  | { tipo: "sprint-iniciou"; factory: string; ano: number; numero: number; em: string }
  | { tipo: "sprint-fechou"; factory: string; ano: number; numero: number; em: string; feitas: Feita[]; naoTerminadas: NaoTerminada[] };

const NOME = "sprints.jsonl";
const arquivo = (): string => join(pasta(), NOME);
const inteiro = (v: unknown): v is number => Number.isSafeInteger(v);
const ehDestino = (v: unknown): v is Destino => v === "proxima" || v === "backlog";

function feitaDe(v: unknown): Feita | null {
  if (!objeto(v) || !inteiro(v.numero) || typeof v.titulo !== "string" || (v.pontos !== null && typeof v.pontos !== "number")) return null;
  return { numero: v.numero, titulo: v.titulo, pontos: v.pontos };
}

function naoTerminadaDe(v: unknown): NaoTerminada | null {
  const feita = feitaDe(v);
  if (feita === null || !objeto(v) || typeof v.coluna !== "string" || !ehDestino(v.destino)) return null;
  return { ...feita, coluna: v.coluna, destino: v.destino };
}

/** A linha como registro, ou `null` se não é uma linha desta versão. */
function linhaDe(texto: string): Linha | null {
  let v: unknown;
  try {
    v = JSON.parse(texto);
  } catch {
    return null;
  }
  if (!objeto(v) || v.v !== 1) return null;
  const { factory, ano, numero, em } = v;
  if (typeof factory !== "string" || !inteiro(ano) || !inteiro(numero) || typeof em !== "string" || Number.isNaN(Date.parse(em))) return null;
  if (v.tipo === "sprint-iniciou") return { tipo: "sprint-iniciou", factory, ano, numero, em };
  if (v.tipo !== "sprint-fechou" || !Array.isArray(v.feitas) || !Array.isArray(v.naoTerminadas)) return null;
  const feitas = v.feitas.flatMap((x: unknown) => feitaDe(x) ?? []);
  const naoTerminadas = v.naoTerminadas.flatMap((x: unknown) => naoTerminadaDe(x) ?? []);
  if (feitas.length !== v.feitas.length || naoTerminadas.length !== v.naoTerminadas.length) return null;
  return { tipo: "sprint-fechou", factory, ano, numero, em, feitas, naoTerminadas };
}

/** As linhas que leem, na ordem do arquivo. Sem arquivo, nenhuma. Linha que não lê é contada no log, sem o conteúdo. */
function lerLinhas(): Linha[] {
  let texto: string;
  try {
    texto = readFileSync(arquivo(), "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
  const linhas: Linha[] = [];
  let ilegiveis = 0;
  for (const bruta of texto.split("\n")) {
    if (!bruta.trim()) continue;
    const linha = linhaDe(bruta);
    if (linha === null) ilegiveis += 1;
    else linhas.push(linha);
  }
  if (ilegiveis > 0) console.error(`sprints.jsonl: ${ilegiveis} linha(s) ilegível(is) ignorada(s)`);
  return linhas;
}

/** Acrescenta uma linha. Só isto escreve no arquivo. */
function grava(linha: Linha): void {
  mkdirSync(pasta(), { recursive: true, mode: 0o700 });
  appendFileSync(arquivo(), `${JSON.stringify({ v: 1, ...linha })}\n`, { mode: 0o600 });
}

/** A factory existe no registro da Factory. */
export const factoryConhecida = (factory: string): boolean => lerRegistro().factories.has(factory);

/** A sprint aberta da factory (a última iniciada e não fechada) e as revisões dela, na ordem do arquivo. */
function vidaDa(factory: string, linhas: Linha[]): { aberta: Aberta | null; revisoes: Revisao[] } {
  let aberta: Aberta | null = null;
  const revisoes: Revisao[] = [];
  for (const l of linhas) {
    if (l.factory !== factory) continue;
    if (l.tipo === "sprint-iniciou") {
      aberta = { ano: l.ano, numero: l.numero, iniciouEm: l.em };
    } else {
      aberta = null;
      revisoes.push({ ano: l.ano, numero: l.numero, fechouEm: l.em, feitas: l.feitas, naoTerminadas: l.naoTerminadas });
    }
  }
  return { aberta, revisoes };
}

/**
 * A sprint que Iniciar começa: a maior entre a de hoje e a seguinte à última fechada (REG-8). Sem nenhuma fechada, a de hoje.
 * `ano * 100 + numero` ordena as sprints, porque o número vai até 53.
 */
function proximaDe(revisoes: Revisao[], agora: Date): Sprint {
  const hoje = sprintDe(diaDeSP(agora));
  const ultima = revisoes.at(-1);
  if (ultima === undefined) return hoje;
  const depois = proximaSprint(ultima);
  return depois.ano * 100 + depois.numero > hoje.ano * 100 + hoje.numero ? sprintDoAno(depois.ano, depois.numero) : hoje;
}

/** O estado da factory agora: a sprint aberta, a que Iniciar começa e as revisões. Não escreve. */
export function estadoDasSprints(factory: string, agora: Date): Estado {
  const { aberta, revisoes } = vidaDa(factory, lerLinhas());
  return { factory, aberta, proxima: aberta === null ? proximaDe(revisoes, agora) : null, revisoes };
}

/** Inicia a próxima sprint da factory, com o instante em UTC. Com uma aberta, recusa (`ja-aberta`). */
export function iniciaSprint(factory: string, agora: Date): Resultado<Aberta> {
  if (!factoryConhecida(factory)) return { ok: false, motivo: "factory-desconhecida" };
  const { aberta, revisoes } = vidaDa(factory, lerLinhas());
  if (aberta !== null) return { ok: false, motivo: "ja-aberta" };
  const { ano, numero } = proximaDe(revisoes, agora);
  const em = agora.toISOString();
  grava({ tipo: "sprint-iniciou", factory, ano, numero, em });
  return { ok: true, valor: { ano, numero, iniciouEm: em } };
}

/**
 * Fecha a sprint aberta da factory e grava a revisão. Feitas são as de coluna `concluida`; as não terminadas levam o destino
 * (`proxima` por padrão). `decisoes` é número da história → destino, e só vale para não terminada. Recusa sem gravar nada.
 */
export function fechaSprint(factory: string, agora: Date, decisoes: Record<string, string>, historias: HistoriaDaRevisao[]): Resultado<Revisao> {
  if (!factoryConhecida(factory)) return { ok: false, motivo: "factory-desconhecida" };
  const { aberta } = vidaDa(factory, lerLinhas());
  if (aberta === null) return { ok: false, motivo: "sem-aberta" };
  const feitas: Feita[] = [];
  const naoTerminadas: NaoTerminada[] = [];
  for (const h of historias) {
    if (h.coluna === null) continue;
    if (h.coluna === "concluida") feitas.push({ numero: h.numero, titulo: h.titulo, pontos: h.pontos });
    else naoTerminadas.push({ numero: h.numero, titulo: h.titulo, pontos: h.pontos, coluna: h.coluna, destino: "proxima" });
  }
  for (const [numero, destino] of Object.entries(decisoes)) {
    const alvo = naoTerminadas.find((h) => String(h.numero) === numero);
    if (alvo === undefined || !ehDestino(destino)) return { ok: false, motivo: "destino-invalido" };
    alvo.destino = destino;
  }
  const em = agora.toISOString();
  const { ano, numero } = aberta;
  grava({ tipo: "sprint-fechou", factory, ano, numero, em, feitas, naoTerminadas });
  return { ok: true, valor: { ano, numero, fechouEm: em, feitas, naoTerminadas } };
}
