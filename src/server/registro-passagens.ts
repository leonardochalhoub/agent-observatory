// Registro de passagens (tarefa 442, parte 3): lê `passagens.jsonl` por cursor e acha o lugar único de cada tarefa viva.
// Só lê o arquivo, que a Factory grava. Sem efeito fora da memória; o horário vem da linha (Z) e a ordem é a do arquivo.
import { closeSync, openSync, readSync, statSync, type Stats } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { ETAPAS, type IdEtapa } from "../lib/fluxo";

const MODOS = ["trabalho", "humano", "automática"] as const;
/** Modo da passagem. `humano` e `automática` vêm nos gates (`aprova`, `pr`). */
export type Modo = (typeof MODOS)[number];
export type Evento = "entrada" | "saida";

/**
 * Uma linha válida do registro (formato v1). Cada linha é um evento: a entrada ou a saída de uma passagem.
 * Identidade: (tarefa, supervisor, passagem, evento). Linha repetida com a mesma identidade vale uma.
 */
export interface PassagemDoRegistro {
  passagem: string;
  evento: Evento;
  etapa: IdEtapa;
  /** instante da linha, em UTC (termina em Z) */
  hora: string;
  modo: Modo;
  folha: string | null;
  tarefa: number | null;
  supervisor: string | null;
  /** para onde a passagem vai, quando não é a etapa seguinte (só na saída) */
  para: IdEtapa | null;
}

/**
 * Onde a leitura parou. Leva também o que já foi lido, para a volta seguinte ler só o que o arquivo ganhou
 * e ainda devolver o registro inteiro. Simplificação: as passagens ficam em memória (crescem com o registro);
 * se o registro ficar grande, guarde só o estado de cada tarefa.
 */
export interface Cursor {
  /** bytes lidos, até o fim da última linha completa */
  bytes: number;
  /** as passagens válidas até aqui, na ordem do arquivo */
  passagens: PassagemDoRegistro[];
  /** linhas que viraram aviso até aqui (quebrada, de outra versão, saída sem entrada...) */
  avisosDeLinha: number;
}

const INICIO: Cursor = { bytes: 0, passagens: [], avisosDeLinha: 0 };

export interface LeituraDasPassagens {
  /** "ausente": o arquivo não existe (sem dado). "parcial": há avisos ou o arquivo não pôde ser lido agora. "lido": sem aviso. */
  estado: "ausente" | "lido" | "parcial";
  /** todas as passagens válidas até aqui, na ordem do arquivo */
  passagens: PassagemDoRegistro[];
  /** só as linhas válidas que esta leitura trouxe, na ordem */
  novas: PassagemDoRegistro[];
  /** avisos até aqui; uma leitura que falha conta mais um */
  avisos: number;
  /** o arquivo encolheu: a leitura recomeçou do início */
  recomeca: boolean;
  cursor: Cursor;
}

/** `passagens.jsonl` fica na pasta que contém a pasta dos passos (`FABRICA_AGORA_DIR`, padrão `~/.local/state/fabrica/agora`). */
export function caminhoDasPassagens(env: Record<string, string | undefined> = process.env): string {
  const passos = env.FABRICA_AGORA_DIR || join(homedir(), ".local", "state", "fabrica", "agora");
  return join(dirname(passos), "passagens.jsonl");
}

/** Diz se o valor é texto não vazio. */
const ehTexto = (x: unknown): x is string => typeof x === "string" && x !== "";
/** Diz se o valor é inteiro maior que zero. */
const ehNumero = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x) && x > 0;
/** Diz se o valor é uma etapa conhecida do fluxo. */
const ehEtapa = (x: unknown): x is IdEtapa => typeof x === "string" && (ETAPAS as readonly string[]).includes(x);
/** Diz se o valor é um modo conhecido. */
const ehModo = (x: unknown): x is Modo => typeof x === "string" && (MODOS as readonly string[]).includes(x);
/** Diz se o valor é "entrada" ou "saida". */
const ehEvento = (x: unknown): x is Evento => x === "entrada" || x === "saida";
/** Hora em UTC: sem Z (ou com outro fuso) a linha é inválida. */
const ehHora = (x: unknown): x is string =>
  typeof x === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(x) && Number.isFinite(Date.parse(x));

/** Campo opcional: ausente ou nulo vira null; presente e fora do formato vira undefined (a linha é inválida). */
function opcional<T>(x: unknown, ok: (y: unknown) => y is T): T | null | undefined {
  if (x === undefined || x === null) return null;
  return ok(x) ? x : undefined;
}

