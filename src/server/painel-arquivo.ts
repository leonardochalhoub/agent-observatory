// A ordem do quadro e a tag Revisão, guardadas só pelo painel em `painel.jsonl`, na pasta do registro. O arquivo só cresce:
// uma linha por gravação. Linha estragada, de tipo ou versão desconhecidos, ou com dado errado, é pulada e fica onde está.
import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { aplicaAutomatica, aplicaTopo } from "../lib/ordem";
import { objeto, pasta } from "./agile/registro";

export interface Painel {
  /** linhas boas de tipo conhecido */
  versao: number;
  lista: number[];
  /** tarefa em Revisão e a hora (ISO) em que saiu do quadro */
  revisao: Map<number, string>;
}
export type AcaoOrdem = { topo: number[] } | { automatica: number[] };

const NOME = "painel.jsonl";

export const numeroDeTarefa = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;
/** Só números de tarefa, sem repetir. */
export const listaDeTarefas = (v: unknown): v is number[] => Array.isArray(v) && v.every(numeroDeTarefa) && new Set(v).size === v.length;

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
    if (!numeroDeTarefa(tarefa) || tag !== "revisao" || typeof posta !== "boolean" || typeof em !== "string" || Number.isNaN(Date.parse(em))) return;
    if (posta) painel.revisao.set(tarefa, em);
    else painel.revisao.delete(tarefa);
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
  const painel: Painel = { versao: 0, lista: [], revisao: new Map() };
  for (const linha of conteudo.split("\n")) if (linha.trim()) entra(painel, linha);
  return painel;
}

/** A ordem e a Revisão de agora; não cria nada. */
export const lePainel = (): Painel => le(texto());

/** Acrescenta a linha que `monta` faz a partir do que o arquivo já tem, e devolve a versão nova. Falhou, lança. */
function grava(monta: (antes: Painel) => Record<string, unknown>): number {
  const conteudo = texto();
  const antes = le(conteudo);
  const linha = JSON.stringify({ v: 1, id: randomUUID(), em: new Date().toISOString(), quem: "dono", ...monta(antes) });
  // meia linha no fim fica onde está: a nova começa na linha seguinte
  const quebra = conteudo === "" || conteudo.endsWith("\n") ? "" : "\n";
  mkdirSync(pasta(), { recursive: true, mode: 0o700 });
  appendFileSync(join(pasta(), NOME), `${quebra}${linha}\n`, { mode: 0o600 });
  return antes.versao + 1;
}

export function gravaOrdem(acao: AcaoOrdem): number {
  return grava(({ lista }) =>
    "topo" in acao
      ? { tipo: "ordem", moveu: acao.topo.at(-1) ?? null, lista: aplicaTopo(lista, acao.topo) }
      : { tipo: "ordem", moveu: null, lista: aplicaAutomatica(lista, acao.automatica) },
  );
}

export function gravaRevisao(tarefa: number, posta: boolean): number {
  return grava(() => ({ tipo: "tag", tarefa, tag: "revisao", posta }));
}

// A fronteira das duas rotas que gravam.

const recusa = (status: 400 | 403 | 500, erro: string) => Response.json({ erro }, { status });

/**
 * Confere origem, tipo e corpo, nesta ordem; grava e avisa só se gravou. `valida` devolve a gravação a fazer,
 * ou `null` se o corpo não serve.
 */
export async function atendeGravacao(request: Request, valida: (corpo: Record<string, unknown>) => (() => number) | null, avisa: () => void): Promise<Response> {
  const porta = process.env.PORT || "4317";
  const origem = request.headers.get("origin");
  if (origem !== `http://127.0.0.1:${porta}` && origem !== `http://localhost:${porta}`) return recusa(403, "origem não permitida");
  const tipo = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (tipo !== "application/json") return recusa(403, "o pedido precisa ser JSON");
  const corpo: unknown = await request.json().catch(() => null);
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
