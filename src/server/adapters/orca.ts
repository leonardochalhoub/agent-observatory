import { execFile } from "node:child_process";
import { statSync } from "node:fs";
import { join } from "node:path";
import { lerRegistro, type HistoriaEscrita } from "../agile/registro";
import { instant, obj, text } from "./types";

export interface OrcaDispatch {
  ref: string;
  /** id mais novo da mesma sessão (o despacho continuou por ele) */
  latest: string | null;
  /** título do link; vazio quando o Orca não traz (o do item vale) */
  title: string;
  state: string | null;
  startedAt: string | null;
  settledAt: string | null;
  /** o `reason` do despacho (por que falhou ou parou); ausente = estado gravado antes */
  motivo?: string | null;
  pr: unknown;
}
/** Uma mudança de estado do item: só tipo, hora e estado, nunca o texto do evento. */
export interface Mudanca {
  tipo: "made" | "status";
  em: string;
  para: string;
}
export interface OrcaItem {
  uid: string;
  number: number;
  title: string;
  description: string | null;
  status: string | null;
  bot: string;
  createdAt: string | null;
  updatedAt: string | null;
  /** instante em que o Orca fechou o item; ausente = estado gravado antes */
  closedAt?: string | null;
  /** a pergunta ao dono, com a versão curta (`gist`) quando o Orca traz */
  pergunta?: { text: string | null; gist: string | null } | null;
  /** o que o item espera (`wait`): o texto e a hora em que começou a esperar */
  espera?: { text: string | null; instante: string | null } | null;
  dispatches: OrcaDispatch[];
  /** o Orca deixou de mostrar o item; o último estado visto fica */
  gone?: boolean;
  /** os estados por onde passou, em ordem; ausente = ainda não lido (nunca lista vazia) */
  historico?: Mudanca[];
  /** o `updatedAt` do item quando o histórico foi lido */
  historicoDe?: string | null;
  /** o que o dono pôs como pronto (`doneMeans`); ausente = estado gravado antes */
  prontoQuando?: string | null;
  /** a nota de fechamento (`closeNote`) */
  notaFinal?: string | null;
  /** o id do último acontecimento que o Orca anuncia (`lastEventId`) */
  ultimoEvento?: string | null;
  /** os pull requests da tarefa: dos links `kind: "pr"` e dos despachos (`prsDoItem`) */
  prs?: PrDoOrca[];
}
/** Um pull request ligado a uma tarefa: só o que o Orca traz do link. */
export interface PrDoOrca {
  ref: string;
  numero: number;
  titulo: string | null;
  estado: string | null;
  /** só endereço http ou https; outro vira null */
  url: string | null;
}
export interface OrcaState {
  chats: Record<string, string>; // id de sessão do Orca → nome do bot
  worktrees: { id: string; parent: string | null; path: string; bot: string | null; gone?: boolean }[];
  goneChats?: string[];
  /** tarefas de todos os bots; ausente = estado antigo ou leitura dos itens que falhou (vale o anterior) */
  items?: OrcaItem[];
  /**
   * despacho → como o Orca o fechou (`worker-list`): o WORKER aberto por um SUPERVISOR não está nos links de nenhum item.
   * Ausente = estado antigo ou leitura que falhou (vale o anterior).
   */
  workers?: Record<string, FimDoWorker>;
  /** id do bot → nome; quem o Orca deixou de mostrar continua com o nome antigo */
  bots?: Record<string, string>;
}
export type FimDoWorker = "completed" | "failed" | "stopped";
/** Só estado fechado conta; `ready` e o que o painel não conhece ficam de fora. */
const FIM_DO_WORKER: Record<string, FimDoWorker> = { succeeded: "completed", failed: "failed", stopped: "stopped" };

/** Um acontecimento de uma tarefa, como o Orca o entrega: `quem` é o id do bot, ou o tipo do ator (owner, orca). */
export interface EventoDoOrca {
  id: string;
  ordem: number;
  em: string;
  tipo: string;
  quem: string;
  dados: Record<string, unknown>;
}

