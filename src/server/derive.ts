// Arestas e atributos que dependem de mais de um arquivo: refeitos a partir do banco depois de cada ciclo.
import type { OrcaState } from "./adapters/orca";
import type { Config } from "./config";
import type { Db } from "./db";
import { redact } from "./redact";
import { startedDuring } from "./shell";

/** A primeira mensagem do usuário de cada execução. */
const FIRST_USER = `SELECT run_id, body, min(coalesce(ts, '')) FROM event WHERE type = 'message' AND name = 'user' GROUP BY run_id`;
const SHELL_CALLS = `SELECT tc.run_id, tc.ts AS called, tc.body, tr.ts AS returned, tr.body AS output FROM event tc
  LEFT JOIN event tr ON tr.ref = tc.ref AND tr.run_id = tc.run_id AND tr.type = 'tool_result'
  WHERE tc.type = 'tool_call' AND tc.body LIKE ? ORDER BY tc.ts`;

// `orca`, `"${ORCA_CLI_COMMAND:-orca}"` ou `$O`, com ou sem aspas, no começo de um comando: `grep 'orchestration dispatch'` não conta
// antes do executável: palavra reservada, `X=1`, `timeout 60`
const DISPATCHES = /(^|[;&|(`])\s*(?:(?:if|elif|while|until|then|do|else|time|!)\s+)*(?:[A-Za-z_]\w*=\S*\s+)*(?:timeout(?:\s+-\S+)*\s+\d+[smhd]?\s+)?(\$\{ORCA_CLI_COMMAND:-orca\}|\$\{?ORCA_CLI_COMMAND\}?|\$\{?O\}?|(\S*\/)?orca)\s+orchestration\s+(worker-start|dispatch)(?![\w-])/m;

/** Palavra entre aspas que é o próprio executável (caminho pode ter espaço). */
const ORCA_WORD = /^(\$\{ORCA_CLI_COMMAND:-orca\}|\$\{?ORCA_CLI_COMMAND\}?|\$\{?O\}?|([^;&|()'"\n]*\/)?orca)$/;
const ARITHMETIC = /\(\((?:[^()\n]|\([^()\n]*\))*\)\)/y;
const HEREDOC = /<<(-?)[ \t]*(?:'([^'\n]+)'|"([^"\n]+)"|\\?([^\s'"<>;&|()\\]+))/y;

/** Só o que o shell executa: sem heredoc, comentário nem texto entre aspas (um script que cita o comando não o roda). */
function executed(command: string): string {
  let i = 0;
  const pending: { tabs: boolean; end: string }[] = [];
  const at = (re: RegExp) => ((re.lastIndex = i), re.exec(command));
  const word = (text: string) => (ORCA_WORD.test(text) ? "orca" : "_");
  /** Corpos dos heredocs abertos na linha: fecha no delimitador sozinho (tabs só com `<<-`). */
  const skipBodies = () => {
    while (pending.length && i < command.length) {
      const stop = command.indexOf("\n", i);
      const line = command.slice(i, stop < 0 ? command.length : stop);
      i = stop < 0 ? command.length : stop + 1;
      if ((pending[0]!.tabs ? line.replace(/^\t+/, "") : line) === pending[0]!.end) pending.shift();
    }
  };
  /** Entre aspas duplas só roda o que está em `$(…)` ou crases; o resto é texto. */
  const quoted = (): string => {
    let text = "";
    let ran = "";
    for (i++; i < command.length && command[i] !== '"'; ) {
      if (command[i] === "\\") ((text += command.slice(i, i + 2)), (i += 2));
      else if (command.startsWith("$(", i) && command[i + 2] !== "(") ((i += 2), (ran += `(${shell(true)})`));
      else if (command[i] === "`") {
        const end = command.indexOf("`", i + 1);
        ran += `(${executed(command.slice(i + 1, end < 0 ? undefined : end))})`;
        i = end < 0 ? command.length : end + 1;
      } else text += command[i++];
    }
    i++;
    return ran || word(text);
  };
  /** Comandos até o fim, ou até o `)` que fecha o `$(`. */
  const shell = (nested: boolean): string => {
    let out = "";
    let depth = 0;
    while (i < command.length) {
      const c = command[i]!;
      const sum = c === "(" ? at(ARITHMETIC) : null;
      const doc = c === "<" && command[i + 1] === "<" && command[i + 2] !== "<" ? at(HEREDOC) : null;
      if (sum) ((out += sum[0]), (i += sum[0].length));
      else if (doc) (pending.push({ tabs: doc[1] === "-", end: (doc[2] ?? doc[3] ?? doc[4])! }), (i += doc[0].length));
      else if (command.startsWith("<<<", i)) ((out += "<<<"), (i += 3));
      else if (c === "#" && (i === 0 || /[\s;&|()]/.test(command[i - 1]!))) while (i < command.length && command[i] !== "\n") i++;
      else if (c === "\\") ((out += command[i + 1] === "\n" ? " " : command.slice(i, i + 2)), (i += 2));
      else if (c === "'") {
        const end = command.indexOf("'", i + 1);
        out += word(command.slice(i + 1, end < 0 ? undefined : end));
        i = end < 0 ? command.length : end + 1;
      } else if (c === '"') out += quoted();
      else {
        if (nested && c === ")" && !depth) return (i++, out);
        if (c === "(") depth++;
        if (c === ")") depth--;
        out += c;
        i++;
        if (c === "\n") skipBodies();
      }
    }
    return out;
  };
  return shell(false);
}

