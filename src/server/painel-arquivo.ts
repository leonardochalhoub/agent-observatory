// A ordem do quadro, a tag Revisão, os pontos e os épicos do dono, guardados só pelo painel em `painel.jsonl`, na pasta do registro.
// O arquivo só cresce. Linha estragada, de tipo ou versão desconhecidos, ou com dado errado, é pulada e fica onde está.
import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { aplicaAutomatica, aplicaOrdem, aplicaTopo } from "../lib/ordem";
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
  /** os comentários do dono, já redigidos, na ordem do arquivo; `le()` sempre põe a lista, quem monta um Painel à mão pode deixar de fora */
  comentarios?: ComentarioDoDono[];
  /** os rascunhos do supervisor (já redigidos), na ordem do arquivo; `le()` sempre põe a lista */
  rascunhos?: RascunhoDoSupervisor[];
  /** as decisões do dono sobre um rascunho, na ordem do arquivo; `le()` sempre põe a lista */
  decisoes?: DecisaoDoDono[];
  /** a última ação com coluna de cada coluna: `topo` (a pessoa) ou `automatica` (voltou aos bots); sem ela vale a regra das linhas antigas (`ordemDaColuna`) */
  acoes?: Map<ColunaDaOrdem, "topo" | "automatica">;
  /** os números que entraram na lista ou subiram numa ação com coluna: saem do fallback das linhas antigas */
  explicitas?: Set<number>;
}
/** As colunas do quadro em que a pessoa pode mexer na ordem (as cinco de `quadro.ts`). */
export type ColunaDaOrdem = "planejada" | "andamento" | "esperando" | "erro" | "concluida";
/** Diz se o valor é uma das cinco colunas do quadro em que a ordem muda. */
export const ehColunaDaOrdem = (v: unknown): v is ColunaDaOrdem => ["planejada", "andamento", "esperando", "erro", "concluida"].includes(v as string);
export interface ComentarioDoDono {
  id: string;
  tarefa: number;
  texto: string;
  em: string;
}
export type Decisao = "publicar" | "nao-publicar";
/** Diz se o valor é uma decisão conhecida: publicar ou não publicar. */
export const ehDecisao = (v: unknown): v is Decisao => v === "publicar" || v === "nao-publicar";
export interface RascunhoDoSupervisor {
  id: string;
  tarefa: number;
  texto: string;
  em: string;
}
export interface DecisaoDoDono {
  id: string;
  tarefa: number;
  /** id do rascunho decidido */
  rascunho: string;
  decisao: Decisao;
  em: string;
}
export type Mudanca = { tarefa: number; em: string } & (
  | { tipo: "pontos"; valor: number | null; escala: Escala | null; antes: number | null; depois: number | null }
  /** `quem` só vem na troca que o agente gravou (`"agente"`); a da pessoa e a antiga não têm o campo */
  | { tipo: "epico-da-tarefa"; valor: string | null; antes: string | null; depois: string | null; quem?: "agente" }
);
/** `coluna`: a coluna em que a pessoa agiu; sem ela (pedido antigo), a linha leva `coluna` nulo. */
export type AcaoOrdem = { topo: number[]; coluna?: ColunaDaOrdem | null } | { automatica: number[]; coluna?: ColunaDaOrdem | null };
export interface EpicoNovo {
  factory: string;
  nome: string;
  objetivo: string;
  cor: Cor;
}

/** O que cada tipo de linha leva além do que toda linha tem. */
type Conteudo =
  | { tipo: "ordem"; moveu: number | null; lista: number[]; coluna: ColunaDaOrdem | null }
  | { tipo: "tag"; tarefa: number; tag: "revisao"; posta: boolean }
  | { tipo: "pontos"; tarefa: number; valor: number | null; escala: Escala | null; antes: number | null; depois: number | null }
  | { tipo: "epico-da-tarefa"; tarefa: number; valor: string | null; antes: string | null; depois: string | null }
  | ({ tipo: "epico"; chave: string } & EpicoNovo)
  | { tipo: "comentario"; tarefa: number; texto: string }
  | { tipo: "rascunho"; quem: "supervisor"; tarefa: number; texto: string }
  | { tipo: "decisao"; tarefa: number; rascunho: string; decisao: Decisao };