/** A lista de objetos; o que não é lista vira lista vazia. */
const list = (v: unknown) => (Array.isArray(v) ? v.map(obj) : []);

/** Instante do Orca: milissegundos ou texto ISO; o resto não é instante. */
function instante(v: unknown): string | null {
  if (typeof v === "number") return Number.isFinite(v) && Math.abs(v) <= 8.64e15 ? new Date(v).toISOString() : null;
  return instant(v);
}

/** O Orca só mostra o presente: o que já foi visto fica, marcado como removido. */
export function mergeOrca(prev: OrcaState | null, now: OrcaState): OrcaState {
  /** Chave de uma worktree: id, pai, pasta e bot. */
  const key = (w: OrcaState["worktrees"][number]) => JSON.stringify([w.id, w.parent, w.path, w.bot]);
  const current = new Map(now.worktrees.map((w) => [key(w), { ...w, gone: false }]));
  for (const w of prev?.worktrees ?? []) if (!current.has(key(w))) current.set(key(w), { ...w, gone: true });
  const chats = { ...prev?.chats, ...now.chats };
  /** Ordena os pares pela chave. */
  const sorted = <T>(entries: [string, T][]) => entries.sort(([a], [b]) => a.localeCompare(b));
  const items = mergeItems(prev?.items, now.items);
  const bots = { ...prev?.bots, ...now.bots };
  const workers = { ...prev?.workers, ...now.workers };
  return {
    ...(Object.keys(workers).length ? { workers: Object.fromEntries(sorted(Object.entries(workers))) } : {}),
    chats: Object.fromEntries(sorted(Object.entries(chats))),
    worktrees: sorted([...current]).map(([, w]) => w),
    goneChats: Object.keys(chats).filter((id) => !(id in now.chats)).sort(),
    ...(items ? { items } : {}),
    ...(Object.keys(bots).length ? { bots: Object.fromEntries(sorted(Object.entries(bots))) } : {}),
  };
}

/** Itens pelo uid: o que o Orca mostra agora vale; o que sumiu fica com `gone`. Sem leitura nova, vale o anterior. */
function mergeItems(prev: OrcaItem[] | undefined, now: OrcaItem[] | undefined): OrcaItem[] | undefined {
  if (!now) return prev;
  const current = new Map(conservaHistorico(prev, now).map((i) => [i.uid, i]));
  for (const i of prev ?? []) if (!current.has(i.uid)) current.set(i.uid, { ...i, gone: true });
  return [...current.values()].sort((a, b) => a.number - b.number);
}

/** Cada item de `para` leva o histórico do mesmo uid em `de`, salvo se já tem um lido no mesmo ponto ou depois. */
export function conservaHistorico(de: OrcaItem[] | undefined, para: OrcaItem[]): OrcaItem[] {
  const antes = new Map((de ?? []).map((i) => [i.uid, i]));
  return para.map((i) => {
    const velho = antes.get(i.uid);
    if (!velho?.historico || (i.historico && (i.historicoDe ?? "") >= (velho.historicoDe ?? ""))) return i;
    return { ...i, historico: velho.historico, historicoDe: velho.historicoDe };
  });
}

// só subcomandos de leitura; sem shell, e o que vem de fora (nome do bot, cursor) vai como argumento separado
/** Roda um subcomando de leitura do Orca sem shell e devolve o `result`; erro, prazo de 10 s ou resposta ruim rejeitam. */
function run(bin: string, args: string[]): Promise<Record<string, any>> {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { timeout: 10_000, maxBuffer: 16 * 1024 * 1024 }, (error, stdout) => {
      if (error) return reject(error);
      try {
        const reply = obj(JSON.parse(stdout));
        if (reply.ok === false) return reject(new Error("orca respondeu com erro"));
        resolve(obj(reply.result));
      } catch (e) {
        reject(e);
      }
    });
  });
}

