import { readFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import type { Config } from "../config";
import { count, dirs, filesIn, inside, instant, obj, sha, taskIdIn, text, type ParseCtx, type Row, type SourceAdapter } from "./types";

export const KNOWN = new Set(
  ("user assistant system attachment summary progress data-flow-records data-flow-incomplete api-request api-request-blob api-request-route " +
    "api-request-shape session-owner atis-latch last-prompt ai-title custom-title agent-name agent-setting agent-color mode permission-mode " +
    "queue-operation pr-link frame-link tag tools-used file-history-snapshot file-history-delta cost-state bridge-session derived-from " +
    "artifact-autoreact-ledger artifact-comment-monitor worktree-state").split(" "),
);

function files(config: Config): string[] {
  const root = config.claude_projects;
  const main: string[] = [];
  const sub: string[] = [];
  for (const project of dirs(root)) {
    main.push(...filesIn(project, root, /\.jsonl$/));
    for (const session of dirs(project))
      for (const d of dirs(session)) if (basename(d) === "subagents") sub.push(...filesIn(d, root, /^agent-.*\.jsonl$/));
  }
  // principais primeiro: a chamada repetida fica com quem apareceu primeiro
  return [...main.sort(), ...sub.sort()];
}

function where(path: string) {
  const isSub = basename(dirname(path)) === "subagents";
  const session = isSub ? dirname(dirname(path)) : path;
  return {
    externalId: basename(path, ".jsonl"),
    project: basename(dirname(session)),
    parent: isSub ? basename(session) : undefined,
  };
}

/** Só os blocos de texto; imagem e documento viram registro de existência. */
function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((b) => (obj(b).type === "text" ? (text(obj(b).text) ?? "") : obj(b).type === "image" ? "[imagem omitida]" : obj(b).type === "document" ? "[documento omitido]" : ""))
    .filter(Boolean)
    .join("\n");
}

function tokens(u: Record<string, any>) {
  const detail = u.cache_creation;
  let short: number | null;
  let long: number | null;
  if (detail && typeof detail === "object") {
    short = count(detail.ephemeral_5m_input_tokens);
    long = count(detail.ephemeral_1h_input_tokens);
  } else {
    short = count(u.cache_creation_input_tokens);
    long = short === null ? null : 0;
  }
  return {
    input: count(u.input_tokens),
    output: count(u.output_tokens),
    cacheWriteShort: short,
    cacheWriteLong: long,
    cacheRead: count(u.cache_read_input_tokens),
    reasoning: count(obj(u.output_tokens_details).thinking_tokens),
  };
}

