import { realpathSync } from "node:fs";
import { basename, join, relative, sep } from "node:path";
import type { Config } from "../config";
import { count, dirs, filesIn, instant, obj, sha, taskIdIn, text, type ParseCtx, type Row, type SourceAdapter } from "./types";

function files(config: Config): string[] {
  return config.factory_repos.flatMap((repo) => {
    const list = (dir: string, name: RegExp) => filesIn(join(repo, dir), repo, name);
    return [
      ...list("factory", /^runs\.jsonl$/),
      ...list("cvg/tasks", /^T-.*\.md$/),
      ...list("cvg/.taskspec/acceptance", /\.json$/),
      ...dirs(join(repo, "cvg/.taskspec/acceptance")).flatMap((d) => filesIn(d, repo, /\.json$/)),
      ...list("cvg/receipts", /\.json$/),
      ...list("cvg/docs/lessons", /\.md$/),
      ...list("docs/adr", /\.md$/),
    ].sort();
  });
}

function parseLine(content: string, ctx: ParseCtx): Row[] {
  // repositórios aninhados: o arquivo é do mais específico
  const repo = ctx.config.factory_repos.filter((r) => ctx.path.startsWith(r + sep)).sort((a, b) => b.length - a.length)[0];
  if (!repo) return [];
  const ref = relative(repo, ctx.path).split(sep).join("/");
  // o painel roda na própria raiz, às vezes numa cópia sem git (a prévia): o nome é o dele, não o da pasta
  const project = repo === process.cwd() ? "agent-observatory" : basename(realpathSync(repo));
  // um repositório (o primeiro configurado na primeira leitura) usa o id curto; os demais levam o repositório.
  // Gravado no banco: reordenar a configuração depois não funde nós de repositórios diferentes.
  ctx.db.raw.prepare("INSERT OR IGNORE INTO meta VALUES ('factory_home', ?)").run(sha(ctx.config.factory_repos[0]!));
  const home = (ctx.db.raw.prepare("SELECT value FROM meta WHERE key = 'factory_home'").get() as any).value;
  const scope = sha(repo) === home ? "" : `${project}-${sha(repo).slice(0, 8)}:`;
  const id = (task: string, role: "supervisor" | "executor" | "judge", attempt = "") => `fabrica:${scope}${task}:${role}${attempt}`;
  const run = (task: string, role: "supervisor" | "executor" | "judge", extra: Partial<Extract<Row, { kind: "run" }>> = {}, attempt = ""): Row => ({
    kind: "run",
    externalId: id(task, role, attempt),
    project,
    runKind: "fabrica_role",
    role,
    taskId: task,
    cwd: repo,
    inferred: false,
    ...extra,
  });
  const note = (task: string, type: string, name: string, body: string, at: string | null = null, where: string | number = ctx.line): Row => ({
    kind: "event",
    runExternalId: id(task, "supervisor"),
    type,
    name,
    body,
    at,
    key: `fabrica:${scope}${ref}:${where}:${task}`,
  });

  if (ref === "factory/runs.jsonl") {
    const r = obj(JSON.parse(content));
    const task = text(r.task_id) ?? text(r.task); // o medidor do folha.py grava `task`
    if (!task) return [{ kind: "ignored", reason: "execução sem task_id" }];
    const at = instant(r.ts);
    // cada linha é uma tentativa, identificada pelo conteúdo e não pela posição (sobrevive à rotação do arquivo).
    // A primeira vista da tarefa fica com o id curto, gravado no banco; as outras levam o hash.
    const attempt = sha(JSON.stringify([r.started_at, r.ts, r.agent_id, r.executor, r.judge, r.wo]));
    const claim = `factory_first:${sha(scope + task)}`;
    ctx.db.raw.prepare("INSERT OR IGNORE INTO meta VALUES (?, ?)").run(claim, attempt);
    const first = (ctx.db.raw.prepare("SELECT value FROM meta WHERE key = ?").get(claim) as any).value;
    const n = attempt === first ? "" : `:${attempt.slice(0, 8)}`;
    const seconds = [r.wall_s, r.duration_s].find((v) => typeof v === "number");
    const startedAt = instant(r.started_at) ?? (at && seconds !== undefined ? new Date(Date.parse(at) - seconds * 1000).toISOString() : null);
    const outcome = r.accepted === true ? "done" : r.verify === "fail" ? "failed" : null;
    // o que a v1 gravava como início: só serve para desfazê-lo na releitura do banco v1
    const v1StartedAt = at && typeof r.wall_s === "number" ? new Date(Date.parse(at) - r.wall_s * 1000).toISOString() : at;
    const span = { startedAt, v1StartedAt, endedAt: at, outcome } as const;
    const judge = text(r.judge);
    const evidence = `factory/runs.jsonl linha ${ctx.line}`;
    // o medidor declara os agentes desta tentativa: vão para supervisor, executor e juiz
    const agentes = Array.isArray(r.agentes) ? { declarado: r.agentes as unknown[] } : {};
    // `titulo` do medidor: o nome da folha na lista (texto humano, não o id)
    const titulo = { title: text(r.titulo) };
    const out: Row[] = [
      run(task, "supervisor", { ...span, name: "supervisor", ...titulo, ...agentes }),
      run(task, "executor", { ...span, name: text(r.executor) ?? "executor", ...titulo, ...agentes }, n),
      { kind: "edge", from: id(task, "supervisor"), to: id(task, "executor", n), edge: "spawn", evidence, inferred: false },
    ];
    if (judge) {
      out.push(run(task, "judge", { ...span, name: judge, ...titulo, ...agentes }, n));
      out.push({
        kind: "judgment",
        runExternalId: id(task, "judge", n),
        verdict: text(r.verify) ?? null,
        passes: count(r.passes),
        judgeType: text(r.judge_type) ?? null,
        judgeTemperature: Number.isFinite(r.judge_temperature) ? r.judge_temperature : null,
      });
      out.push({ kind: "edge", from: id(task, "executor", n), to: id(task, "judge", n), edge: "participated", evidence, inferred: false });
    }
    const verify = text(r.verify);
    if (verify)
      out.push({ kind: "decision", runExternalId: id(task, judge ? "judge" : "executor", n), who: judge ?? "gate", what: verify, why: text(r.notes) ?? null, evidenceRef: ref, at, taskId: task });
    const gate = Object.fromEntries(["state", "verify", "passes", "lane", "eval_score", "accepted", "notes"].map((k) => [k, r[k]]));
    out.push(note(task, "gate", "run", JSON.stringify(gate), at, sha(content)));
    // quem lançou os executores (folha registro-liga): sem supervisor ou sem executor, nada liga
    // o mesmo evento leva o `agentes` da folha: o supervisor leva o especialista por ele, mesmo sem executor
    const executores = Array.isArray(r.executores) ? r.executores : [];
    const declara = Array.isArray(r.agentes) ? r.agentes : [];
    if (r.supervisor_sessao && (executores.length || declara.length))
      out.push(note(task, "registro", "registro", JSON.stringify({ supervisor_sessao: r.supervisor_sessao, executores, agentes: declara }), at, `registro:${sha(content)}`));
    return out;
  }

  // lançar = arquivo pela metade ou inválido: a ingestão mantém a versão anterior
  const need = (ok: unknown) => {
    if (!ok) throw new Error("conteúdo incompleto");
  };
  need(content.trim());

  if (ref.startsWith("cvg/tasks/")) {
    const parts = content.split(/^---$/m);
    need(parts.length >= 3);
    const front = parts[1]!;
    const field = (key: string) => {
      const v = front.match(new RegExp(`^${key}:[ \\t]*(.*)$`, "m"))?.[1]?.trim().replace(/^(["'])(.*)\1$/, "$2");
      return v && v !== "(none)" && v !== "null" ? v : undefined;
    };
    const task = field("id") ?? basename(ref, ".md");
    const out: Row[] = [run(task, "supervisor", { title: field("title") })];
    const who = field("signed_off_by");
    const at = instant(field("signed_off_at"));
    const line = content.split("\n").findIndex((l) => l.startsWith("signed_off_at:")) + 1;
    if (who && at) out.push({ kind: "decision", runExternalId: id(task, "supervisor"), who, what: "signed_off", why: null, evidenceRef: ref, at, taskId: task, line });
    return out;
  }

  if (ref.startsWith("cvg/.taskspec/acceptance/")) {
    const j = obj(JSON.parse(content));
    const task = text(j.task_id) ?? taskIdIn(ref);
    const who = text(j.accepted_by);
    const at = instant(j.accepted_at);
    if (j.accepted === false) return [];
    need(task && who && at);
    const line = content.split("\n").findIndex((l) => l.includes('"accepted_at"')) + 1;
    return [run(task!, "supervisor"), { kind: "decision", runExternalId: id(task!, "supervisor"), who: who!, what: "accepted", why: null, evidenceRef: ref, at, taskId: task!, line }];
  }

  if (ref.endsWith(".json")) JSON.parse(content);
  // recibos, lições e ADRs: texto ligado à tarefa que citam. Sem tarefa não há execução onde mostrar (v1).
  const task = taskIdIn(basename(ref)) ?? taskIdIn(content);
  if (!task) return [];
  const type = ref.startsWith("cvg/receipts/") ? "gate" : "context";
  return [run(task, "supervisor"), note(task, type, ref, content)];
}

export const fabrica: SourceAdapter = { id: "fabrica", files, parseLine, whole: (path) => !path.endsWith(".jsonl") };