/** Pergunta ao dono: o texto e a versão curta; sem nenhum dos dois, não há pergunta. */
function perguntaDoOrca(v: unknown): OrcaItem["pergunta"] {
  const q = obj(v);
  const pergunta = { text: text(q.text) ?? null, gist: text(q.gist) ?? null };
  return pergunta.text || pergunta.gist ? pergunta : null;
}

/** O que o item espera: o texto e a hora; sem nenhum dos dois, não há espera. */
function esperaDoOrca(v: unknown): OrcaItem["espera"] {
  const w = obj(v);
  const espera = { text: text(w.text) ?? null, instante: instante(w.at) };
  return espera.text || espera.instante ? espera : null;
}

/** Pull request do link (`pr`); sem `ref` ou sem número inteiro não é pull request. `url` só vale com http ou https. */
export function prDoOrca(v: unknown): PrDoOrca | undefined {
  const p = obj(v);
  const ref = text(p.ref);
  if (!ref || typeof p.number !== "number" || !Number.isInteger(p.number)) return undefined;
  const url = text(p.url);
  return { ref, numero: p.number, titulo: text(p.title) ?? null, estado: text(p.state) ?? null, url: url && /^https?:\/\//.test(url) ? url : null };
}

/**
 * Os pull requests de um item: os dos links `kind: "pr"` e os `pr` dos despachos, na ordem em que aparecem. Sem número inteiro não
 * conta; `shown: false` sai; o mesmo PR (mesmo `ref`) entra uma vez.
 */
export function prsDoItem(links: readonly unknown[]): PrDoOrca[] {
  const vistos = new Set<string>();
  return links.flatMap((l): PrDoOrca[] => {
    const link = obj(l);
    const pr = link.kind === "pr" || link.kind === "dispatch" ? prDoOrca(link.pr) : undefined;
    if (pr === undefined || obj(link.pr).shown === false || vistos.has(pr.ref)) return [];
    vistos.add(pr.ref);
    return [pr];
  });
}

/** O PR que o cartão mostra: o de maior número entre os juntados (`merged`) e os abertos (estado que não é nulo nem `closed`); nulo sem nenhum. */
export function prMaisRecente(prs: readonly PrDoOrca[]): PrDoOrca | null {
  let melhor: PrDoOrca | null = null;
  for (const p of prs) if (p.estado !== null && p.estado !== "closed" && (melhor === null || p.numero > melhor.numero)) melhor = p;
  return melhor;
}

/** A parte numérica do id do acontecimento (`e3263` dá 3263); outro formato, ou mais de 15 dígitos, não tem ordem. */
export function ordemDoEvento(id: unknown): number | undefined {
  const m = typeof id === "string" ? /^e(\d{1,15})$/.exec(id) : null;
  return m ? Number(m[1]) : undefined;
}

/** Item do Orca; sem uid ou número inteiro não é item. Só os links `kind: "dispatch"` viram despacho; os pull requests vêm de `prsDoItem`. */
const normalizaTitulo = (s: string): string => s.trim().replace(/\s+/g, " ");

/** Converte um item do Orca; `undefined` sem uid ou número inteiro. */
function itemDoOrca(i: Record<string, any>, bot: string, historias: Map<number, HistoriaEscrita>): OrcaItem | undefined {
  const uid = text(i.uid);
  const numero = i.number;
  if (!uid || typeof numero !== "number" || !Number.isInteger(numero)) return undefined;
  const links = list(i.links);
  const tituloOrca = text(i.title) ?? "";
  const formal = historias.get(numero);
  const nomeFormal = formal?.nome && formal.de && normalizaTitulo(tituloOrca) === normalizaTitulo(formal.de) ? formal.nome : null;
  return {
    uid,
    number: numero,
    title: nomeFormal ?? tituloOrca,
    description: text(i.description) ?? null,
    status: text(i.status) ?? null,
    bot,
    createdAt: instante(i.createdAt),
    updatedAt: instante(i.updatedAt),
    closedAt: instante(i.closedAt),
    pergunta: perguntaDoOrca(i.question),
    espera: esperaDoOrca(i.wait),
    prontoQuando: text(i.doneMeans) ?? null,
    notaFinal: text(i.closeNote) ?? null,
    ultimoEvento: text(i.lastEventId) ?? null,
    prs: prsDoItem(links),
    dispatches: links.flatMap((l) => {
      const ref = text(l.ref);
      return l.kind === "dispatch" && ref
        ? [{ ref, latest: text(l.latest) ?? null, title: (() => { const title = text(l.title) ?? ""; return formal?.nome && formal.de && normalizaTitulo(title) === normalizaTitulo(formal.de) ? formal.nome : title; })(), state: text(l.state) ?? null, startedAt: instante(l.startedAt), settledAt: instante(l.settledAt), motivo: text(l.reason) ?? null, pr: l.pr ?? null }]
        : [];
    }),
  };
}

/** Uma página das tarefas de um bot, e o cursor da próxima (ausente na última). */
async function paginaDoBot(bin: string, bot: string, cursor?: string): Promise<{ itens: OrcaItem[]; proximo: string | undefined }> {
  const reply = await run(bin, ["bot", "item", "list", "--bot", bot, "--all", "--json", "--limit", "100", ...(cursor ? ["--cursor", cursor] : [])]);
  const historias = lerRegistro().historias;
  const itens = list(reply.items).flatMap((i) => {
    const item = itemDoOrca(i, bot, historias);
    return item ? [item] : [];
  });
  return { itens, proximo: text(reply.nextCursor) };
}

/** Todos os itens de um bot, página a página (`nextCursor`); um cursor repetido encerra em vez de girar. */
async function itensDoBot(bin: string, bot: string): Promise<OrcaItem[]> {
  const itens: OrcaItem[] = [];
  const lidos = new Set<string>();
  let cursor: string | undefined;
  for (;;) {
    const pagina = await paginaDoBot(bin, bot, cursor);
    itens.push(...pagina.itens);
    const proximo = pagina.proximo;
    if (!proximo || lidos.has(proximo)) return itens;
    lidos.add(proximo);
    cursor = proximo;
  }
}

/** Só a primeira página das tarefas de um bot: a leitura leve não pagina. */
export async function itensDaPagina(bin: string, bot: string): Promise<OrcaItem[]> {
  return (await paginaDoBot(bin, bot)).itens;
}

/**
 * Uma página dos acontecimentos de uma tarefa, a partir de `depois` (o id do último que o painel já tem). `uid` é o da tarefa que o Orca
 * devolveu: quem chama confere com o que pediu. Acontecimento sem id, hora ou tipo é pulado.
 */
export async function acontecimentosDoItem(bin: string, numero: number, depois?: string): Promise<{ uid: string | undefined; eventos: EventoDoOrca[]; proximo: string | undefined }> {
  const reply = await run(bin, ["bot", "item", "show", String(numero), "--json", ...(depois ? ["--after", depois] : [])]);
  const eventos = list(reply.events).flatMap((e): EventoDoOrca[] => {
    const id = text(e.id);
    const ordem = ordemDoEvento(e.id);
    const em = instante(e.at);
    const tipo = text(e.kind);
    if (!id || ordem === undefined || !em || !tipo) return [];
    const ator = obj(e.actor);
    const quem = ator.kind === "bot" ? (text(ator.botId) ?? "") : (text(ator.kind) ?? "");
    return [{ id, ordem, em, tipo, quem, dados: obj(e.data) }];
  });
  return { uid: text(obj(reply.item).uid), eventos, proximo: text(reply.nextCursor) };
}

/**
 * Mudanças de estado de um item, de todas as páginas. Lança se a resposta não traz eventos, se o cursor se repete ou se
 * não sobra mudança nenhuma (todo item tem a criação): uma leitura assim não pode virar histórico.
 */
async function historicoDoItem(bin: string, numero: number): Promise<Mudanca[]> {
  const mudancas: Mudanca[] = [];
  const lidos = new Set<string>();
  let cursor: string | undefined;
  do {
    const reply = await run(bin, ["bot", "item", "show", String(numero), ...(cursor ? ["--after", cursor] : []), "--json"]);
    if (!Array.isArray(reply.events)) throw new Error("histórico sem eventos");
    for (const e of list(reply.events)) {
      const tipo = e.kind;
      if (tipo !== "made" && tipo !== "status") continue;
      // campo a campo: `data` também traz texto, que não sai daqui
      const para = text(tipo === "made" ? obj(e.data).status : obj(e.data).to);
      const em = instante(e.at);
      if (para && em) mudancas.push({ tipo, em, para });
    }
    cursor = text(reply.nextCursor);
    if (cursor) {
      if (lidos.has(cursor)) throw new Error("cursor repetido no histórico");
      lidos.add(cursor);
    }
  } while (cursor);
  if (!mudancas.length) throw new Error("histórico sem mudança de estado");
  return mudancas.sort((a, b) => a.em.localeCompare(b.em));
}

/** Teto por leitura completa: a primeira carga se espalha pelas leituras seguintes. */
const HISTORICOS_POR_LEITURA = 20;

/**
 * Completa o histórico dos itens com despacho que não o têm ou mudaram desde a última leitura dele, os de mudança mais
 * nova primeiro, um de cada vez. O que falha fica como estava e é tentado na próxima.
 */
export async function comHistorico(bin: string, itens: OrcaItem[], guardados: OrcaItem[] | undefined): Promise<OrcaItem[]> {
  const todos = conservaHistorico(guardados, itens);
  const faltam = todos
    .filter((i) => i.dispatches.length > 0 && (!i.historico || i.historicoDe !== i.updatedAt))
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "") || b.number - a.number)
    .slice(0, HISTORICOS_POR_LEITURA);
  const lidos = new Map<string, OrcaItem>();
  for (const i of faltam) {
    try {
      lidos.set(i.uid, { ...i, historico: await historicoDoItem(bin, i.number), historicoDe: i.updatedAt });
    } catch {
      // sem log: a mensagem pode carregar conteúdo ou caminho
    }
  }
  return todos.map((i) => lidos.get(i.uid) ?? i);
}

