import { execFile } from "node:child_process";
import type { Db } from "../db";

const MAX_TENTATIVAS_POR_CICLO = 4;
const META_KEY = "orca_worker_show_proofs";
const falhas = new WeakMap<Db, Map<string, number>>();
const tentativas = new WeakMap<Db, Map<string, number>>();

interface Identidade {
  sessionId: string;
  taskId: string;
  dispatchId: string;
  runId: string;
}

export interface ProvaWorkerShow {
  childRunId: number;
  parentRunId: number;
  childDispatchId: string;
  parentDispatchId: string;
  childSessionId: string;
  parentSessionId: string;
  runId: string;
}

interface Candidato {
  childRunId: number;
  childDispatchId: string;
  childSessionId: string;
  childTaskId: string;
  parentSessionId: string;
  parentRunId: number;
  parentDispatchId: string;
  parentTaskId: string;
}

/** Resultado do worker-show com despacho e worker, ou `null` se o texto não for essa resposta. */
function objeto(texto: string): any | null {
  try {
    const valor = JSON.parse(texto);
    return valor?.ok === true && valor?.result?.dispatch && valor?.result?.worker ? valor.result : null;
  } catch {
    return null;
  }
}

/** Diz se o worker criou o terminal daquela sessão. */
function efeitoTerminal(result: any, sessionId: string): boolean {
  return Array.isArray(result?.worker?.effects) && result.worker.effects.some((e: any) =>
    e?.kind === "terminal" && e?.action === "created" && typeof e?.id === "string" && e.id.length > 0 && e?.sessionId === sessionId,
  );
}

/** Valida apenas os IDs da resposta oficial e os efeitos terminais que identificam as duas sessões. */
export function validarWorkerShow(childOutput: string, parentOutput: string, child: Identidade, parent: Identidade) {
  const c = objeto(childOutput);
  const p = objeto(parentOutput);
  if (!c || !p) return null;
  const cd = c.dispatch;
  const pd = p.dispatch;
  if (
    cd.id !== child.dispatchId || cd.taskId !== child.taskId || cd.runId !== child.runId || cd.creatorDispatchId !== parent.dispatchId ||
    c.worker.dispatchId !== child.dispatchId || !efeitoTerminal(c, child.sessionId) ||
    pd.id !== parent.dispatchId || pd.taskId !== parent.taskId || pd.runId !== parent.runId || pd.runId !== cd.runId ||
    p.worker.dispatchId !== parent.dispatchId || !efeitoTerminal(p, parent.sessionId) ||
    c.terminalResource?.originDispatchId !== child.dispatchId || p.terminalResource?.originDispatchId !== parent.dispatchId
  ) return null;
  return { parentSessionId: parent.sessionId, parentDispatchId: parent.dispatchId, runId: cd.runId as string };
}

/** Roda o worker-show de um despacho pela CLI, com limite de 1,5 s; rejeita em falha. */
const consultarWorkerShow = (bin: string, dispatchId: string) => new Promise<string>((resolve, reject) => {
  execFile(bin, ["orchestration", "worker-show", "--dispatch", dispatchId, "--json", "--full"], { timeout: 1_500, maxBuffer: 1_000_000 }, (error, stdout) => error ? reject(error) : resolve(stdout));
});