/** Uma linha do registro. Nulo quando não é uma passagem v1 válida: a linha vira aviso e fica de fora. */
function lerLinha(texto: string): PassagemDoRegistro | null {
  let obj: unknown;
  try {
    obj = JSON.parse(texto);
  } catch {
    return null;
  }
  if (typeof obj !== "object" || obj === null || Array.isArray(obj)) return null;
  const r = obj as Record<string, unknown>;
  const tarefa = opcional(r.tarefa, ehNumero);
  const supervisor = opcional(r.supervisor, ehTexto);
  const folha = opcional(r.folha, ehTexto);
  const para = opcional(r.para, ehEtapa);
  if (r.v !== 1 || !ehEvento(r.evento) || !ehTexto(r.passagem) || !ehEtapa(r.etapa) || !ehHora(r.hora) || !ehModo(r.modo)) return null;
  if (tarefa === undefined || supervisor === undefined || folha === undefined || para === undefined) return null;
  if (tarefa === null && supervisor === null) return null;
  return { passagem: r.passagem, evento: r.evento, etapa: r.etapa, hora: r.hora, modo: r.modo, folha, tarefa, supervisor, para };
}

/** Chave que identifica uma passagem: tarefa, supervisor, passagem e evento. */
const chaveDaLinha = (p: PassagemDoRegistro): string => JSON.stringify([p.tarefa, p.supervisor, p.passagem, p.evento]);
/** Sem o evento: a entrada e a saída com a mesma chave formam o par da passagem. */
const chaveDaPassagem = (p: PassagemDoRegistro): string => JSON.stringify([p.tarefa, p.supervisor, p.passagem]);

/** O arquivo: `Stats` se existe, "ausente" se não existe, "falha" se o caminho não pode ser consultado. */
function statDo(caminho: string): Stats | "ausente" | "falha" {
  try {
    return statSync(caminho, { throwIfNoEntry: false }) ?? "ausente";
  } catch {
    return "falha";
  }
}

/** Os bytes de `de` até `ate`, sem carregar o arquivo inteiro. */
function lerDe(caminho: string, de: number, ate: number): Buffer {
  const buf = Buffer.alloc(Math.max(0, ate - de));
  if (buf.length === 0) return buf;
  const fd = openSync(caminho, "r");
  try {
    return buf.subarray(0, readSync(fd, buf, 0, buf.length, de));
  } finally {
    closeSync(fd);
  }
}

/** O arquivo não pôde ser lido agora: devolve o que já havia, com um aviso a mais, e não anda o cursor. */
function falha(cursor: Cursor): LeituraDasPassagens {
  return { estado: "parcial", passagens: cursor.passagens, novas: [], avisos: cursor.avisosDeLinha + 1, recomeca: false, cursor };
}

/**
 * Lê o registro a partir do cursor (sem cursor, do início). Só lê o que o arquivo ganhou; a linha sem quebra no fim espera
 * a próxima volta. Linha que não entra vira aviso, e as boas seguem. Caminho que não se lê vira parcial, sem derrubar a leitura.
 */
export function lerPassagens(caminho: string, cursor: Cursor = INICIO): LeituraDasPassagens {
  const st = statDo(caminho);
  if (st === "ausente") return { estado: "ausente", passagens: [], novas: [], avisos: 0, recomeca: cursor.bytes > 0, cursor: INICIO };
  if (st === "falha" || !st.isFile()) return falha(cursor);
  const recomeca = st.size < cursor.bytes;
  const base = recomeca ? INICIO : cursor;
  let trecho: Buffer;
  try {
    trecho = lerDe(caminho, base.bytes, st.size);
  } catch {
    return falha(cursor);
  }
  const fim = trecho.lastIndexOf(0x0a) + 1;
  if (fim === 0) {
    return { estado: base.avisosDeLinha > 0 ? "parcial" : "lido", passagens: base.passagens, novas: [], avisos: base.avisosDeLinha, recomeca, cursor: base };
  }
  const linhas = trecho.subarray(0, fim).toString("utf8").split("\n");
  linhas.pop();
  const mapa = new Map(base.passagens.map((p) => [chaveDaLinha(p), p] as const));
  const novas: PassagemDoRegistro[] = [];
  let avisosDeLinha = base.avisosDeLinha;
  for (const texto of linhas) {
    const p = lerLinha(texto);
    // saída sem entrada antes dela não é passagem
    if (p === null || (p.evento === "saida" && !mapa.has(chaveDaLinha({ ...p, evento: "entrada" })))) {
      avisosDeLinha += 1;
      continue;
    }
    const chave = chaveDaLinha(p);
    const antes = mapa.get(chave);
    // linha repetida vale uma: a hora é a da primeira, o resto é o da última
    mapa.set(chave, antes ? { ...p, hora: antes.hora } : p);
    novas.push(p);
  }
  const passagens = [...mapa.values()];
  return {
    estado: avisosDeLinha > 0 ? "parcial" : "lido",
    passagens,
    novas,
    avisos: avisosDeLinha,
    recomeca,
    cursor: { bytes: base.bytes + fim, passagens, avisosDeLinha },
  };
}

