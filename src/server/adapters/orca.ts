import { execFile } from "node:child_process";
import { statSync } from "node:fs";
import { join } from "node:path";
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
}
export interface OrcaState {
  chats: Record<string, string>; // id de sessão do Orca → nome do bot
  worktrees: { id: string; parent: string | null; path: string; bot: string | null; gone?: boolean }[];
  goneChats?: string[];
  /** tarefas de todos os bots; ausente = estado antigo ou leitura dos itens que falhou (vale o anterior) */
  items?: OrcaItem[];
}

const list = (v: unknown) => (Array.isArray(v) ? v.map(obj) : []);

/** Instante do Orca: milissegundos ou texto ISO; o resto não é instante. */
function instante(v: unknown): string | null {
  if (typeof v === "number") return Number.isFinite(v) && Math.abs(v) <= 8.64e15 ? new Date(v).toISOString() : null;
  return instant(v);
}

/** O Orca só mostra o presente: o que já foi visto fica, marcado como removido. */
export function mergeOrca(prev: OrcaState | null, now: OrcaState): OrcaState {
  const key = (w: OrcaState["worktrees"][number]) => JSON.stringify([w.id, w.parent, w.path, w.bot]);
  const current = new Map(now.worktrees.map((w) => [key(w), { ...w, gone: false }]));
  for (const w of prev?.worktrees ?? []) if (!current.has(key(w))) current.set(key(w), { ...w, gone: true });
  const chats = { ...prev?.chats, ...now.chats };
  const sorted = <T>(entries: [string, T][]) => entries.sort(([a], [b]) => a.localeCompare(b));
  const items = mergeItems(prev?.items, now.items);
  return {
    chats: Object.fromEntries(sorted(Object.entries(chats))),
    worktrees: sorted([...current]).map(([, w]) => w),
    goneChats: Object.keys(chats).filter((id) => !(id in now.chats)).sort(),
    ...(items ? { items } : {}),
  };
}

/** Itens pelo uid: o que o Orca mostra agora vale; o que sumiu fica com `gone`. Sem leitura nova, vale o anterior. */
function mergeItems(prev: OrcaItem[] | undefined, now: OrcaItem[] | undefined): OrcaItem[] | undefined {
  if (!now) return prev;
  const current = new Map(now.map((i) => [i.uid, i]));
  for (const i of prev ?? []) if (!current.has(i.uid)) current.set(i.uid, { ...i, gone: true });
  return [...current.values()].sort((a, b) => a.number - b.number);
}

// os três únicos subcomandos; sem shell, e o nome do bot vai como argumento separado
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

/** Item do Orca; sem uid ou número inteiro não é item. Só os links `kind: "dispatch"` viram despacho. */
function itemDoOrca(i: Record<string, any>, bot: string): OrcaItem | undefined {
  const uid = text(i.uid);
  const numero = i.number;
  if (!uid || typeof numero !== "number" || !Number.isInteger(numero)) return undefined;
  return {
    uid,
    number: numero,
    title: text(i.title) ?? "",
    description: text(i.description) ?? null,
    status: text(i.status) ?? null,
    bot,
    createdAt: instante(i.createdAt),
    updatedAt: instante(i.updatedAt),
    closedAt: instante(i.closedAt),
    pergunta: perguntaDoOrca(i.question),
    espera: esperaDoOrca(i.wait),
    dispatches: list(i.links).flatMap((l) => {
      const ref = text(l.ref);
      return l.kind === "dispatch" && ref
        ? [{ ref, latest: text(l.latest) ?? null, title: text(l.title) ?? "", state: text(l.state) ?? null, startedAt: instante(l.startedAt), settledAt: instante(l.settledAt), motivo: text(l.reason) ?? null, pr: l.pr ?? null }]
        : [];
    }),
  };
}

/** Uma página das tarefas de um bot, e o cursor da próxima (ausente na última). */
async function paginaDoBot(bin: string, bot: string, cursor?: string): Promise<{ itens: OrcaItem[]; proximo: string | undefined }> {
  const reply = await run(bin, ["bot", "item", "list", "--bot", bot, "--all", "--json", "--limit", "100", ...(cursor ? ["--cursor", cursor] : [])]);
  const itens = list(reply.items).flatMap((i) => {
    const item = itemDoOrca(i, bot);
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

export async function readOrca(bin: string): Promise<OrcaState> {
  const chats: OrcaState["chats"] = {};
  const bots: string[] = [];
  for (const bot of list((await run(bin, ["bot", "list", "--json"])).bots)) {
    const name = text(bot.name);
    if (!name) continue;
    bots.push(name);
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
  return { chats, worktrees, ...(items ? { items } : {}) };
}