const DIA = 24 * 3_600_000;

/**
 * Bots que a leitura leve relê: os com tarefa aberta que o Orca ainda mostra, e os de tarefa mudada nas últimas 24 horas.
 * Os outros ficam como estão até a leitura completa.
 */
export function botsDaLeve(itens: OrcaItem[], agora: number): string[] {
  const bots = new Set<string>();
  for (const i of itens) {
    const aberta = !i.gone && i.status !== "done" && i.status !== "canceled";
    const recente = i.updatedAt !== null && Date.parse(i.updatedAt) >= agora - DIA;
    if (aberta || recente) bots.add(i.bot);
  }
  return [...bots].sort();
}

const ARQUIVOS_DO_ORCA = ["bot-items.sqlite", "bot-items.sqlite-wal", "bot-work.sqlite", "bot-work.sqlite-wal"];

/**
 * Aviso barato de que o Orca gravou: tamanho e horário dos arquivos de tarefas e de trabalho. Só `stat`: nenhum arquivo é aberto.
 * Pasta ausente, `null` ou sem nenhum desses arquivos devolve vazio.
 */
export function avisoDoOrca(pasta: string | null): string {
  if (!pasta) return "";
  const partes: string[] = [];
  for (const nome of ARQUIVOS_DO_ORCA) {
    try {
      const s = statSync(join(pasta, nome));
      partes.push(`${nome}:${s.size}:${s.mtimeMs}`);
    } catch (e) {
      // arquivo ou pasta que não existe é só a ausência do aviso; outro erro de leitura sobe
      const code = (e as NodeJS.ErrnoException).code;
      if (code !== "ENOENT" && code !== "ENOTDIR") throw e;
    }
  }
  return partes.join("|");
}