function parseLine(line: string, ctx: ParseCtx): Row[] {
  const parsed: unknown = JSON.parse(line);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return [{ kind: "ignored", reason: "registro não é um objeto" }];
  const r = parsed as Record<string, any>;
  const at = typeof r.type === "string" && KNOWN.has(r.type) ? instant(r.timestamp) : null;
  const { externalId, project, parent } = where(ctx.path);
  const run: Extract<Row, { kind: "run" }> = {
    kind: "run",
    externalId,
    project,
    startedAt: at,
    endedAt: at,
    runKind: parent ? "subagent" : "main",
    parentExternalId: parent,
    cwd: text(r.cwd),
    branch: text(r.gitBranch),
    taskId: taskIdIn(text(r.gitBranch)) ?? taskIdIn(text(r.cwd)),
  };
  const out: Row[] = [run];
  if (!KNOWN.has(r.type)) return [...out, { kind: "ignored", reason: "tipo desconhecido" }];

  const uid = text(r.uuid) ?? sha(line);
  const event = (i: number | string, type: string, name: string | null, body: string, extra: { ref?: string; error?: boolean; callId?: string } = {}) => {
    if (body) out.push({ kind: "event", runExternalId: externalId, type, name, body, at, key: `claude-code:${uid}:${i}`, ...extra });
  };
  const message = obj(r.message);

  switch (r.type) {
    case "api-request-route": {
      const c = String(r.credential ?? "");
      if (c === "login") run.billing = "subscription";
      else if (/api.?key/i.test(c)) run.billing = "api";
      break;
    }
    case "ai-title":
      run.title = text(r.aiTitle);
      break;
    case "custom-title":
      run.name = text(r.customTitle);
      break;
    case "cost-state": {
      for (const [model, v] of Object.entries(obj(r.modelUsage))) {
        const u = obj(v);
        out.push({
          kind: "cost",
          runExternalId: externalId,
          model,
          costUsd: typeof u.costUSD === "number" ? u.costUSD : null,
          input: count(u.inputTokens),
          output: count(u.outputTokens),
          cacheWrite: count(u.cacheCreationInputTokens),
          cacheRead: count(u.cacheReadInputTokens),
        });
      }
      break;
    }
    // o contexto se repete a cada requisição: a chave pelo conteúdo guarda uma cópia só
    case "api-request-shape": {
      const system = textOf(obj(r.shape).system);
      if (system) out.push({ kind: "event", runExternalId: externalId, type: "context", name: "system", body: system, at, key: `claude-code:ctx:${externalId}:${sha(system)}` });
      break;
    }
    case "api-request-blob": {
      const body = textOf(obj(r.message).content);
      if (body) out.push({ kind: "event", runExternalId: externalId, type: "context", name: "blob", body, at, key: `claude-code:ctx:${externalId}:${sha(body)}` });
      break;
    }
    case "user": {
      run.outcome = null;
      const blocks = typeof message.content === "string" ? [{ type: "text", text: message.content }] : Array.isArray(message.content) ? message.content : [];
      const rest = blocks.filter((b: any) => obj(b).type !== "tool_result");
      event("m", "message", "user", textOf(rest));
      blocks.forEach((raw: unknown, i: number) => {
        const b = obj(raw);
        if (b.type === "tool_result")
          event(i, "tool_result", null, textOf(b.content) || "(sem texto)", { ref: text(b.tool_use_id), error: b.is_error === true });
      });
      break;
    }
    case "assistant": {
      run.outcome = message.stop_reason === "end_turn" ? "done" : null;
      const id = text(message.id);
      (Array.isArray(message.content) ? message.content : []).forEach((raw: unknown, i: number) => {
        const b = obj(raw);
        // um message.id vem em várias linhas, cada uma com o seu uuid e um bloco
        if (b.type === "text") event(i, "message", "assistant", text(b.text) ?? "", { callId: id });
        else if (b.type === "thinking") event(i, "message", "thinking", text(b.thinking) ?? "", { callId: id });
        else if (b.type === "tool_use") event(i, "tool_call", text(b.name) ?? "?", JSON.stringify(b.input ?? {}), { ref: text(b.id), callId: id });
      });
      const model = text(message.model) ?? null;
      const u = message.usage;
      // mensagem com modelo e sem usage é uma chamada sem dado, não uma chamada que não houve
      if (id && model !== "<synthetic>" && (model || (u && typeof u === "object")))
        out.push({ kind: "usage", runExternalId: externalId, callId: id, provider: "anthropic", model, at, tokens: tokens(obj(u)), speed: text(obj(u).speed), geo: text(obj(u).inference_geo), effort: text(r.effort) });
      break;
    }
  }
  return out;
}

function sidecar(path: string, config: Config): Row[] {
  const { externalId, parent } = where(path);
  const meta = path.replace(/\.jsonl$/, ".meta.json");
  if (!parent || !inside(meta, config.claude_projects)) return [];
  try {
    const m = obj(JSON.parse(readFileSync(meta, "utf8")));
    return [{ kind: "run", externalId, toolUseId: text(m.toolUseId), role: text(m.agentType), title: text(m.description) }];
  } catch {
    return [];
  }
}

export const claudeCode: SourceAdapter = { id: "claude-code", files, parseLine, sidecar };
