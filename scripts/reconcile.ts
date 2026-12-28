// Compara o banco (como está) com o segundo leitor independente, o cost-state e o state_5 do Codex.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
// compartilhados: a checagem de raiz e quais registros têm horário válido (a janela tem de ser a mesma); a leitura é própria
import { KNOWN as CLAUDE_TYPES } from "../src/server/adapters/claude-code";
import { KNOWN as CODEX_TYPES } from "../src/server/adapters/codex";
import { nomeDoProjeto } from "../src/server/adapters/fabrica";
import { dirs, filesIn, inside, instant } from "../src/server/adapters/types";
import { loadConfig } from "../src/server/config";
import { openDb } from "../src/server/db";
import { descobreRepos } from "../src/server/ingest";
import { costStateChecks, listRuns, runTree } from "../src/server/metrics";
import { redact, redactJson } from "../src/server/redact";
// compartilhada como a janela: a regra do que executa `codex exec` é uma só
import { runsCodexExec, startedDuring } from "../src/server/shell";

/** O relatório gravado em `reconcile.json`. Campo novo pede texto em `src/server/catalogo.ts`. */
export type Divergencia = { externalId: string; field: string; app: unknown; oracle: unknown };
export type Conferido = { externalId: string; source: "cost-state" | "codex-state"; app: number | null; reference: number | null; diff: number | null; missing?: number };
export type Relatorio = { ok: boolean; diffs: Divergencia[]; external: Conferido[]; checked: Conferido[] };

// erro pode trazer caminho; a saída também é redigida
process.on("uncaughtException", (e) => {
  console.error(redact(String(e.message)));
  process.exit(1);
});

const configPath = resolve(process.env.OBS_CONFIG || "config/observatory.json");
const config = loadConfig(configPath);
const oracle = JSON.parse(
  execFileSync("python3", ["-I", fileURLToPath(new URL("../tests/oracle/reconcile.py", import.meta.url)), "--config", configPath, "--json"], {
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    stdio: "pipe",
  }),
).sessions as Record<string, any>;
// o banco só tem ids e projetos redigidos
const expected = new Map(Object.entries(oracle).map(([id, s]) => [redact(id), { ...s, project: redact(s.project) }]));

const db = openDb(process.env.OBS_DB || "data/obs.db", { readOnly: true });
const diffs: Divergencia[] = [];
const compare = (externalId: string, field: string, app: unknown, want: unknown) => {
  if (app !== want) diffs.push({ externalId, field, app: app ?? null, oracle: want ?? null });
};

const runs = listRuns(db);
const byExt = new Map(runs.map((r) => [r.externalId, r]));
const sessions = runs.filter((r) => r.source === "claude-code" || r.source === "codex");
const own = new Map<number, ReturnType<typeof runTree>["nodes"][number]>();
const node = (id: number) => {
  if (!own.has(id)) for (const n of runTree(db, id).nodes) own.set(n.id, n);
  return own.get(id)!;
};
/**
 * Todas as arestas, relidas das fontes sem usar os adapters nem a derivação: subagente, `parent_thread_id`, `codex exec`,
 * worktree e handoff do Orca, participação na tarefa e Fábrica. Chave: "tipo filho"; valor: os pais.
 * `history` = filhos com criação que só o histórico do Orca ainda prova.
 */