/**
 * Liga cada passagem à tarefa: pelo número da linha; sem número, pela sessão do SUPERVISOR (`sessaoDaTarefa`, nulo se a sessão não é de tarefa).
 * Sem as duas, a passagem fica de fora.
 */
export function agruparPorTarefa(passagens: PassagemDoRegistro[], sessaoDaTarefa: (supervisor: string) => number | null): Map<number, PassagemDoRegistro[]> {
  const grupos = new Map<number, PassagemDoRegistro[]>();
  for (const p of passagens) {
    const numero = p.tarefa ?? (p.supervisor === null ? null : sessaoDaTarefa(p.supervisor));
    if (numero === null) continue;
    const lista = grupos.get(numero);
    if (lista) lista.push(p);
    else grupos.set(numero, [p]);
  }
  return grupos;
}

/** Uma etapa, ou a seta entre duas (`ate` nulo: não há etapa seguinte). */
export type Lugar = { tipo: "etapa"; etapa: IdEtapa } | { tipo: "seta"; de: IdEtapa; ate: IdEtapa | null };

/** Uma tarefa do Orca, como a conta de lugares a recebe: a situação e os fatos que a dedução usa quando não há passagem. */
export interface TarefaParaLugar {
  numero: number;
  /** situação do Orca. Vivas: `in_progress` e `needs_you` */
  estado: string | null;
  criadaEm: string | null;
  atualizadaEm: string | null;
  /** PR aberto; o instante é `atualizadaEm` */
  prAberto: boolean;
  /** PR juntado (`merged`); o instante é `atualizadaEm`. Ausente = falso */
  prJuntado?: boolean;
  passo: { etapa: IdEtapa; desde: string } | null;
  spec: { desde: string } | null;
}

export interface TarefaViva {
  tarefa: number;
  lugar: Lugar;
  /** o instante do lugar: a hora da linha, ou o fato que a dedução usou */
  desde: string;
  /** true quando o lugar vem de um fato da tarefa, sem passagem no registro */
  deduzida: boolean;
  /** modo da linha (`humano`, `automática`, `trabalho`); nulo na seta e na dedução */
  modo: Modo | null;
}

export interface LugaresDasTarefas {
  vivas: TarefaViva[];
  /** vivas sem prova de lugar: sem passagem e sem fato */
  semLugar: number[];
  /** entradas abertas além da mais nova, somadas por tarefa */
  colisoes: number;
}

/** Vivas: em andamento e em espera de gate humano. Planejada e espera fora de gate ficam de fora. */
const VIVAS = new Set<string | null>(["in_progress", "needs_you"]);

/** Lugar parado numa etapa. */
const etapa = (e: IdEtapa): Lugar => ({ tipo: "etapa", etapa: e });
/** Lugar na seta entre duas etapas; `ate` nulo quando o destino não é conhecido. */
const seta = (de: IdEtapa, ate: IdEtapa | null): Lugar => ({ tipo: "seta", de, ate });

/** A etapa seguinte, na ordem do fluxo; nulo depois da última. */
function proxima(e: IdEtapa): IdEtapa | null {
  const seguinte: IdEtapa | undefined = ETAPAS[ETAPAS.indexOf(e) + 1];
  return seguinte ?? null;
}

/**
 * O lugar pelas passagens da tarefa: a última entrada, se ainda está aberta; senão a última linha, que é uma saída
 * (toda saída vem depois da sua entrada, então a última linha fechada é uma saída).
 */
function pelaPassagem(linhas: PassagemDoRegistro[]): { lugar: Lugar; desde: string; modo: Modo | null; colisoes: number } {
  const fechadas = new Set(linhas.filter((p) => p.evento === "saida").map(chaveDaPassagem));
  const entradas = linhas.filter((p) => p.evento === "entrada");
  const abertas = entradas.filter((p) => !fechadas.has(chaveDaPassagem(p)));
  const colisoes = Math.max(0, abertas.length - 1);
  const ue = entradas[entradas.length - 1];
  if (ue && !fechadas.has(chaveDaPassagem(ue))) return { lugar: etapa(ue.etapa), desde: ue.hora, modo: ue.modo, colisoes };
  const ult = linhas[linhas.length - 1];
  return { lugar: seta(ult.etapa, ult.para ?? proxima(ult.etapa)), desde: ult.hora, modo: null, colisoes };
}