/** Itens de todos os bots; se a leitura de um falha, o estado não traz itens (vale o anterior, nada some). */
async function itensDosBots(bin: string, bots: string[]): Promise<OrcaItem[] | undefined> {
  const itens: OrcaItem[] = [];
  for (const bot of bots) {
    try {
      itens.push(...(await itensDoBot(bin, bot)));
    } catch {
      return undefined;
    }
  }
  return itens;
}

/**
 * Fim dos workers pelo `worker-list`, do mais novo ao mais antigo. Para na primeira página, depois da segunda, sem nada que o
 * painel não saiba (sem nada guardado, lê todas). Teto aceito: um worker que fecha já atrás dessa página não é relido.
 * Falha devolve `undefined`: vale o anterior.
 */
async function fimDosWorkers(bin: string, conhecidos: Record<string, FimDoWorker>): Promise<Record<string, FimDoWorker> | undefined> {
  const fins: Record<string, FimDoWorker> = {};
  const lidos = new Set<string>();
  let cursor: string | undefined;
  try {
    for (let pagina = 1; ; pagina++) {
      const reply = await run(bin, ["orchestration", "worker-list", "--json", "--limit", "100", ...(cursor ? ["--cursor", cursor] : [])]);
      let novidade = false;
      for (const w of list(reply.workers)) {
        const [id, fim] = [text(w.dispatchId), FIM_DO_WORKER[text(w.state) ?? ""]];
        if (!id || !fim) continue;
        novidade ||= conhecidos[id] !== fim;
        fins[id] = fim;
      }
      cursor = text(reply.nextCursor);
      if (!cursor || lidos.has(cursor) || (pagina >= 2 && !novidade)) return fins;
      lidos.add(cursor);
    }
  } catch {
    return undefined;
  }
}

