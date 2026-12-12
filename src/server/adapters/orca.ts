import { execFile } from "node:child_process";
import { obj, text } from "./types";

export interface OrcaState {
  chats: Record<string, string>; // id de sessão do Orca → nome do bot
  worktrees: { id: string; parent: string | null; path: string; bot: string | null; gone?: boolean }[];
  goneChats?: string[];
}

/** O Orca só mostra o presente: o que já foi visto fica, marcado como removido. */
export function mergeOrca(prev: OrcaState | null, now: OrcaState): OrcaState {
  const key = (w: OrcaState["worktrees"][number]) => JSON.stringify([w.id, w.parent, w.path, w.bot]);
  const current = new Map(now.worktrees.map((w) => [key(w), { ...w, gone: false }]));
  for (const w of prev?.worktrees ?? []) if (!current.has(key(w))) current.set(key(w), { ...w, gone: true });
  const chats = { ...prev?.chats, ...now.chats };
  const sorted = <T>(entries: [string, T][]) => entries.sort(([a], [b]) => a.localeCompare(b));
  return {
    chats: Object.fromEntries(sorted(Object.entries(chats))),
    worktrees: sorted([...current]).map(([, w]) => w),
    goneChats: Object.keys(chats).filter((id) => !(id in now.chats)).sort(),
  };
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

export async function readOrca(bin: string): Promise<OrcaState> {
  const list = (v: unknown) => (Array.isArray(v) ? v.map(obj) : []);
  const chats: OrcaState["chats"] = {};
  for (const bot of list((await run(bin, ["bot", "list", "--json"])).bots)) {
    const name = text(bot.name);
    if (!name) continue;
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
  return { chats, worktrees };
}