/** O fato mais novo de uma tarefa sem passagem: PR aberto ou juntado, passo, spec ou criação. Fato sem instante não conta; empate vale o primeiro da lista. */
function pelosFatos(t: TarefaParaLugar): { lugar: Lugar; desde: string } | null {
  const fatos: { quando: string; lugar: Lugar }[] = [];
  if (t.prAberto && t.atualizadaEm !== null) fatos.push({ quando: t.atualizadaEm, lugar: etapa("pr") });
  // simplificação: o link do PR não traz a hora do merge, então `desde` é `atualizadaEm` (upgrade: a hora do merge, se o Orca passar a trazê-la)
  if (t.prJuntado && t.atualizadaEm !== null) fatos.push({ quando: t.atualizadaEm, lugar: etapa("release") });
  if (t.passo) fatos.push({ quando: t.passo.desde, lugar: etapa(t.passo.etapa) });
  if (t.spec) fatos.push({ quando: t.spec.desde, lugar: seta("spec", proxima("spec")) });
  if (t.criadaEm !== null) fatos.push({ quando: t.criadaEm, lugar: seta("pedido", proxima("pedido")) });
  let melhor: { quando: string; lugar: Lugar; ms: number } | null = null;
  for (const f of fatos) {
    const ms = Date.parse(f.quando);
    if (Number.isFinite(ms) && (melhor === null || ms > melhor.ms)) melhor = { ...f, ms };
  }
  return melhor && { lugar: melhor.lugar, desde: melhor.quando };
}

/**
 * Com passagem, o PR juntado só põe a tarefa em release quando a passagem é anterior a release e mais antiga que a atualização
 * do Orca (B-3). Na seta, vale a etapa de onde ela sai.
 */
function cedeAoPrJuntado(pela: { lugar: Lugar; desde: string }, atualizadaEm: string): boolean {
  const deOnde = pela.lugar.tipo === "etapa" ? pela.lugar.etapa : pela.lugar.de;
  return ETAPAS.indexOf(deOnde) < ETAPAS.indexOf("release") && Date.parse(pela.desde) < Date.parse(atualizadaEm);
}

/**
 * O lugar único de cada tarefa viva. Com passagem no registro, vale a passagem, salvo o PR juntado que cede (`cedeAoPrJuntado`);
 * sem ela, o fato mais novo da tarefa (deduzido). Cada tarefa aparece numa linha só, mesmo quando outras estão no mesmo lugar.
 */
export function lugaresDasTarefas(tarefas: TarefaParaLugar[], grupos: Map<number, PassagemDoRegistro[]>): LugaresDasTarefas {
  const vivas: TarefaViva[] = [];
  const semLugar: number[] = [];
  let colisoes = 0;
  for (const t of tarefas) {
    if (!VIVAS.has(t.estado)) continue;
    const linhas = grupos.get(t.numero) ?? [];
    if (linhas.length > 0) {
      const pela = pelaPassagem(linhas);
      colisoes += pela.colisoes;
      if (t.prJuntado && t.atualizadaEm !== null && cedeAoPrJuntado(pela, t.atualizadaEm)) {
        vivas.push({ tarefa: t.numero, lugar: etapa("release"), desde: t.atualizadaEm, deduzida: true, modo: null });
      } else {
        vivas.push({ tarefa: t.numero, lugar: pela.lugar, desde: pela.desde, deduzida: false, modo: pela.modo });
      }
      continue;
    }
    const fato = pelosFatos(t);
    if (fato) vivas.push({ tarefa: t.numero, lugar: fato.lugar, desde: fato.desde, deduzida: true, modo: null });
    else semLugar.push(t.numero);
  }
  return { vivas, semLugar, colisoes };
}

/**
 * O SUPERVISOR da tarefa: o nome da sessão da linha de maior hora que traz sessão (empate: a última do arquivo). Sem nome, ou sem
 * linha com sessão, é nulo. O bot do Orca nunca entra aqui (B-2).
 */
export function supervisorDaTarefa(linhas: readonly PassagemDoRegistro[], nomeDaSessao: (sessao: string) => string | null): string | null {
  let mais: PassagemDoRegistro | null = null;
  for (const p of linhas) {
    if (p.supervisor === null) continue;
    if (mais === null || Date.parse(p.hora) >= Date.parse(mais.hora)) mais = p;
  }
  const nome = mais?.supervisor ? nomeDaSessao(mais.supervisor) : null;
  return nome !== null && nome.trim() !== "" ? nome : null;
}