/**
 * O comando despacha e a saída é a resposta dele. Com `||` um dos lados pode não ter rodado, e o outro
 * imprime qualquer coisa (um log antigo): não serve de prova.
 */
/** Despacho atrás de `&&` (fora `cd`) ou num `then`/`else`, com mais comandos depois: a saída pode ser só deles. */
const mayNotRun = (run: string): boolean => {
  const parts = run.replace(/&&\s*\n/g, "&& ").split(/[;\n]/).map((p) => p.trim()).filter(Boolean);
  let branches = 0;
  return parts.some((part, i) => {
    branches += (part.match(/(^|\s)then(\s|$)/g)?.length ?? 0) - (part.match(/(^|\s)fi(\s|\)|$)/g)?.length ?? 0);
    const found = DISPATCHES.exec(part);
    if (!found) return false;
    const guarded = part.slice(0, found.index + found[1]!.length).split("&&").slice(0, -1).some((c) => !/^[\s(]*cd\s/.test(c));
    return (guarded || branches > 0) && parts.slice(i + 1).some((p) => !/^(fi|done|[)}])$/.test(p));
  });
};

const dispatches = (command: string): number => {
  const run = executed(command);
  if (run.includes("||") || mayNotRun(run)) return 0;
  const count = run.match(new RegExp(DISPATCHES, "gm"))?.length ?? 0;
  // num laço o mesmo comando despacha várias vezes
  return count && /(^|[;\n])\s*done\b/.test(run) ? Infinity : count;
};

const commandOf = (body: string): string => {
  try {
    const i = JSON.parse(body); // Claude: `command`; Codex: `cmd`, ou `command` em lista
    const c = i.command ?? i.cmd ?? "";
    if (!Array.isArray(c)) return String(c);
    if (/(^|\/)(ba|z|da)?sh$/.test(c[0]) && /^-l?c$/.test(c[1])) return String(c[2]);
    // argv sem shell: cada item é uma palavra, o que tem espaço ou metacaractere não vira comando
    return c.map((a) => (ORCA_WORD.test(a) ? "orca" : /^[\w./=:,@%+-]+$/.test(a) ? a : "_")).join(" ");
  } catch {
    return ""; // corpo cortado
  }
};

const PREAMBLE = /^(You are working inside Orca|Please carry out this task from my Orca coordinator)/;

/**
 * Worker da Orca → quem o abriu: o `--dispatch-id` do preâmbulo (primeira mensagem do worker) é o mesmo
 * `dispatchId` da resposta de `orchestration worker-start`/`dispatch`. Sem os dois lados, não há ligação.
 */