/** Quem grava a linha que não é rascunho: `dono` é a pessoa responsável pelo projeto (padrão); `agente` vale só para o épico e a troca de épico. Simplificação: o tipo deixa `agente` em qualquer linha; se outro tipo ganhar esse autor, separe a união aqui. */
type QuemGrava = "dono" | "agente";
/** A linha inteira de `painel.jsonl`, como é gravada: quem grava é `QuemGrava`, salvo o rascunho, que é do supervisor. Campo novo pede texto em `catalogo.ts`. */
export type LinhaDoPainel = { v: 1; id: string; em: string } & (
  | ({ quem: QuemGrava } & Exclude<Conteudo, { quem: "supervisor" }>)
  | ({ quem: "supervisor" } & Extract<Conteudo, { quem: "supervisor" }>)
);

const NOME = "painel.jsonl";

/** Diz se o valor é um número de tarefa: inteiro seguro maior que zero. */
export const numeroDeTarefa = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;
/** Só números de tarefa, sem repetir. */
export const listaDeTarefas = (v: unknown): v is number[] => Array.isArray(v) && v.every(numeroDeTarefa) && new Set(v).size === v.length;

/** Antes e depois: nulo, ou um valor que existe em alguma escala. Que valor vale na escala da linha é `valorValido`. */
export const pontosOuNulo = (v: unknown): v is number | null => v === null || ESCALAS.some((e) => valorValido(v, e));
/** Diz se o valor é nulo ou uma chave de épico válida. */
export const chaveOuNula = (v: unknown): v is string | null => v === null || (typeof v === "string" && CHAVE.test(v));
/** Diz se o valor é uma das cores de épico. */
export const corDeEpico = (v: unknown): v is Cor => (CORES as readonly unknown[]).includes(v);
/** Conta os caracteres do texto por ponto de código. */
const letras = (s: string): number => [...s].length;
/** Nome de 1 a 70 letras, sem espaço nas pontas. */
export const nomeDeEpico = (v: unknown): v is string => typeof v === "string" && v !== "" && v === v.trim() && letras(v) <= 70;
/** Diz se o valor é um objetivo de épico: texto de até 300 caracteres, podendo ser vazio. */
export const objetivoDeEpico = (v: unknown): v is string => typeof v === "string" && letras(v) <= 300;
/** Diz se o valor é um texto com data legível. */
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
    const coluna = l.coluna ?? null;
    if (coluna !== null && !ehColunaDaOrdem(coluna)) return;
    if (ehColunaDaOrdem(coluna)) {
      // ação com coluna: vale a última dela; o trecho que subiu e quem chegou à lista saem do fallback das linhas antigas
      const moveu = typeof l.moveu === "number" ? l.moveu : null;
      const trecho = moveu === null ? [] : l.lista.slice(0, l.lista.indexOf(moveu) + 1);
      (painel.acoes ??= new Map()).set(coluna, moveu === null ? "automatica" : "topo");
      const explicitas = (painel.explicitas ??= new Set<number>());
      for (const n of [...trecho, ...l.lista.filter((x) => !painel.lista.includes(x))]) explicitas.add(n);
    }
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
    // a troca que o agente gravou leva `quem`; a da pessoa e a antiga saem sem o campo, como antes
    painel.mudancas.push({ tipo: "epico-da-tarefa", tarefa, valor, antes, depois, em, ...(l.quem === "agente" ? { quem: "agente" as const } : {}) });
  } else if (l.tipo === "epico") {
    const { chave, factory, nome, objetivo, cor } = l;
    if (typeof chave !== "string" || !CHAVE.test(chave) || typeof factory !== "string" || factory === "") return;
    if (!nomeDeEpico(nome) || !objetivoDeEpico(objetivo) || !corDeEpico(cor)) return;
    painel.epicos.set(chave, { chave, factory, nome, objetivo, prontoQuando: "", cor });
  } else if (l.tipo === "comentario") {
    const { id, tarefa, texto: corpo, em } = l;
    if (typeof id !== "string" || !numeroDeTarefa(tarefa) || typeof corpo !== "string" || corpo.trim() === "" || !hora(em)) return;
    (painel.comentarios ??= []).push({ id, tarefa, texto: corpo, em });
  } else if (l.tipo === "rascunho") {
    const { id, tarefa, texto: corpo, em } = l;
    if (typeof id !== "string" || !numeroDeTarefa(tarefa) || l.quem !== "supervisor" || typeof corpo !== "string" || corpo.trim() === "" || !hora(em)) return;
    (painel.rascunhos ??= []).push({ id, tarefa, texto: corpo, em });
  } else if (l.tipo === "decisao") {
    const { id, tarefa, rascunho, decisao, em } = l;
    if (typeof id !== "string" || !numeroDeTarefa(tarefa) || l.quem !== "dono" || typeof rascunho !== "string" || !ehDecisao(decisao) || !hora(em)) return;
    (painel.decisoes ??= []).push({ id, tarefa, rascunho, decisao, em });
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

/** Monta o painel aplicando as linhas do arquivo em ordem; as inválidas são puladas. */
function le(conteudo: string): Painel {
  const painel: Painel = { versao: 0, lista: [], revisao: new Map(), pontos: new Map(), primeiros: new Map(), epicoDaTarefa: new Map(), epicos: new Map(), mudancas: [], comentarios: [], rascunhos: [], decisoes: [], acoes: new Map(), explicitas: new Set() };
  for (const linha of conteudo.split("\n")) if (linha.trim()) entra(painel, linha);
  return painel;
}

/** O que o painel guarda agora; não cria nada. */
export const lePainel = (): Painel => le(texto());

/**
 * Acrescenta, numa escrita só, as linhas que `monta` faz a partir do que o arquivo já tem, e devolve a versão nova.
 * Falhou, lança.
 */
function grava(monta: (antes: Painel) => Conteudo[], quem: QuemGrava = "dono"): number {
  const conteudo = texto();
  const antes = le(conteudo);
  const em = new Date().toISOString();
  const linhas = monta(antes).map((l) => `${JSON.stringify({ v: 1, id: randomUUID(), em, quem, ...l } satisfies LinhaDoPainel)}\n`);
  // meia linha no fim fica onde está: a nova começa na linha seguinte
  const quebra = conteudo === "" || conteudo.endsWith("\n") ? "" : "\n";
  mkdirSync(pasta(), { recursive: true, mode: 0o700 });
  appendFileSync(join(pasta(), NOME), quebra + linhas.join(""), { mode: 0o600 });
  return antes.versao + linhas.length;
}

/** Grava a ação de ordem (subir ao topo ou voltar à automática) na coluna e devolve a versão nova. */
export function gravaOrdem(acao: AcaoOrdem): number {
  return grava(({ lista }) => {
    const coluna = acao.coluna ?? null;
    return [
      "topo" in acao
        ? { tipo: "ordem", moveu: acao.topo.at(-1) ?? null, lista: aplicaTopo(lista, acao.topo), coluna }
        : { tipo: "ordem", moveu: null, lista: aplicaAutomatica(lista, acao.automatica), coluna },
    ];
  });
}

/**
 * A ordem que vale numa coluna, para o quadro e a Agile. Com ação com coluna nela, vale a última: `topo` põe a ordem da
 * pessoa, `automatica` volta à natural. Sem ação, só IDs da lista que não vieram de ação com coluna põem a coluna em ordem da
 * pessoa (linha antiga). Em ordem da pessoa, a lista inteira vale na ordem dela; a natural segue como está.
 */
/** O que a conta da ordem lê do painel: a lista, e as ações com coluna quando o painel as tem. */
export type PainelDaOrdem = Pick<Painel, "lista"> & Partial<Pick<Painel, "acoes" | "explicitas">>;

/** Se a ordem visível desta coluna é da pessoa: com ação com coluna nela, vale a última; sem, só IDs de linha antiga contam. */
export function pessoaNaColuna(painel: PainelDaOrdem, coluna: ColunaDaOrdem, natural: readonly number[]): boolean {
  const naLista = natural.filter((n) => painel.lista.includes(n));
  const acao = painel.acoes?.get(coluna);
  return acao !== undefined ? acao === "topo" && naLista.length > 0 : naLista.some((n) => !painel.explicitas?.has(n));
}

/** Os números da coluna na ordem que vale: a da pessoa (a lista, nos que ela nomeia) ou a natural. */
export function ordemDaColuna(painel: PainelDaOrdem, coluna: ColunaDaOrdem, natural: readonly number[]): number[] {
  return pessoaNaColuna(painel, coluna, natural) ? aplicaOrdem(natural, painel.lista) : [...natural];
}

/** A autoria que a tela recebe, o mínimo para ela decidir o selo com os cartões que tem: a última ação de cada coluna e os IDs de linha antiga sem ação com coluna. */
export interface Autoria {
  acoes: Partial<Record<ColunaDaOrdem, "topo" | "automatica">>;
  antigos: number[];
}
/** A autoria da ordem para a tela: última ação de cada coluna e números de linha antiga. */
export function autoriaDoPainel(painel: PainelDaOrdem): Autoria {
  return { acoes: Object.fromEntries(painel.acoes ?? []), antigos: painel.lista.filter((n) => !painel.explicitas?.has(n)) };
}

/** Grava que a tarefa entrou em Revisão ou saiu dela e devolve a versão nova. */
export function gravaRevisao(tarefa: number, posta: boolean): number {
  return grava(() => [{ tipo: "tag", tarefa, tag: "revisao", posta }]);
}

/** Uma linha nova com o valor, a escala em que foi dado, o antes e o depois. Cancelar é `valor` e `escala` nulos. Nada é apagado. */
export function gravaPontos(tarefa: number, valor: number | null, escala: Escala | null, antes: number | null, depois: number | null): number {
  return grava(() => [{ tipo: "pontos", tarefa, valor, escala, antes, depois }]);
}

/** Uma linha nova com o texto do comentário (já aparado e redigido pela quem chama). Nada é apagado. */
export function gravaComentario(tarefa: number, texto: string): number {
  return grava(() => [{ tipo: "comentario", tarefa, texto }]);
}

/** Uma linha nova com o rascunho do supervisor (redigido e validado antes, pelo comando). Nada é apagado. */
export function gravaRascunho(tarefa: number, texto: string): number {
  return grava(() => [{ tipo: "rascunho", tarefa, texto, quem: "supervisor" }]);
}

/** A decisão do dono sobre um rascunho. Quem chama confere antes que o rascunho existe e que não foi decidido. */
export function gravaDecisao(tarefa: number, rascunho: string, decisao: Decisao): number {
  return grava(() => [{ tipo: "decisao", tarefa, rascunho, decisao }]);
}

/** Grava a troca de épico da tarefa (`null` tira), com o antes e o depois, e devolve a versão nova. `quem` diz quem grava; sem ele, a pessoa responsável pelo projeto. */
export function gravaEpicoDaTarefa(tarefa: number, valor: string | null, antes: string | null, depois: string | null, quem: QuemGrava = "dono"): number {
  return grava(() => [{ tipo: "epico-da-tarefa", tarefa, valor, antes, depois }], quem);
}

/** O épico novo e, se nasce numa tarefa, a mudança dela. A chave é o maior `EP-n` dos dois arquivos mais um. `quem` diz quem cria; sem ele, a pessoa responsável pelo projeto. */
export function gravaEpico(novo: EpicoNovo, naTarefa: { tarefa: number; antes: string | null } | null, quem: QuemGrava = "dono"): number {
  return grava(({ epicos }) => {
    const numeros = [...lerRegistro().epicos.keys(), ...epicos.keys()].map((c) => Number(c.slice(3)));
    const chave = `EP-${numeros.reduce((a, b) => Math.max(a, b), 0) + 1}`;
    const linha: Conteudo = { tipo: "epico", chave, ...novo };
    if (naTarefa === null) return [linha];
    const { tarefa, antes } = naTarefa;
    return [linha, { tipo: "epico-da-tarefa", tarefa, valor: chave, antes, depois: chave }];
  }, quem);
}

// A fronteira das rotas que gravam.

/** Resposta JSON de recusa com o status e o motivo. */
const recusa = (status: 400 | 403 | 413 | 500, erro: string) => Response.json({ erro }, { status });

/** Lê o corpo sem passar de `teto` bytes; `null` se passou (o resto não é lido). */
async function leAteOTeto(request: Request, teto: number): Promise<string | null> {
  const leitor = request.body?.getReader();
  if (!leitor) return "";
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.byteLength;
    if (total > teto) {
      await leitor.cancel();
      return null;
    }
    partes.push(value);
  }
  return Buffer.concat(partes).toString("utf8");
}

/**
 * Confere origem e tipo, nesta ordem, e lê o corpo: o corpo que veio (`null` se não é JSON), ou a recusa de origem ou de tipo.
 * Com `teto`, o corpo maior que isso recusa com 413 sem ser lido por inteiro. Quem chama decide o que o corpo vale.
 */
export async function lePedido(request: Request, teto?: number): Promise<{ corpo: unknown } | { recusa: Response }> {
  const porta = process.env.PORT || "4317";
  const origem = request.headers.get("origin");
  if (origem !== `http://127.0.0.1:${porta}` && origem !== `http://localhost:${porta}`) return { recusa: recusa(403, "origem não permitida") };
  const tipo = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (tipo !== "application/json") return { recusa: recusa(403, "o pedido precisa ser JSON") };
  if (teto === undefined) return { corpo: await request.json().catch(() => null) };
  const texto = await leAteOTeto(request, teto);
  if (texto === null) return { recusa: recusa(413, "pedido grande demais") };
  try {
    return { corpo: JSON.parse(texto) };
  } catch {
    return { corpo: null };
  }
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
