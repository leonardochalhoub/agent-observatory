// A ordem do quadro, a tag Revisão, os pontos e os épicos do dono, guardados só pelo painel em `painel.jsonl`, na pasta do registro.
// O arquivo só cresce. Linha estragada, de tipo ou versão desconhecidos, ou com dado errado, é pulada e fica onde está.
import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { aplicaAutomatica, aplicaTopo } from "../lib/ordem";
import { ESCALAS, valorValido, type Escala } from "../lib/escala-pontos";
import { CHAVE, CORES, lerRegistro, objeto, pasta, type Cor, type EpicoEscrito } from "./agile/registro";

export interface Painel {
  /** linhas boas de tipo conhecido */
  versao: number;
  lista: number[];
  /** tarefa em Revisão e a hora (ISO) em que saiu do quadro */
  revisao: Map<number, string>;
  /** pontos do dono por tarefa, com a escala em que foram dados e a hora da linha */
  pontos: Map<number, { valor: number; escala: Escala; em: string }>;
  /** o primeiro valor que o dono deu a cada tarefa, com a escala: não some quando muda ou cancela */
  primeiros: Map<number, { valor: number; escala: Escala }>;
  /** épico do dono por tarefa, com a hora da linha */
  epicoDaTarefa: Map<number, { valor: string; em: string }>;
  /** épicos criados no painel */
  epicos: Map<string, EpicoEscrito>;
  /** as mudanças de pontos e de épico da tarefa, na ordem do arquivo */
  mudancas: Mudanca[];
}
export type Mudanca = { tarefa: number; em: string } & (
  | { tipo: "pontos"; valor: number | null; escala: Escala | null; antes: number | null; depois: number | null }
  | { tipo: "epico-da-tarefa"; valor: string | null; antes: string | null; depois: string | null }
);
export type AcaoOrdem = { topo: number[] } | { automatica: number[] };
export interface EpicoNovo {
  factory: string;
  nome: string;
  objetivo: string;
  cor: Cor;
}

const NOME = "painel.jsonl";

export const numeroDeTarefa = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;
/** Só números de tarefa, sem repetir. */
export const listaDeTarefas = (v: unknown): v is number[] => Array.isArray(v) && v.every(numeroDeTarefa) && new Set(v).size === v.length;

/** Antes e depois: nulo, ou um valor que existe em alguma escala. Que valor vale na escala da linha é `valorValido`. */
export const pontosOuNulo = (v: unknown): v is number | null => v === null || ESCALAS.some((e) => valorValido(v, e));
export const chaveOuNula = (v: unknown): v is string | null => v === null || (typeof v === "string" && CHAVE.test(v));
export const corDeEpico = (v: unknown): v is Cor => (CORES as readonly unknown[]).includes(v);
const letras = (s: string): number => [...s].length;
/** Nome de 1 a 70 letras, sem espaço nas pontas. */
export const nomeDeEpico = (v: unknown): v is string => typeof v === "string" && v !== "" && v === v.trim() && letras(v) <= 70;
export const objetivoDeEpico = (v: unknown): v is string => typeof v === "string" && letras(v) <= 300;
const hora = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v));

/** Aplica a linha ao painel; a que não vale não muda nada. */
function entra(painel: Painel, linha: string): void {
  let l: unknown;
  try {
    l = JSON.parse(linha);
  } catch {
    return;
  }
  if (!objeto(l) || l.v !== 1) return;
  if (l.tipo === "ordem") {
    if (!listaDeTarefas(l.lista)) return;
    painel.lista = l.lista;
  } else if (l.tipo === "tag") {
    const { tarefa, tag, posta, em } = l;
    if (!numeroDeTarefa(tarefa) || tag !== "revisao" || typeof posta !== "boolean" || !hora(em)) return;
    if (posta) painel.revisao.set(tarefa, em);
    else painel.revisao.delete(tarefa);
  } else if (l.tipo === "pontos") {
    const { tarefa, valor, antes, depois, em } = l;
    // linha sem escala é de antes da escala: vale a atual ("fib"); o cancelamento não leva escala
    const escala = l.escala === undefined && valor !== null ? "fib" : l.escala;
    if (!numeroDeTarefa(tarefa) || !pontosOuNulo(antes) || !pontosOuNulo(depois) || !hora(em)) return;
    if (valor === null) {
      if (escala !== undefined && escala !== null) return;
      painel.pontos.delete(tarefa);
    } else {
      if (!valorValido(valor, escala)) return;
      const esc = escala as Escala;
      painel.pontos.set(tarefa, { valor, escala: esc, em });
      if (!painel.primeiros.has(tarefa)) painel.primeiros.set(tarefa, { valor, escala: esc });
    }
    painel.mudancas.push({ tipo: "pontos", tarefa, valor, escala: valor === null ? null : (escala as Escala), antes, depois, em });
  } else if (l.tipo === "epico-da-tarefa") {
    const { tarefa, valor, antes, depois, em } = l;
    if (!numeroDeTarefa(tarefa) || !chaveOuNula(valor) || !chaveOuNula(antes) || !chaveOuNula(depois) || !hora(em)) return;
    if (valor === null) painel.epicoDaTarefa.delete(tarefa);
    else painel.epicoDaTarefa.set(tarefa, { valor, em });
    painel.mudancas.push({ tipo: "epico-da-tarefa", tarefa, valor, antes, depois, em });
  } else if (l.tipo === "epico") {
    const { chave, factory, nome, objetivo, cor } = l;
    if (typeof chave !== "string" || !CHAVE.test(chave) || typeof factory !== "string" || factory === "") return;
    if (!nomeDeEpico(nome) || !objetivoDeEpico(objetivo) || !corDeEpico(cor)) return;
    painel.epicos.set(chave, { chave, factory, nome, objetivo, prontoQuando: "", cor });
  } else return;
  painel.versao += 1;
}