/** Ids de despacho, sessão, coordenador e tarefa do preâmbulo do Orca, ou `null` se não for um. */
function preamble(body: string) {
  const prefix = body.split("=== TASK ===")[0] ?? "";
  if (!/^(You are working inside Orca|Please carry out this task from my Orca coordinator)/.test(prefix)) return null;
  const dispatchId = prefix.match(/--dispatch-id (ctx_[0-9a-f]+)/)?.[1];
  const ownSessionId = prefix.match(/^Your Orca Session ID is: orca_session_id:([0-9A-Za-z-]+)/im)?.[1];
  const coordinatorSessionId = prefix.match(/^Your coordinator's Orca session ID is: orca_session_id:([0-9A-Za-z-]+)/im)?.[1];
  const taskId = prefix.match(/^Your task ID is: (\S+)/im)?.[1];
  return dispatchId && ownSessionId && taskId ? { dispatchId, ownSessionId, coordinatorSessionId, taskId } : null;
}

/** Pares de sessões Codex pai e worker provados pelos preâmbulos, sem ambiguidade; juiz como pai fica fora. */
function candidatos(db: Db): Candidato[] {
  const rows = db.raw.prepare(`SELECT e.run_id, e.body FROM run r JOIN event e ON e.id =
      (SELECT e0.id FROM event e0 WHERE e0.run_id = r.id AND e0.type = 'message' AND e0.name = 'user'
        AND NOT (e0.body LIKE '<environment_context>%' OR e0.body LIKE '<user_instructions>%' OR e0.body LIKE '# AGENTS.md instructions%')
        ORDER BY coalesce(e0.ts, ''), e0.id LIMIT 1)
    WHERE r.source = 'codex' ORDER BY r.id`).all() as { run_id: number; body: string }[];
  const porSessao = new Map<string, { runId: number; dispatchId: string; taskId: string }[]>();
  const porDispatch = new Map<string, number>();
  const trabalhadores: { runId: number; parsed: NonNullable<ReturnType<typeof preamble>> }[] = [];
  for (const row of rows) {
    const parsed = preamble(row.body);
    if (!parsed) continue;
    const sessionRuns = porSessao.get(parsed.ownSessionId) ?? [];
    sessionRuns.push({ runId: Number(row.run_id), dispatchId: parsed.dispatchId, taskId: parsed.taskId });
    porSessao.set(parsed.ownSessionId, sessionRuns);
    porDispatch.set(parsed.dispatchId, (porDispatch.get(parsed.dispatchId) ?? 0) + 1);
    if (parsed.coordinatorSessionId && /^Papel:\s*worker(?:\s|$)/m.test(row.body.split("=== TASK ===")[1] ?? "")) trabalhadores.push({ runId: Number(row.run_id), parsed: parsed as NonNullable<ReturnType<typeof preamble>> });
  }
  return trabalhadores.flatMap(({ runId, parsed }) => {
    const parentSessionId = parsed.coordinatorSessionId;
    if (!parentSessionId) return [];
    const parents = porSessao.get(parentSessionId) ?? [];
    const childOccurrences = porSessao.get(parsed.ownSessionId) ?? [];
    const parent = parents.length === 1 ? parents[0] : undefined;
    if (!parent || childOccurrences.length !== 1 || porDispatch.get(parsed.dispatchId) !== 1 || porDispatch.get(parent.dispatchId) !== 1) return [];
    // A evidência pai vem da sessão Orca declarada pelo worker e do preâmbulo próprio do pai.
    if (/^Papel:\s*juiz(?:\s|$)/m.test(rows.find((r) => Number(r.run_id) === parent.runId)?.body.split("=== TASK ===")[1] ?? "")) return [];
    return [{ childRunId: runId, childDispatchId: parsed.dispatchId, childSessionId: parsed.ownSessionId, childTaskId: parsed.taskId, parentSessionId, parentRunId: parent.runId, parentDispatchId: parent.dispatchId, parentTaskId: parent.taskId }];
  });
}

/** Provas gravadas na tabela meta; lista vazia se não houver ou não lerem. */
function cached(db: Db): ProvaWorkerShow[] {
  const raw = db.raw.prepare("SELECT value FROM meta WHERE key = ?").get(META_KEY) as { value: string } | undefined;
  try { return raw ? JSON.parse(raw.value) as ProvaWorkerShow[] : []; } catch { return []; }
}

/** Consulta quantidade limitada de provas oficiais fora da transação; persiste só IDs e reutiliza provas anteriores. */
export async function sincronizarWorkerShow(db: Db, bin: string | null | undefined): Promise<boolean> {
  if (!bin) return false;
  const atual = candidatos(db);
  const anteriores = cached(db);
  const validas = new Map(anteriores.map((proof) => [proof.childDispatchId, proof]));
  const cooldown = falhas.get(db) ?? new Map<string, number>();
  falhas.set(db, cooldown);
  const lastAttempt = tentativas.get(db) ?? new Map<string, number>();
  tentativas.set(db, lastAttempt);
  const liveIds = new Set(atual.map((c) => `${bin}\0${c.childDispatchId}`));
  for (const key of cooldown.keys()) if (!liveIds.has(key)) cooldown.delete(key);
  for (const key of lastAttempt.keys()) if (!liveIds.has(key)) lastAttempt.delete(key);
  const pending = atual.filter((c) => {
    const p = validas.get(c.childDispatchId);
    const cachedMatches = p && p.childRunId === c.childRunId && p.parentRunId === c.parentRunId && p.childSessionId === c.childSessionId && p.parentSessionId === c.parentSessionId && p.parentDispatchId === c.parentDispatchId;
    return !cachedMatches && (cooldown.get(`${bin}\0${c.childDispatchId}`) ?? 0) <= Date.now();
  }).sort((a, b) => (lastAttempt.get(`${bin}\0${a.childDispatchId}`) ?? 0) - (lastAttempt.get(`${bin}\0${b.childDispatchId}`) ?? 0))
    .slice(0, MAX_TENTATIVAS_POR_CICLO);
  await Promise.all(pending.map(async (c) => {
    const key = `${bin}\0${c.childDispatchId}`;
    lastAttempt.set(key, Date.now());
    try {
      const [childOutput, parentOutput] = await Promise.all([consultarWorkerShow(bin, c.childDispatchId), consultarWorkerShow(bin, c.parentDispatchId)]);
      const runId = objeto(childOutput)?.dispatch?.runId;
      if (typeof runId !== "string" || !runId) throw new Error("worker-show sem runId");
      const result = validarWorkerShow(childOutput, parentOutput,
        { sessionId: c.childSessionId, taskId: c.childTaskId, dispatchId: c.childDispatchId, runId },
        { sessionId: c.parentSessionId, taskId: c.parentTaskId, dispatchId: c.parentDispatchId, runId });
      if (!result) throw new Error("worker-show não comprovou as identidades");
      validas.set(c.childDispatchId, { childRunId: c.childRunId, parentRunId: c.parentRunId, childDispatchId: c.childDispatchId, parentDispatchId: result.parentDispatchId, childSessionId: c.childSessionId, parentSessionId: result.parentSessionId, runId: result.runId });
      cooldown.delete(key);
    } catch {
      cooldown.set(key, Date.now() + 30_000);
    }
  }));
  const live = new Map(atual.map((c) => [c.childDispatchId, c]));
  const proofs = [...validas.values()].filter((p) => {
    const c = live.get(p.childDispatchId);
    return c && c.childRunId === p.childRunId && c.parentRunId === p.parentRunId && c.childSessionId === p.childSessionId && c.parentSessionId === p.parentSessionId && c.parentDispatchId === p.parentDispatchId;
  });
  const serialized = JSON.stringify(proofs);
  if (JSON.stringify(anteriores) === serialized) return false;
  db.raw.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)").run(META_KEY, serialized);
  return true;
}

/** Provas de worker-show já gravadas no banco. */
export function provasWorkerShow(db: Db): ProvaWorkerShow[] { return cached(db); }