/** Lê pela CLI do Orca os bots, conversas, worktrees e itens de agora. */
export async function readOrca(bin: string, workersConhecidos: Record<string, FimDoWorker> = {}): Promise<OrcaState> {
  const chats: OrcaState["chats"] = {};
  const bots: string[] = [];
  const nomes: Record<string, string> = {};
  for (const bot of list((await run(bin, ["bot", "list", "--json"])).bots)) {
    const name = text(bot.name);
    if (!name) continue;
    bots.push(name);
    const id = text(bot.id);
    if (id) nomes[id] = name;
    for (const chat of list((await run(bin, ["bot", "chats", "--bot", name, "--json"])).chats)) if (text(chat.id)) chats[chat.id] = name;
  }
  const worktrees: OrcaState["worktrees"] = [];
  for (const w of list((await run(bin, ["worktree", "ps", "--json"])).worktrees)) {
    const [id, path] = [text(w.worktreeId), text(w.path)];
    if (!id || !path) continue;
    // worktrees git também trazem `bot` (dono); só a pasta do bot é o bot
    const bot = w.workspaceKind === "folder-workspace" ? (text(w.bot) ?? null) : null;
    worktrees.push({ id, path, bot, parent: text(w.parentWorktreeId) ?? null });
    if (bot) for (const a of list(w.agents)) if (text(a.orcaSessionId)) chats[a.orcaSessionId] ??= bot;
  }
  const items = await itensDosBots(bin, bots);
  const workers = await fimDosWorkers(bin, workersConhecidos);
  return { chats, worktrees, ...(workers ? { workers } : {}), ...(items ? { items } : {}), ...(Object.keys(nomes).length ? { bots: nomes } : {}) };
}
