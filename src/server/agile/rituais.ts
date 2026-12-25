// Aceite dos rituais sugeridos, no `rituais.jsonl` da pasta do registro. Só cresce: aceitar, cancelar e desfazer são linhas novas; nada é apagado.
// Por sprint e chave o estado é uma pilha: aceitar empilha `aceito`, cancelar empilha `cancelado`, desfazer desempilha.
// Linha que não lê é contada no log, sem conteúdo (como em `sprints.jsonl`).
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { refinamentoDe, rituaisPadrao, sugestaoRefinamento, type Ritual, type Sugestao } from "../../lib/rituais";
import { diaDeSP, sprintDe, sprintDoAno, type Sprint } from "../../lib/sprint";
import { pasta } from "./registro";
import { estadoDasSprints, factoryConhecida } from "./sprints";

export type Acao = "aceitar" | "cancelar" | "desfazer";
export type MotivoRitual = "factory-desconhecida" | "chave-desconhecida" | "sem-sugestao" | "nao-aceita" | "ja-aceita" | "nada-a-desfazer";
export type Resultado = { ok: true } | { ok: false; motivo: MotivoRitual };
export interface EstadoDosRituais {
  factory: string;
  sprint: Sprint;
  /** o dia de hoje em São Paulo (AAAA-MM-DD), pelo relógio do servidor: a coluna dele leva a marca */
  hoje: string;
  /** os padrão, mais o Refinamento quando foi aceito */
  rituais: Ritual[];
  /** a sugestão, com a razão; `null` sem histórias abertas sem pontos */
  sugestao: (Sugestao & { aceita: boolean }) | null;
}

type TipoDeLinha = "ritual-aceito" | "ritual-cancelado" | "ritual-desfeito";
interface Linha {
  v: 1;
  tipo: TipoDeLinha;
  factory: string;
  ano: number;
  numero: number;
  chave: string;
  em: string;
}
type Pilha = ("aceito" | "cancelado")[];

const NOME = "rituais.jsonl";
const arquivo = (): string => join(pasta(), NOME);
const TIPOS: readonly string[] = ["ritual-aceito", "ritual-cancelado", "ritual-desfeito"];
const inteiro = (v: unknown): v is number => Number.isSafeInteger(v);

/** A linha como registro, ou `null` se não é uma linha desta versão. */
function linhaDe(texto: string): Linha | null {
  let v: unknown;
  try {
    v = JSON.parse(texto);
  } catch {
    return null;
  }
  if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
  const { tipo, factory, ano, numero, chave, em } = v as Record<string, unknown>;
  if ((v as { v?: unknown }).v !== 1 || typeof tipo !== "string" || !TIPOS.includes(tipo)) return null;
  if (typeof factory !== "string" || !inteiro(ano) || !inteiro(numero) || typeof chave !== "string" || typeof em !== "string") return null;
  return { v: 1, tipo: tipo as TipoDeLinha, factory, ano, numero, chave, em };
}

/** As linhas que leem, na ordem do arquivo. Sem arquivo, nenhuma. Não cria o arquivo. */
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
  if (ilegiveis > 0) console.error(`rituais.jsonl: ${ilegiveis} linha(s) ilegível(is) ignorada(s)`);
  return linhas;
}

/** Acrescenta uma linha. Só isto escreve no arquivo. */
function grava(linha: Linha): void {
  mkdirSync(pasta(), { recursive: true, mode: 0o700 });
  appendFileSync(arquivo(), `${JSON.stringify(linha)}\n`, { mode: 0o600 });
}

/** A pilha de uma sprint e chave, montada na ordem do arquivo. */
function pilhaDe(linhas: Linha[], factory: string, sprint: Sprint, chave: string): Pilha {
  const pilha: Pilha = [];
  for (const l of linhas) {
    if (l.factory !== factory || l.ano !== sprint.ano || l.numero !== sprint.numero || l.chave !== chave) continue;
    if (l.tipo === "ritual-aceito") pilha.push("aceito");
    else if (l.tipo === "ritual-cancelado") pilha.push("cancelado");
    else pilha.pop();
  }
  return pilha;
}

/** A sprint da agenda: a aberta da factory, ou a que Iniciar começa. */
function sprintDaAgenda(factory: string, agora: Date): Sprint {
  const estado = estadoDasSprints(factory, agora);
  if (estado.aberta !== null) return sprintDoAno(estado.aberta.ano, estado.aberta.numero);
  return estado.proxima ?? sprintDe(diaDeSP(agora));
}

/** O que a agenda mostra agora. Não escreve. `semPontos` é o número de histórias abertas sem pontos da factory. */
export function estadoDosRituais(factory: string, agora: Date, semPontos: number): EstadoDosRituais {
  const sprint = sprintDaAgenda(factory, agora);
  const aceito = pilhaDe(lerLinhas(), factory, sprint, "Refinamento").at(-1) === "aceito";
  const padrao = rituaisPadrao(sprint);
  const sugestao = sugestaoRefinamento(sprint, semPontos);
  return {
    factory,
    sprint,
    hoje: diaDeSP(agora),
    rituais: aceito ? [...padrao, refinamentoDe(sprint)] : padrao,
    sugestao: sugestao === null ? null : { ...sugestao, aceita: aceito },
  };
}

/** Aceita, cancela ou desfaz a sugestão da chave. Recusa sem gravar nada. Só `Refinamento` é chave válida. */
export function acaoDoRitual(factory: string, acao: Acao, chave: string, agora: Date, semPontos: number): Resultado {
  if (!factoryConhecida(factory)) return { ok: false, motivo: "factory-desconhecida" };
  if (chave !== "Refinamento") return { ok: false, motivo: "chave-desconhecida" };
  const sprint = sprintDaAgenda(factory, agora);
  const pilha = pilhaDe(lerLinhas(), factory, sprint, chave);
  const aceito = pilha.at(-1) === "aceito";
  let tipo: TipoDeLinha;
  if (acao === "aceitar") {
    if (sugestaoRefinamento(sprint, semPontos) === null) return { ok: false, motivo: "sem-sugestao" };
    if (aceito) return { ok: false, motivo: "ja-aceita" };
    tipo = "ritual-aceito";
  } else if (acao === "cancelar") {
    if (!aceito) return { ok: false, motivo: "nao-aceita" };
    tipo = "ritual-cancelado";
  } else {
    if (pilha.length === 0) return { ok: false, motivo: "nada-a-desfazer" };
    tipo = "ritual-desfeito";
  }
  grava({ v: 1, tipo, factory, ano: sprint.ano, numero: sprint.numero, chave, em: agora.toISOString() });
  return { ok: true };
}