function deriveDispatch(db: Db, byId: Map<number, Run>, edge: Link): Set<number> {
  const linked = new Set<number>();
  const judges = new Set([...byId.values()].filter(isJudge).map((r) => r.id));
  const calls = (db.raw.prepare(SHELL_CALLS).all("%orchestration%") as any[]).map((c) => ({ ...c, max: judges.has(c.run_id) ? 0 : dispatches(commandOf(c.body)) })).filter((c) => c.max);
  for (const m of db.raw.prepare(FIRST_USER).all() as any[]) {
    // só o preâmbulo, no começo da mensagem: transcript colado num pedido ou id citado na tarefa não contam
    const preamble = String(m.body).split("=== TASK ===")[0]!.trimStart();
    const id = PREAMBLE.test(preamble) && preamble.includes("You are a dispatched worker") ? preamble.match(/--dispatch-id (ctx_[0-9a-f]+)/)?.[1] : undefined;
    const child = byId.get(Number(m.run_id));
    if (!id || !child?.started_at || child.kind === "subagent" || isJudge(child)) continue;
    const born = Date.parse(child.started_at);
    // o worker nasce enquanto a chamada roda (`worker-start` espera por ele): quem leu ou citou o id depois,
    // ou imprimiu um log antigo sem despachar, não conta
    const answer = new RegExp(`dispatch_?[Ii]d["=:\\s\\\\]+${id}(?![0-9a-f])`);
    const found = calls.filter((c) => c.run_id !== child.id && c.called && Date.parse(c.called) < born && startedDuring(child.started_at, c.called, c.returned) && answer.test(String(c.output)) && new Set(String(c.output).match(/dispatch_?[Ii]d["=:\s\\]+ctx_[0-9a-f]+/g)?.map((m) => m.match(/ctx_[0-9a-f]+/)![0])).size <= c.max);
    const [call] = found;
    if (!call || new Set(found.map((c) => c.run_id)).size !== 1) continue;
    edge(byId.get(Number(call.run_id))!, child, "spawn", "dispatch", `${id}: resposta de \`orchestration\` e preâmbulo do worker`);
    linked.add(child.id);
  }
  return linked;
}

/** Juiz não é worker nem participante: nenhuma ligação inferida ou por texto chega nele. */
const isJudge = (r: Run) => r.source === "codex" && /\/cvg-judge-[^/]*\/*$/.test(r.cwd ?? "");

/**
 * Sessão `codex exec` numa pasta `cvg-judge-*` é juiz: sai da lista. A ligação com quem o chamou não tem id
 * direto e está estacionada (folha lig-juiz-codex): a inferência por horário e tarefa dava falso vínculo.
 */
function markJudges(db: Db, byId: Map<number, Run>) {
  const mark = db.raw.prepare("UPDATE run SET role = 'judge' WHERE id = ?");
  for (const r of byId.values()) if (isJudge(r)) mark.run(r.id);
}

interface Run {
  id: number;
  external_id: string;
  source: string;
  kind: string;
  cwd: string | null;
  task_id: string | null;
  parent_ext: string | null;
  tool_use_id: string | null;
  started_at: string | null;
  ended_at: string | null;
}

export function derive(db: Db, config: Config, orca: OrcaState | null) {
  const q = (sql: string, ...args: (string | number)[]) => db.raw.prepare(sql).all(...args) as any[];
  const runs = q("SELECT * FROM run") as Run[];
  const byId = new Map(runs.map((r) => [r.id, r]));
  const byExt = new Map(runs.map((r) => [r.external_id, r]));

  db.raw.exec("DELETE FROM edge WHERE origin <> 'fabrica'");
  const insert = db.raw.prepare("INSERT OR IGNORE INTO edge (from_id, to_id, kind, evidence, inferred, origin, origin_removed) VALUES (?, ?, ?, ?, ?, ?, ?)");
  // criação comprovada, mesmo sem um pai único para ligar (parent_thread_id, parentWorktreeId)
  const spawned = new Set(runs.filter((r) => r.parent_ext).map((r) => r.id));
  const edge = (from: Run, to: Run, kind: "spawn" | "handoff" | "participated", origin: string, evidence: string, inferred = false, gone = false) => {
    if (from.id === to.id) return;
    insert.run(from.id, to.id, kind, gone ? `${evidence} (já removido do Orca)` : evidence, inferred ? 1 : 0, origin, gone ? 1 : 0);
    if (kind === "spawn") spawned.add(to.id);
  };

  const toolEvents = db.raw.prepare("SELECT run_id, type, body, error FROM event WHERE ref = ?");
  const outcome = db.raw.prepare("UPDATE run SET outcome = ?, inferred = 0 WHERE id = ?");
  for (const child of runs) {
    if (!child.parent_ext) continue;
    const events = child.tool_use_id ? (toolEvents.all(child.tool_use_id) as any[]) : [];
    const call = events.find((e) => e.type === "tool_call" && e.run_id !== child.id);
    const parent = (call && byId.get(Number(call.run_id))) ?? byExt.get(child.parent_ext);
    if (parent) {
      const evidence = call
        ? `meta.json do subagente (toolUseId ${child.tool_use_id}) casado com a chamada da ferramenta`
        : child.source === "codex"
          ? "parent_thread_id registrado pelo Codex"
          : "transcript dentro da pasta subagents da sessão";
      edge(parent, child, "spawn", "subagent", evidence);
    }
    const result = events.find((e) => e.type === "tool_result");
    // agente em segundo plano devolve na hora um aviso de lançamento, não o resultado
    if (result && !String(result.body).startsWith("Async agent launched")) outcome.run(result.error ? "failed" : "done", child.id);
  }

  // sessão Claude → `codex exec`: só com um único id de sessão Codex na saída da própria ferramenta,
  // e a sessão filha começada enquanto a ferramenta rodava
  for (const e of q(`SELECT tr.run_id, tr.mark, tc.ts AS called, tr.ts AS returned FROM event tr
      JOIN event tc ON tc.ref = tr.ref AND tc.type = 'tool_call' AND tc.run_id = tr.run_id
      JOIN run r ON r.id = tr.run_id
      WHERE tr.type = 'tool_result' AND r.source = 'claude-code' AND tc.mark = 'codex-exec' AND tr.mark IS NOT NULL`)) {
    // dois ids ou mais: algum foi citado (log, resposta), e não se sabe qual é o da sessão criada
    const ids = String(e.mark).split(",");
    const child = ids.length === 1 ? byExt.get(ids[0]!) : undefined;
    if (child?.source === "codex" && startedDuring(child.started_at, e.called, e.returned)) edge(byId.get(Number(e.run_id))!, child, "spawn", "codex", "id da sessão Codex na saída de `codex exec`");
  }

  db.raw.exec("UPDATE run SET kind = 'main', role = NULL WHERE kind = 'bot'");
  // antes do Orca: o id do despacho é prova direta, e a pasta-mãe não pode dar um segundo criador
  const dispatched = deriveDispatch(db, byId, edge);
  markJudges(db, byId);
  // o que o Orca prova como criado, com ou sem aresta: a reconciliação lê daqui quando não o alcança
  const proven = orca ? deriveOrca(db, runs, orca, edge, spawned, dispatched) : [];
  db.raw.prepare("INSERT OR REPLACE INTO meta VALUES ('orca_proven', ?)").run(JSON.stringify(proven));

  // só depois de todas as provas de criação, as do Orca inclusive
  // mesma tarefa e horário dentro da sessão, sem prova de criação
  for (const child of runs) {
    if (child.source !== "codex" || isJudge(child) || !child.task_id || !child.started_at || spawned.has(child.id)) continue;
    for (const r of runs)
      if (r.source === "claude-code" && r.kind !== "subagent" && r.task_id === child.task_id && r.started_at && r.ended_at && r.started_at <= child.started_at && child.started_at <= r.ended_at)
        edge(r, child, "participated", "tarefa", `mesma tarefa ${child.task_id} no branch ou cwd, dentro do horário; criação não provada`, true);
  }

  // modo de cobrança: override por projeto, senão o observado; subagente herda o da sessão
  db.raw.exec("UPDATE run SET billing = coalesce(observed_billing, 'unknown')");
  db.raw.exec(`UPDATE run SET billing = coalesce((SELECT p.billing FROM run p WHERE p.external_id = run.parent_ext), 'unknown')
    WHERE kind = 'subagent' AND observed_billing IS NULL`);
  const override = db.raw.prepare("UPDATE run SET billing = ? WHERE project = ?");
  for (const [project, mode] of Object.entries(config.billing_override)) override.run(mode, redact(project)); // o projeto no banco é o redigido
}

type Link = (from: Run, to: Run, kind: "spawn" | "handoff" | "participated", origin: string, evidence: string, inferred?: boolean, gone?: boolean) => void;

function deriveOrca(db: Db, runs: Run[], orca: OrcaState, edge: Link, spawned: Set<number>, dispatched: Set<number>) {
  const at = new Map<string, Run[]>();
  for (const r of runs) {
    if (r.kind === "subagent" || r.source === "fabrica" || isJudge(r) || !r.cwd) continue;
    at.set(r.cwd, [...(at.get(r.cwd) ?? []), r]);
  }
  /**
   * A única execução da pasta ativa em `when` (início <= when <= fim + 60 s); nenhuma ou várias: não se atribui.
   * Worktree comum (não é pasta de bot) com uma só execução dispensa o horário: não há outra candidata.
   */
  const active = ({ path, bot }: OrcaState["worktrees"][number], when: string | null) => {
    const all = at.get(path) ?? [];
    if (!bot && all.length === 1) return all[0];
    const list = all.filter((r) => when && r.started_at && r.ended_at && r.started_at <= when && Date.parse(when) <= Date.parse(r.ended_at) + 60_000);
    return list.length === 1 ? list[0] : undefined;
  };

  const proven: { id: string; gone: boolean }[] = [];
  const bot = db.raw.prepare("UPDATE run SET kind = 'bot', role = ? WHERE id = ?");
  // o que existe hoje primeiro: a mesma aresta vista antes e agora não sai como removida
  const worktrees = [...orca.worktrees].sort((a, b) => Number(!!a.gone) - Number(!!b.gone));
  for (const w of worktrees) {
    if (w.bot) for (const r of at.get(w.path) ?? []) bot.run(w.bot, r.id);
    if (w.parent)
      for (const r of at.get(w.path) ?? []) {
        spawned.add(r.id);
        proven.push({ id: r.external_id, gone: !!w.gone });
      }
    const parent = w.parent ? worktrees.find((p) => p.id === w.parent) : undefined;
    if (!parent) continue;
    for (const child of at.get(w.path) ?? []) {
      if (dispatched.has(child.id)) continue;
      const from = active(parent, child.started_at);
      if (from) edge(from, child, "spawn", "orca", "parentWorktreeId em `orca worktree ps`", false, !!w.gone || !!parent.gone);
    }
  }

  const botWorktree = new Map([...worktrees].reverse().filter((w) => w.bot).map((w) => [w.bot!, w]));
  const goneChats = new Set(orca.goneChats);
  const byId = new Map(runs.map((r) => [r.id, r]));
  for (const e of db.raw.prepare("SELECT run_id, ts, body FROM event WHERE type = 'message' AND name = 'user' AND body LIKE '%From: ORCA_SESSION_ID:%'").all() as any[]) {
    const session = String(e.body).match(/^From: ORCA_SESSION_ID:\s*(\S+)/m)?.[1];
    const sender = session ? botWorktree.get(orca.chats[session] ?? "") : undefined;
    // handoff não é criação: vale a última execução do remetente começada antes da mensagem
    const from = sender ? [...(at.get(sender.path) ?? [])].filter((r) => r.started_at && e.ts && r.started_at <= e.ts).sort((a, b) => a.started_at!.localeCompare(b.started_at!)).at(-1) : undefined;
    const to = byId.get(Number(e.run_id));
    if (from && to && to.kind !== "subagent" && !isJudge(to)) edge(from, to, "handoff", "orca", "cabeçalho From: ORCA_SESSION_ID no prompt, casado com os chats do Orca", true, !!sender!.gone || goneChats.has(session!));
  }
  return proven;
}