function sourceEdges(
  history: Set<string>,
  proven: { id: string; gone: boolean }[],
  fabricas: { repo: string; arquivo: string }[],
): { edges: Map<string, Set<string>>; orcaRead: boolean } {
  const lines = (path: string) =>
    readFileSync(path, "utf8")
      .split("\n")
      .slice(0, -1) // só linhas completas
      .flatMap((l) => {
        try {
          return [JSON.parse(l)];
        } catch {
          return [];
        }
      });
  const edges = new Map<string, Set<string>>();
  const spawned = new Set(history);
  const link = (kind: "spawn" | "handoff" | "participated", from: string, to: string) => {
    const [a, b] = [redact(from), redact(to)];
    if (a === b) return;
    const key = `${kind} ${b}`;
    edges.set(key, (edges.get(key) ?? new Set()).add(a));
    if (kind === "spawn") spawned.add(b);
  };
  const session = (child: string, parent: string) => {
    if (expected.has(redact(child)) && expected.has(redact(parent))) link("spawn", parent, child);
  };

  interface Seen { sub: boolean; source: "claude" | "codex"; cwd?: string; task?: string; start?: string; end?: string }
  const seen = new Map<string, Seen>();
  const prompts: { run: string; at?: string; text: string }[] = [];
  const note = (id: string, source: Seen["source"], sub: boolean, cwd: unknown, branch: unknown, timestamp: unknown) => {
    const s = seen.get(redact(id)) ?? { sub, source };
    seen.set(redact(id), s);
    if (!s.cwd && typeof cwd === "string") s.cwd = redact(cwd);
    s.task ??= [branch, cwd].map((v) => String(v ?? "").match(/T-\d{8}-[a-z0-9]+(?:-[a-z0-9]+)*/)?.[0]).find(Boolean);
    const at = instant(timestamp);
    if (!at) return;
    if (!s.start || at < s.start) s.start = at;
    if (!s.end || at > s.end) s.end = at;
  };
  const userText = (content: unknown, run: string, at: unknown) => {
    const text = typeof content === "string" ? content : (Array.isArray(content) ? content : []).flatMap((b) => (typeof b?.text === "string" && b.type !== "tool_result" ? [b.text] : [])).join("\n");
    if (text) prompts.push({ run, at: instant(at) ?? undefined, text });
  };

  const tools = new Map<string, { run: string; codexCall: boolean; at: string | null }>();
  const subagents: { id: string; folder: string; tool?: string }[] = [];
  // mensagens com modelo e sem usage: o painel conta como chamada sem dado; o oráculo não as vê
  const bare = new Map<string, { run: string; sub: boolean }>();
  const counted = new Set<string>();
  const results: { run: string; tool: string; content: string; at: string | null }[] = [];
  const read = (path: string, run: string, sub: boolean) => {
    for (const r of lines(path)) {
      note(run, "claude", sub, r?.cwd, r?.gitBranch, CLAUDE_TYPES.has(r?.type) ? r.timestamp : undefined);
      const content = r?.message?.content;
      if (r?.type === "user") userText(content, run, r.timestamp);
      const { id: mid, model, usage } = r?.message ?? {};
      if (r?.type === "assistant" && typeof mid === "string" && mid && model !== "<synthetic>") {
        if (usage && typeof usage === "object") counted.add(mid);
        else if (typeof model === "string" && model && (!bare.has(mid) || (bare.get(mid)!.sub && !sub))) bare.set(mid, { run, sub });
      }
      for (const b of Array.isArray(content) ? content : []) {
        if (b?.type === "tool_use") tools.set(b.id, { run, codexCall: b.name === "Bash" && runsCodexExec(String(b.input?.command ?? "")), at: instant(r.timestamp) });
        if (b?.type === "tool_result") results.push({ run, tool: b.tool_use_id, content: typeof b.content === "string" ? b.content : JSON.stringify(b.content ?? ""), at: instant(r.timestamp) });
      }
    }
  };
  const root = config.claude_projects;
  for (const project of dirs(root)) {
    for (const file of filesIn(project, root, /\.jsonl$/)) read(file, basename(file, ".jsonl"), false);
    for (const folder of dirs(project))
      for (const sub of dirs(folder).filter((d) => basename(d) === "subagents"))
        for (const file of filesIn(sub, root, /^agent-.*\.jsonl$/)) {
          const id = basename(file, ".jsonl");
          read(file, id, true);
          const meta = join(sub, `${id}.meta.json`);
          let tool: string | undefined;
          try {
            if (inside(meta, root)) tool = JSON.parse(readFileSync(meta, "utf8")).toolUseId;
          } catch {
            /* meta ilegível: vale a pasta da sessão */
          }
          subagents.push({ id, folder: basename(folder), tool });
        }
  }

  for (const [mid, { run }] of bare) {
    const want = counted.has(mid) ? undefined : expected.get(redact(run));
    if (!want) continue;
    want.calls++;
    want.missing++;
  }

  const threads: [child: string, parent: string][] = [];
  const rollouts = (dir: string, codexRoot: string): string[] => [...filesIn(dir, codexRoot, /\.jsonl$/), ...dirs(dir).flatMap((d) => rollouts(d, codexRoot))];
  for (const codexRoot of config.codex_roots)
    for (const file of rollouts(codexRoot, codexRoot)) {
      const rows = lines(file);
      const meta = rows.find((r) => r?.type === "session_meta")?.payload;
      if (typeof meta?.session_id !== "string") continue;
      // como o painel: nada antes do session_meta, e só registros de tipo conhecido
      for (const r of rows.slice(rows.findIndex((r) => r?.type === "session_meta"))) {
        if (!CODEX_TYPES.has(r?.type)) continue;
        note(meta.session_id, "codex", false, meta.cwd, meta.git?.branch, r?.timestamp);
        if (r?.type === "response_item" && r.payload?.type === "message" && r.payload.role === "user") userText(r.payload.content, meta.session_id, r.timestamp);
      }
      if (typeof meta.parent_thread_id === "string") threads.push([meta.session_id, meta.parent_thread_id]);
    }

  for (const s of subagents) {
    const caller = tools.get(s.tool ?? "")?.run;
    session(s.id, caller && caller !== s.id ? caller : s.folder);
  }
  for (const [child, parent] of threads) {
    spawned.add(redact(child)); // criação comprovada, mesmo sem o pai entre as sessões
    session(child, parent);
  }
  for (const r of results) {
    const call = tools.get(r.tool);
    if (!call?.codexCall || call.run !== r.run) continue;
    const ids = new Set([...r.content.matchAll(/session id:\s*([0-9A-Za-z][0-9A-Za-z-]*)/g)].map((m) => m[1]!));
    const [id] = ids;
    const child = ids.size === 1 ? seen.get(redact(id!)) : undefined;
    if (child?.source === "codex" && startedDuring(child.start, call.at, r.at)) session(id!, r.run);
  }

  // Orca: o que a CLI mostra agora, pelos mesmos três subcomandos de leitura
  let orcaRead = false;
  if (config.orca_bin) {
    try {
      const orca = (...args: string[]) => JSON.parse(execFileSync(config.orca_bin!, [...args, "--json"], { encoding: "utf8", timeout: 10_000, maxBuffer: 16 * 1024 * 1024, stdio: "pipe" })).result;
      const chats = new Map<string, string>(); // sessão do Orca → bot
      for (const bot of orca("bot", "list").bots) for (const c of orca("bot", "chats", "--bot", bot.name).chats) chats.set(redact(c.id), redact(bot.name));
      const worktrees: any[] = orca("worktree", "ps").worktrees;
      const isBot = (w: any) => w.workspaceKind === "folder-workspace" && w.bot;
      for (const w of worktrees) if (isBot(w)) for (const a of w.agents ?? []) if (a.orcaSessionId && !chats.has(redact(a.orcaSessionId))) chats.set(redact(a.orcaSessionId), redact(w.bot));
      /** Pasta de bot: só a única execução ativa em `when`. Worktree comum com uma só execução dispensa o horário. */
      const active = (w: any, when?: string) => {
        const all = [...seen].filter(([, s]) => !s.sub && s.cwd === redact(w.path));
        if (!isBot(w) && all.length === 1) return all[0]![0];
        const here = all.filter(([, s]) => when && s.start && s.end && s.start <= when && Date.parse(when) <= Date.parse(s.end) + 60_000);
        return here.length === 1 ? here[0]![0] : undefined;
      };
      for (const w of worktrees) {
        if (w.parentWorktreeId) for (const [child, s] of seen) if (!s.sub && s.cwd === redact(w.path)) spawned.add(child);
        const parent = worktrees.find((p) => p.worktreeId === w.parentWorktreeId);
        if (!parent) continue;
        for (const [child, s] of seen) {
          if (s.sub || s.cwd !== redact(w.path)) continue;
          const from = active(parent, s.start);
          if (from) link("spawn", from, child);
        }
      }
      for (const p of prompts) {
        const id = redact(p.text).match(/^From: ORCA_SESSION_ID:\s*(\S+)/m)?.[1];
        const sender = id ? worktrees.find((w) => isBot(w) && redact(w.bot) === chats.get(id)) : undefined;
        // handoff não é criação: a última execução do remetente começada antes da mensagem
        const from = sender
          ? [...seen].filter(([, s]) => !s.sub && s.cwd === redact(sender.path) && s.start && p.at && s.start <= p.at).sort((a, b) => a[1].start!.localeCompare(b[1].start!)).at(-1)?.[0]
          : undefined;
        if (from && !seen.get(redact(p.run))?.sub) link("handoff", from, p.run);
      }
      orcaRead = true;
    } catch {
      /* sem Orca não há como reler as arestas dele */
    }
  }

  // sem o Orca para reler (ou worktree que ele já não mostra), vale a criação comprovada que o painel gravou
  for (const p of proven) if (!orcaRead || p.gone) spawned.add(p.id);

  for (const [child, s] of seen) {
    if (s.source !== "codex" || !s.task || !s.start || spawned.has(child)) continue;
    for (const [id, r] of seen)
      if (r.source === "claude" && !r.sub && r.task === s.task && r.start && r.end && r.start <= s.start && s.start <= r.end) link("participated", id, child);
  }

  // qual repositório usa o id curto é decisão de nome gravada pela ingestão
  const sha = (s: string) => createHash("sha1").update(s).digest("hex");
  const home = (db.raw.prepare("SELECT value FROM meta WHERE key = 'factory_home'").get() as any)?.value;
  const claims = new Map<string, string>();
  for (const { repo, arquivo } of fabricas) {
    const scope = sha(repo) === home ? "" : `${nomeDoProjeto(repo)}-${sha(repo).slice(0, 8)}:`;
    for (const r of lines(arquivo)) {
      if (typeof r?.task_id !== "string" || !r.task_id) continue;
      const attempt = sha(JSON.stringify([r.started_at, r.ts, r.agent_id, r.executor, r.judge, r.wo]));
      const claim = `factory_first:${sha(scope + r.task_id)}`;
      const first = (db.raw.prepare("SELECT value FROM meta WHERE key = ?").get(claim) as any)?.value ?? claims.get(claim) ?? attempt;
      claims.set(claim, first);
      const n = attempt === first ? "" : `:${attempt.slice(0, 8)}`;
      const role = (name: string) => `fabrica:${scope}${r.task_id}:${name}${name === "supervisor" ? "" : n}`;
      link("spawn", role("supervisor"), role("executor"));
      if (typeof r.judge === "string" && r.judge) link("participated", role("executor"), role("judge"));
    }
  }
  return { edges, orcaRead };
}

