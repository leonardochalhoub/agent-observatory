// Casa cada registro do ledger (juiz ou executor) com a sessão Codex/Claude que o executou.
// Na dúvida não casa: número de outra sessão é pior que "não registrado".
import { basename, dirname, resolve } from "node:path";

export interface Claim {
  id: number;
  engine: string;
  taskId: string | null;
  repo: string | null;
  startedAt: string | null;
  endedAt: string | null;
}
export interface Candidate {
  id: number;
  source: string;
  taskId: string | null;
  cwd: string | null;
  startedAt: string | null;
  endedAt: string | null;
}
export type Match = { sessionId: number; inferred: boolean } | { reason: string };

/** folga entre o relógio do ledger e o da sessão */
const SLACK = 60_000;

const sourceOf = (engine: string) => (/codex/i.test(engine) ? "codex" : /claude|sonnet|opus|haiku/i.test(engine) ? "claude-code" : null);

/** task_id igual, com ou sem o sufixo numérico que o `cvg loop` põe no branch */
const sameTask = (session: string | null, task: string | null) => !!session && !!task && (session === task || (session.startsWith(`${task}-`) && /^\d+$/.test(session.slice(task.length + 1))));

/** compara caminhos normalizados: barra final, `.` e `..` não mudam a pasta */
function inRepo(cwd: string | null, repo: string | null) {
  if (!cwd || !repo) return false;
  const [at, root] = [resolve(cwd), resolve(repo)];
  return at === root || at.startsWith(`${root}/`) || at.startsWith(`${dirname(root)}/orca/workspaces/${basename(root)}/`);
}

function match(c: Claim, sessions: Candidate[]): Match {
  const source = sourceOf(c.engine);
  if (!source) return { reason: "sessões deste motor não são lidas" };
  if (!c.startedAt || !c.endedAt) return { reason: "registro sem início ou fim" };
  const from = Date.parse(c.startedAt) - SLACK;
  const to = Date.parse(c.endedAt) + SLACK;
  const near = sessions.filter(
    (s) =>
      s.source === source && !!s.startedAt && !!s.endedAt && Date.parse(s.startedAt) >= from && Date.parse(s.endedAt) <= to &&
      (sameTask(s.taskId, c.taskId) || (!s.taskId && inRepo(s.cwd, c.repo))),
  );
  const direct = near.filter((s) => sameTask(s.taskId, c.taskId));
  const best = direct.length ? direct : near;
  if (!best.length) return { reason: "nenhuma sessão do motor no diretório e na janela" };
  if (best.length > 1) return { reason: "mais de uma sessão possível na janela" };
  return { sessionId: best[0]!.id, inferred: !direct.length };
}

export function matchSessions(claims: Claim[], sessions: Candidate[]): Map<number, Match> {
  const out = new Map(claims.map((c) => [c.id, match(c, sessions)]));
  const uses = new Map<number, number>();
  for (const m of out.values()) if ("sessionId" in m) uses.set(m.sessionId, (uses.get(m.sessionId) ?? 0) + 1);
  for (const [id, m] of out) if ("sessionId" in m && uses.get(m.sessionId)! > 1) out.set(id, { reason: "sessão disputada por outro registro" });
  return out;
}
