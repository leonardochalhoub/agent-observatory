// Subtarefas das histórias, em `subtarefas.jsonl`, na pasta do registro. O arquivo só cresce: cada linha é a subtarefa
// inteira e vale a última de cada número. A pessoa vai só pelo número; os pontos daqui não entram na conta do épico.
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { valorValido, type Escala } from "../../lib/escala-pontos";
import { diaValido } from "../tipos";
import { numeroValido, textoValido } from "./pessoas";
import { objeto, pasta } from "./registro";

const SITUACOES = ["planejada", "andamento", "concluida"] as const;
export type Situacao = (typeof SITUACOES)[number];

export interface Subtarefa {
  id: number;
  historia: number;
  nome: string;
  prazo: string | null;
  pontos: number | null;
  escala: Escala | null;
  situacao: Situacao;
  pessoa: number | null;
}
/** O que se pode mudar: o número e a história ficam. */
export type DadosDeSubtarefa = Omit<Subtarefa, "id" | "historia">;

const NOME = "subtarefas.jsonl";

/** Os campos que mudam, conferidos; `null` se algum não serve. */
export function dadosDeSubtarefa(v: Record<string, unknown>): DadosDeSubtarefa | null {
  const { nome, prazo, pontos, escala, situacao, pessoa } = v;
  if (!textoValido(nome, 120)) return null;
  if (prazo !== null && !(typeof prazo === "string" && diaValido(prazo))) return null;
  // os dois nulos, ou um valor que existe na escala
  if (!(pontos === null && escala === null) && !valorValido(pontos, escala)) return null;
  if (!SITUACOES.includes(situacao as Situacao)) return null;
  if (pessoa !== null && !numeroValido(pessoa)) return null;
  return { nome, prazo, pontos: pontos as number | null, escala: escala as Escala | null, situacao: situacao as Situacao, pessoa };
}

/** Conteúdo do arquivo de subtarefas; vazio se ele não existe, e outro erro lança. */
function texto(): string {
  try {
    return readFileSync(join(pasta(), NOME), "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return "";
    throw e;
  }
}

/** A subtarefa da linha, ou `null` se a linha está estragada. */
function daLinha(linha: string): Subtarefa | null {
  let l: unknown;
  try {
    l = JSON.parse(linha);
  } catch {
    return null;
  }
  if (!objeto(l) || !numeroValido(l.id) || !numeroValido(l.historia)) return null;
  const dados = dadosDeSubtarefa(l);
  return dados && { id: l.id, historia: l.historia, ...dados };
}

// a primeira linha de cada número define o lugar no mapa, e os números só sobem: sai por `id`
/** Subtarefas por id, valendo a última linha de cada uma; linha estragada fica fora. */
function deTexto(conteudo: string): Map<number, Subtarefa> {
  const todas = new Map<number, Subtarefa>();
  for (const linha of conteudo.split("\n")) {
    const s = daLinha(linha);
    if (s) todas.set(s.id, s);
  }
  return todas;
}

/** Todas as subtarefas gravadas. */
export const leSubtarefas = (): Subtarefa[] => [...deTexto(texto()).values()];

/** Acrescenta a subtarefa em uma linha nova do arquivo e a devolve. */
function acrescenta(conteudo: string, s: Subtarefa): Subtarefa {
  // meia linha no fim fica onde está: a nova começa na linha seguinte
  const quebra = conteudo === "" || conteudo.endsWith("\n") ? "" : "\n";
  mkdirSync(pasta(), { recursive: true, mode: 0o700 });
  appendFileSync(join(pasta(), NOME), `${quebra}${JSON.stringify(s)}\n`, { mode: 0o600 });
  return s;
}

/** Cria uma subtarefa da história com o próximo id. */
export function criaSubtarefa(historia: number, dados: DadosDeSubtarefa): Subtarefa {
  const conteudo = texto();
  const id = Math.max(0, ...deTexto(conteudo).keys()) + 1;
  return acrescenta(conteudo, { id, historia, ...dados });
}

/** `null` se não há subtarefa com o número. */
export function mudaSubtarefa(id: number, dados: DadosDeSubtarefa): Subtarefa | null {
  const conteudo = texto();
  const antes = deTexto(conteudo).get(id);
  return antes ? acrescenta(conteudo, { id, historia: antes.historia, ...dados }) : null;
}