const names = new Map(runs.map((r) => [r.id, r.externalId]));
// tentativa da Fábrica cuja linha saiu do arquivo (rotação) é histórico, como a aresta que o Orca deixou de mostrar
const stored = db.raw
  .prepare("SELECT from_id, to_id, kind, origin, origin_removed OR (origin = 'fabrica' AND coalesce((SELECT src_line FROM run WHERE id = to_id), 0) < 0) AS origin_removed FROM edge")
  .all() as any[];
// o que só o histórico prova não tem fonte para reler
const history = stored.filter((e) => e.origin_removed);
const spawns = (list: any[]) => list.filter((e) => e.kind === "spawn").map((e) => names.get(e.to_id)!);
// os mesmos registros que a ingestão lê: os configurados, os achados (Orca, sessões) e os dos worktrees
const achados = await descobreRepos(db, config);
const fabricas = [
  ...[...config.factory_repos, ...achados.repos].map((repo) => ({ repo, arquivo: join(repo, "factory", "runs.jsonl") })).filter((f) => inside(f.arquivo, f.repo)),
  ...achados.livros.map((l) => ({ repo: l.repo, arquivo: l.arquivo })),
];
const { edges: wantEdges, orcaRead } = sourceEdges(new Set(spawns(history)), JSON.parse((db.raw.prepare("SELECT value FROM meta WHERE key = 'orca_proven'").get() as any)?.value ?? "[]"), fabricas);
const appEdges = new Map<string, Set<string>>();
for (const e of stored) {
  if (e.origin_removed || (e.origin === "orca" && !orcaRead)) continue;
  const key = `${e.kind} ${names.get(e.to_id)}`;
  appEdges.set(key, (appEdges.get(key) ?? new Set()).add(names.get(e.from_id)!));
}
for (const [id, want] of expected) {
  const run = byExt.get(id);
  if (!run) {
    diffs.push({ externalId: id, field: "session", app: null, oracle: "presente" });
    continue;
  }
  const n = node(run.id);
  compare(id, "project", run.project, want.project);
  compare(id, "calls", n.own.calls, want.calls);
  for (const [k, v] of Object.entries(want.tokens)) compare(id, `tokens.${k}`, (n.own.tokens as any)[k], v);
  compare(id, "nanoUsd", n.own.nanoUsd, want.nanoUsd);
  compare(id, "missing", n.own.missing, want.missing);
  compare(id, "startedAt", run.startedAt, want.startedAt);
  compare(id, "endedAt", run.endedAt, want.endedAt);
}
// origem apagada fica no histórico de propósito
for (const r of sessions) if (!expected.has(r.externalId) && !r.originRemoved) diffs.push({ externalId: r.externalId, field: "session", app: "presente", oracle: null });