/** O arquivo como texto; sem ele, vazio. Outro erro de leitura sobe: ordem vazia no lugar seria um palpite. */
function texto(): string {
  try {
    return readFileSync(join(pasta(), NOME), "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return "";
    throw e;
  }
}

function le(conteudo: string): Painel {
  const painel: Painel = { versao: 0, lista: [], revisao: new Map(), pontos: new Map(), primeiros: new Map(), epicoDaTarefa: new Map(), epicos: new Map(), mudancas: [] };
  for (const linha of conteudo.split("\n")) if (linha.trim()) entra(painel, linha);
  return painel;
}

/** O que o painel guarda agora; não cria nada. */
export const lePainel = (): Painel => le(texto());

/**
 * Acrescenta, numa escrita só, as linhas que `monta` faz a partir do que o arquivo já tem, e devolve a versão nova.
 * Falhou, lança.
 */
function grava(monta: (antes: Painel) => Record<string, unknown>[]): number {
  const conteudo = texto();
  const antes = le(conteudo);
  const em = new Date().toISOString();
  const linhas = monta(antes).map((l) => `${JSON.stringify({ v: 1, id: randomUUID(), em, quem: "dono", ...l })}\n`);
  // meia linha no fim fica onde está: a nova começa na linha seguinte
  const quebra = conteudo === "" || conteudo.endsWith("\n") ? "" : "\n";
  mkdirSync(pasta(), { recursive: true, mode: 0o700 });
  appendFileSync(join(pasta(), NOME), quebra + linhas.join(""), { mode: 0o600 });
  return antes.versao + linhas.length;
}

export function gravaOrdem(acao: AcaoOrdem): number {
  return grava(({ lista }) => [
    "topo" in acao
      ? { tipo: "ordem", moveu: acao.topo.at(-1) ?? null, lista: aplicaTopo(lista, acao.topo) }
      : { tipo: "ordem", moveu: null, lista: aplicaAutomatica(lista, acao.automatica) },
  ]);
}

export function gravaRevisao(tarefa: number, posta: boolean): number {
  return grava(() => [{ tipo: "tag", tarefa, tag: "revisao", posta }]);
}

/** Uma linha nova com o valor, a escala em que foi dado, o antes e o depois. Cancelar é `valor` e `escala` nulos. Nada é apagado. */
export function gravaPontos(tarefa: number, valor: number | null, escala: Escala | null, antes: number | null, depois: number | null): number {
  return grava(() => [{ tipo: "pontos", tarefa, valor, escala, antes, depois }]);
}

export function gravaEpicoDaTarefa(tarefa: number, valor: string | null, antes: string | null, depois: string | null): number {
  return grava(() => [{ tipo: "epico-da-tarefa", tarefa, valor, antes, depois }]);
}

/** O épico novo e, se nasce numa tarefa, a mudança dela. A chave é o maior `EP-n` dos dois arquivos mais um. */
export function gravaEpico(novo: EpicoNovo, naTarefa: { tarefa: number; antes: string | null } | null): number {
  return grava(({ epicos }) => {
    const numeros = [...lerRegistro().epicos.keys(), ...epicos.keys()].map((c) => Number(c.slice(3)));
    const chave = `EP-${numeros.reduce((a, b) => Math.max(a, b), 0) + 1}`;
    const linha = { tipo: "epico", chave, ...novo };
    if (naTarefa === null) return [linha];
    const { tarefa, antes } = naTarefa;
    return [linha, { tipo: "epico-da-tarefa", tarefa, valor: chave, antes, depois: chave }];
  });
}

// A fronteira das rotas que gravam.

const recusa = (status: 400 | 403 | 500, erro: string) => Response.json({ erro }, { status });

/**
 * Confere origem e tipo, nesta ordem, e lê o corpo: o corpo que veio (`null` se não é JSON), ou a recusa de origem ou de tipo.
 * Quem chama decide o que o corpo vale.
 */
export async function lePedido(request: Request): Promise<{ corpo: unknown } | { recusa: Response }> {
  const porta = process.env.PORT || "4317";
  const origem = request.headers.get("origin");
  if (origem !== `http://127.0.0.1:${porta}` && origem !== `http://localhost:${porta}`) return { recusa: recusa(403, "origem não permitida") };
  const tipo = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (tipo !== "application/json") return { recusa: recusa(403, "o pedido precisa ser JSON") };
  return { corpo: await request.json().catch(() => null) };
}

/**
 * Confere origem, tipo e corpo, nesta ordem; grava e avisa só se gravou. `valida` devolve a gravação a fazer,
 * ou `null` se o corpo não serve.
 */
export async function atendeGravacao(request: Request, valida: (corpo: Record<string, unknown>) => (() => number) | null, avisa: () => void): Promise<Response> {
  const lido = await lePedido(request);
  if ("recusa" in lido) return lido.recusa;
  const { corpo } = lido;
  const gravacao = objeto(corpo) ? valida(corpo) : null;
  if (!gravacao) return recusa(400, "parâmetro inválido");
  let versao: number;
  try {
    versao = gravacao();
  } catch (e) {
    // só o código do erro: a mensagem cita caminho
    console.error("não foi possível gravar o painel:", (e as NodeJS.ErrnoException).code ?? "erro");
    return recusa(500, "não foi possível gravar");
  }
  avisa();
  return Response.json({ versao });
}
