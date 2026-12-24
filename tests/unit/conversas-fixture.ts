// Fixture sintética das conversas: um `orca` de mentira que lê o mundo de um JSON, entrega 50 acontecimentos por vez e anota cada pedido.
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadConfig } from "../../src/server/config";
import { openDb } from "../../src/server/db";
import { config, tmp } from "./helpers";

export const BASE = Date.UTC(2026, 11, 20, 12, 0, 0);
export const quando = (s: number) => new Date(BASE + s * 1000).toISOString();
export const DONO = { kind: "owner", device: "aparelho-sintetico" };
export const ORCA = { kind: "orca", why: "sintético" };
export const bot = (id: string) => ({ kind: "bot", botId: id, chatId: "conversa-sintetica" });

export interface Evento {
  id: string;
  kind: string;
  actor: Record<string, unknown>;
  data: Record<string, unknown>;
  at: number;
}
export interface Tarefa {
  uid: string;
  number: number;
  bot: string;
  title: string;
  status: string;
  updatedAt: number;
  events: Evento[];
  extra: Record<string, unknown>;
}

export const comenta = (id: number, texto: string, actor: Record<string, unknown> = bot("id-horta"), data: Record<string, unknown> = {}): Evento => ({
  id: `e${id}`, kind: "commented", actor, data: { text: texto, ...data }, at: BASE + id * 1000,
});
export const muda = (id: number, from: string, to: string, note?: string, actor: Record<string, unknown> = bot("id-horta")): Evento => ({
  id: `e${id}`, kind: "status", actor, data: { from, to, ...(note ? { note } : {}) }, at: BASE + id * 1000,
});
const nasce = (id: number, title: string, status = "planned"): Evento => ({ id: `e${id}`, kind: "made", actor: bot("id-horta"), data: { title, status, doneMeans: "a colheita sai" }, at: BASE + id * 1000 });

/** Uma tarefa com `n` acontecimentos: nasce e recebe comentários, com ids que começam em `de` e pulam de `passo` em `passo`. */
export function tarefa(number: number, n: number, over: Partial<Tarefa> = {}, de = number * 1000, passo = 1): Tarefa {
  const events = Array.from({ length: n }, (_, k) => (k === 0 ? nasce(de, `Tarefa ${number}`) : comenta(de + k * passo, `comentário ${k} da ${number}`)));
  return { uid: `u${number}`, number, bot: "horta", title: `Tarefa ${number}`, status: "in_progress", updatedAt: events.at(-1)?.at ?? BASE, events, extra: {}, ...over };
}

/** `orca` de mentira. `lento` segura os `item show` (ms); `quebra` faz falhar o pedido que contém o texto, `vezes` vezes. */
export function mundo(tarefas: Tarefa[], bots: Record<string, string> = { "id-horta": "horta", "id-pomar": "pomar" }) {
  const dir = tmp();
  const dados = join(dir, "orca-dados");
  mkdirSync(dados);
  const [arq, registro, bin] = ["mundo.json", "pedidos.log", "orca"].map((n) => join(dir, n)) as [string, string, string];
  const estado = { tarefas, bots, lento: 0, quebra: null as { contem: string; vezes: number } | null, trocaUid: null as string | null };
  const grava = () => writeFileSync(arq, JSON.stringify(estado));
  grava();
  writeFileSync(registro, "");
  writeFileSync(
    bin,
    `#!/usr/bin/env node
const fs = require("node:fs");
const a = process.argv.slice(2);
const arq = ${JSON.stringify(arq)};
const m = JSON.parse(fs.readFileSync(arq, "utf8"));
const arg = (k) => { const i = a.indexOf(k); return i < 0 ? undefined : a[i + 1]; };
const pedido = a.join(" ");
fs.appendFileSync(${JSON.stringify(registro)}, pedido + "\\n");
const diz = (result) => console.log(JSON.stringify({ ok: true, result }));
const casca = ({ events, extra, bot, ...t }) => ({
  ...t, owner: { botId: "id-" + bot, name: bot }, description: null, doneMeans: "a colheita sai", links: [], createdAt: ${BASE}, closedAt: null, closeNote: null, question: null, wait: null,
  lastEventId: events.length ? events[events.length - 1].id : null, ...extra,
});
if (m.quebra && m.quebra.vezes > 0 && pedido.includes(m.quebra.contem)) {
  m.quebra.vezes--;
  fs.writeFileSync(arq, JSON.stringify(m));
  process.stderr.write("fora do ar (mentira)");
  process.exit(1);
}
if (a[0] === "worktree") diz({ worktrees: [] });
else if (a[0] === "repo") diz({ repos: [] });
else if (a[1] === "list") diz({ bots: Object.entries(m.bots).map(([id, name]) => ({ id, name })) });
else if (a[1] === "chats") diz({ chats: [] });
else if (a[2] === "list") diz({ items: m.tarefas.filter((t) => t.bot === arg("--bot")).map(casca) });
else if (a[2] === "show") {
  const t = m.tarefas.find((x) => String(x.number) === a[3]);
  if (!t) { process.stderr.write("não achei"); process.exit(1); }
  const n = (id) => Number(id.slice(1));
  const resto = t.events.filter((e) => n(e.id) > (arg("--after") ? n(arg("--after")) : 0));
  const pagina = resto.slice(0, 50);
  const item = casca(t);
  if (m.trocaUid === t.uid) item.uid = "outra";
  setTimeout(() => diz({ item, events: pagina, ...(resto.length > 50 ? { nextCursor: pagina[49].id } : {}) }), m.lento);
} else process.exit(2);
`,
  );
  chmodSync(bin, 0o755);
  let toques = 0;
  return {
    dir, dados, bin,
    cfg: () => loadConfig(config(dir, { orca_bin: bin, orca_dados: dados })),
    banco: () => openDb(join(dir, "obs.db")),
    /** Muda o mundo; a próxima chamada já vê. */
    muda: (f: (m: typeof estado) => void) => {
      const agora = JSON.parse(readFileSync(arq, "utf8")) as typeof estado;
      estado.quebra = agora.quebra;
      f(estado);
      grava();
    },
    /** O Orca gravou: o painel só olha tamanho e horário deste arquivo. */
    toca: () => writeFileSync(join(dados, "bot-items.sqlite"), "x".repeat(++toques)),
    /** Os `item show` pedidos até agora, sem o começo que se repete. */
    lidos: () => readFileSync(registro, "utf8").split("\n").filter((l) => l.startsWith("bot item show ")).map((l) => l.replace(/^bot item show /, "").replace(" --json", "")),
    pedidos: () => readFileSync(registro, "utf8").split("\n").filter(Boolean),
  };
}