const parents = (s: Set<string> | undefined) => (s ? [...s].sort().join(", ") : undefined);
for (const key of new Set([...appEdges.keys(), ...wantEdges.keys()])) {
  const [kind, child] = [key.slice(0, key.indexOf(" ")), key.slice(key.indexOf(" ") + 1)];
  if (byExt.get(child)?.originRemoved) continue;
  // um pai cuja origem sumiu também não pode ser relido
  const app = new Set([...(appEdges.get(key) ?? [])].filter((p) => !byExt.get(p)?.originRemoved));
  compare(child, `edge.${kind}`, app.size ? parents(app) : undefined, parents(wantEdges.get(key)));
}

// app e diff null = sem dado; `missing` > 0 = soma parcial. Nenhum dos dois vira 0.
const checked: Conferido[] = costStateChecks(db).map(
  ({ externalId, app, reference, diff, missing }) => ({ externalId, source: "cost-state", app, reference, diff, ...(missing ? { missing } : {}) }),
);

if (config.codex_state && existsSync(config.codex_state)) {
  // só a cópia é aberta: o original não ganha journal nem lock
  const tmp = mkdtempSync(join(tmpdir(), "obs-state-"));
  try {
    const copy = join(tmp, "state.sqlite");
    for (const suffix of ["", "-wal"]) {
      if (!existsSync(config.codex_state + suffix)) continue;
      copyFileSync(config.codex_state + suffix, copy + suffix);
      chmodSync(copy + suffix, 0o600); // a fonte pode ser somente leitura
    }
    const state = new DatabaseSync(copy);
    const absent = db.raw.prepare("SELECT count(*) AS n FROM usage WHERE run_id = ? AND (input IS NULL OR output IS NULL OR cache_write_short IS NULL OR cache_write_long IS NULL OR cache_read IS NULL)");
    for (const t of state.prepare("SELECT id, tokens_used FROM threads ORDER BY id").all() as any[]) {
      const run = byExt.get(String(t.id));
      if (run?.source !== "codex") continue;
      const app = node(run.id).own.tokens.total;
      const reference = t.tokens_used === null ? null : Number(t.tokens_used);
      const missing = Number((absent.get(run.id) as any).n);
      checked.push({ externalId: run.externalId, source: "codex-state", app, reference, diff: app === null || reference === null ? null : Math.abs(app - reference), ...(missing ? { missing } : {}) });
    }
    state.close();
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
db.close();

const report: Relatorio = { ok: diffs.length === 0, diffs, external: checked.filter((c) => c.diff !== 0), checked };
const out = process.env.OBS_REPORT || "data/reconcile.json";
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, redactJson(report), { mode: 0o600 });
console.log(`sessões: ${expected.size}; divergências: ${diffs.length}; externas: ${report.external.length} de ${checked.length}; parciais ou sem dado: ${checked.filter((c) => c.missing || c.diff === null).length}; relatório: ${redact(out)}`);
process.exitCode = report.ok ? 0 : 1;
