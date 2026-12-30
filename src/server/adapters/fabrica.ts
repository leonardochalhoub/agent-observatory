import { existsSync, realpathSync } from "node:fs";
import { basename, join, relative, sep } from "node:path";
import type { Config } from "../config";
import { redact } from "../redact";
import { count, dirs, filesIn, instant, obj, sha, taskIdIn, text, type ParseCtx, type Row, type SourceAdapter } from "./types";

/** Nome do projeto de um repositório. O painel roda na própria raiz, às vezes numa cópia sem git (a prévia): o nome é o dele, não o da pasta. */
export const nomeDoProjeto = (repo: string): string => (repo === process.cwd() ? "agent-observatory" : basename(realpathSync(repo)));

/** `factory/runs.jsonl` de uma pasta, se existir e ficar dentro dela (a guarda é a de `filesIn`). */
export const registroDaPasta = (pasta: string): string | null => filesIn(join(pasta, "factory"), pasta, /^runs\.jsonl$/)[0] ?? null;

/** Campos do registro que vão ao corpo JSON do evento `gate`; `corrige`, `desfaz` e `started_at` são os da correção e do alvo (correcao.ts). */
const CAMPOS_DO_GATE = ["state", "verify", "passes", "lane", "eval_score", "accepted", "notes", "corrige", "desfaz", "started_at"] as const;
/** O corpo JSON do evento `gate` de uma linha do registro; campo que a linha não traz não aparece. */
const corpoDoGate = (r: Record<string, unknown>): string => JSON.stringify(Object.fromEntries(CAMPOS_DO_GATE.map((k) => [k, r[k]])));

/** Os arquivos que a leitura da Factory acompanha: registros, specs, aceites, recibos, lições e ADRs dos repositórios e os registros dos worktrees. */
function files(config: Config): string[] {
  const dosRepos = config.factory_repos.flatMap((repo) => {
    /** Os arquivos da pasta do repositório cujo nome casa com o padrão. */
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
  // só o registro dos worktrees (achados pela ingestão): o repositório dele é o `repo` do livro
  return [...dosRepos, ...(config.livros ?? []).map((l) => l.arquivo)];
}

/** Converte uma linha do registro, ou um arquivo inteiro, em linhas do banco; arquivo de repositório desconhecido ou sem tarefa não dá nada. */
function parseLine(content: string, ctx: ParseCtx): Row[] {
  // registro de um worktree: o repositório é o que ele representa, e o caminho do arquivo não diz nada sobre ele
  const livro = ctx.config.livros?.find((l) => l.arquivo === ctx.path);
  // repositórios aninhados: o arquivo é do mais específico
  const repo = livro?.repo ?? ctx.config.factory_repos.filter((r) => ctx.path.startsWith(r + sep)).sort((a, b) => b.length - a.length)[0];
  if (!repo) return [];
  const ref = livro ? "factory/runs.jsonl" : relative(repo, ctx.path).split(sep).join("/");
  const project = nomeDoProjeto(repo);
  // um repositório (o primeiro configurado na primeira leitura) usa o id curto; os demais levam o repositório.
  // Gravado no banco: reordenar a configuração depois não funde nós de repositórios diferentes.
  ctx.db.raw.prepare("INSERT OR IGNORE INTO meta VALUES ('factory_home', ?)").run(sha(ctx.config.factory_repos[0] ?? repo));
  const home = (ctx.db.raw.prepare("SELECT value FROM meta WHERE key = 'factory_home'").get() as any).value;
  const scope = sha(repo) === home ? "" : `${project}-${sha(repo).slice(0, 8)}:`;
  /** Id externo da execução da Factory, com o repositório quando não é o primeiro. */
  const id = (task: string, role: "supervisor" | "executor" | "judge", attempt = "") => `fabrica:${scope}${task}:${role}${attempt}`;
  /** Linha de execução da tarefa no papel dado. */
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
  /** Evento de texto ligado ao supervisor da tarefa. */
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
    // a hora do fim: `ts`; sem ele, `ended_at` (o folha.py grava assim desde 15/12)
    const at = instant(r.ts) ?? instant(r.ended_at);
    // a linha que outro arquivo (um worktree) já trouxe não é novidade: sai sem tocar em execução nenhuma.
    // Só fica se ainda falta a hora que esta linha traz (linha da versão 6), e aí é a ingestão do próprio arquivo que a completa.
    const lida = ctx.db.raw
      .prepare("SELECT src_path, ts FROM event WHERE key = ?")
      .get(redact(`fabrica:${scope}${ref}:${sha(content)}:${task}`)) as { src_path: string; ts: string | null } | undefined;
    if (lida && lida.src_path !== redact(ctx.path) && existsSync(lida.src_path) && (lida.ts !== null || at === null)) return [];
    // correção (`corrige`): não é folha, tentativa nem etapa, e não cria execução. Vira só o evento do supervisor da folha,
    // e os leitores o aplicam ao alvo (correcao.ts). Sem alvo, o evento fica sem efeito nos leitores.
    if (r.corrige !== undefined && r.corrige !== null) return [note(task, "gate", "run", corpoDoGate(r), at, sha(content))];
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
    // o veredito é do repositório, não do worktree que o trouxe: a mesma linha em dois worktrees é um veredito só
    const origem = join(repo, "factory", "runs.jsonl");
    if (verify)
      out.push({ kind: "decision", runExternalId: id(task, judge ? "judge" : "executor", n), who: judge ?? "gate", what: verify, why: text(r.notes) ?? null, evidenceRef: ref, at, taskId: task, origem });
    out.push(note(task, "gate", "run", corpoDoGate(r), at, sha(content)));
    // quem lançou os executores (folha registro-liga): sem supervisor ou sem executor, nada liga
    // o mesmo evento leva o `agentes` da folha: o supervisor leva o especialista por ele, mesmo sem executor
    const executores = Array.isArray(r.executores) ? r.executores : [];
    const declara = Array.isArray(r.agentes) ? r.agentes : [];
    if (r.supervisor_sessao && (executores.length || declara.length))
      out.push(note(task, "registro", "registro", JSON.stringify({ supervisor_sessao: r.supervisor_sessao, executores, agentes: declara }), at, `registro:${sha(content)}`));
    return out;
  }

  // lançar = arquivo pela metade ou inválido: a ingestão mantém a versão anterior
  /** Lança erro de conteúdo incompleto, para a ingestão manter a versão anterior. */
  const need = (ok: unknown) => {
    if (!ok) throw new Error("conteúdo incompleto");
  };
  need(content.trim());

  if (ref.startsWith("cvg/tasks/")) {
    const parts = content.split(/^---$/m);
    need(parts.length >= 3);
    const front = parts[1]!;
    /** O campo do cabeçalho da spec, sem aspas; `undefined` se vazio, `(none)` ou `null`. */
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

export const fabrica: SourceAdapter = { id: "fabrica", files, parseLine, whole: /** Diz se o arquivo se lê inteiro, e não linha a linha (todo o que não é `.jsonl`). */ (path) => !path.endsWith(".jsonl") };
