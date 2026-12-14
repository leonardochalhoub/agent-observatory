import { basename } from "node:path";
import type { Config } from "../config";
import type { Tokens } from "../types";
import { count, dirs, filesIn, instant, obj, sha, taskIdIn, text, type ParseCtx, type Row, type SourceAdapter } from "./types";

export const KNOWN = new Set(["session_meta", "turn_context", "response_item", "event_msg", "token_usage_record", "world_state", "compacted", "inter_agent_communication", "inter_agent_communication_metadata"]);

function files(config: Config): string[] {
  const walk = (dir: string, root: string): string[] => [...filesIn(dir, root, /\.jsonl$/), ...dirs(dir).flatMap((d) => walk(d, root))];
  return config.codex_roots.flatMap((root) => walk(root, root).sort());
}

/** Categorias disjuntas; incoerente, negativo ou incompleto: null. */
function tokens(raw: unknown): Tokens | null {
  const u = obj(raw);
  const [input, cached, write, output, total] = ["input_tokens", "cached_input_tokens", "cache_write_input_tokens", "output_tokens", "total_tokens"].map((k) => count(u[k]));
  if (input == null || cached == null || write == null || output == null || total == null) return null;
  const fresh = input - cached - write;
  if (fresh < 0 || input + output !== total) return null;
  return { input: fresh, output, cacheWriteShort: write, cacheWriteLong: 0, cacheRead: cached, reasoning: count(u.reasoning_output_tokens) };
}

const NONE: Tokens = { input: null, output: null, cacheWriteShort: null, cacheWriteLong: null, cacheRead: null, reasoning: null };

/** Texto de content/output: string ou lista de blocos com `text`. */
const textOf = (v: unknown): string =>
  typeof v === "string"
    ? v
    : Array.isArray(v)
      ? v.map((b) => text(obj(b).text) ?? (/image/.test(String(obj(b).type)) ? "[imagem omitida]" : "")).filter(Boolean).join("\n")
      : (text(obj(v).content) ?? "");

function parseLine(line: string, ctx: ParseCtx): Row[] {
  const parsed: unknown = JSON.parse(line);
  const r = obj(parsed);
  if (!KNOWN.has(r.type)) return [{ kind: "ignored", reason: "tipo desconhecido" }];
  const p = obj(r.payload);
  const at = instant(r.timestamp);
  const s = ctx.state;
  if (r.type === "session_meta" && !s.id) {
    // rollout sem session_id traz só o id da thread
    s.id = text(p.session_id) ?? text(p.id);
    s.cwd = text(p.cwd);
    s.branch = text(obj(p.git).branch);
    s.parent = text(p.parent_thread_id);
  }
  if (!s.id) return [];
  const id: string = s.id;
  const run: Extract<Row, { kind: "run" }> = {
    kind: "run",
    externalId: id,
    project: basename(String(s.cwd ?? "")),
    startedAt: at,
    endedAt: at,
    cwd: s.cwd,
    branch: s.branch,
    taskId: taskIdIn(s.branch) ?? taskIdIn(s.cwd),
    parentExternalId: s.parent,
  };
  const out: Row[] = [run];
  const uid = sha(id + line);
  const event = (type: string, name: string | null, body: string, ref?: string) => {
    if (body) out.push({ kind: "event", runExternalId: id, type, name, body, at, ref, key: `codex:${uid}` });
  };
  /** bloco do assistente: espera o response_id do próximo uso */
  const produced = (...args: Parameters<typeof event>) => {
    const before = out.length;
    event(...args);
    // sem teto: cortar perderia o call_id dos blocos antigos quando o registro de uso atrasa
    if (out.length > before) s.pending = [...(s.pending ?? []), `codex:${uid}`];
  };
  const usage = (callId: string, model: string | null, t: Tokens | null) => {
    out.push({ kind: "usage", runExternalId: id, callId, provider: "openai", model, at, tokens: t ?? NONE, effort: s.effort });
    if (!t) out.push({ kind: "issue", reason: "uso ausente, negativo ou com total incoerente" });
  };

  if (r.type === "session_meta") {
    event("context", "base_instructions", text(obj(p.base_instructions).text) ?? "");
  } else if (r.type === "turn_context") {
    s.model = text(p.model) ?? s.model;
    s.effort = text(p.effort);
  } else if (r.type === "token_usage_record") {
    const responseId = text(p.response_id);
    // os blocos pendentes eram desta chamada sem id: não passam para a próxima
    if (!responseId) delete s.pending;
    if (!responseId) return [...out, { kind: "issue", reason: "registro de uso sem response_id" }];
    // o registro por chamada manda: o fallback já gravado deste arquivo sai
    if (!s.hasRecords) out.push({ kind: "drop-fallback", runExternalId: id });
    s.hasRecords = true;
    usage(responseId, text(p.model) ?? s.model ?? null, tokens(p.usage));
    if (s.pending) out.push({ kind: "call-id", keys: s.pending, callId: responseId });
    delete s.pending;
  } else if (r.type === "event_msg") {
    if (p.type === "task_complete") Object.assign(run, { outcome: "done", inferred: false });
    else if (p.type === "task_started") {
      run.outcome = null;
      delete s.effort;
    }
    else if (p.type === "token_count") {
      if (text(obj(p.rate_limits).plan_type)) run.billing = "subscription";
      const total = obj(obj(p.info).total_token_usage);
      // só versões antigas: sem registro por chamada, uma chamada a cada mudança do acumulado
      // blocos cobertos pelo acumulado não ficam para o response_id de uma chamada posterior
      if (!s.hasRecords) delete s.pending;
      if (!s.hasRecords && count(total.total_tokens))
        usage(`count:${id}:${JSON.stringify(total, Object.keys(total).sort())}`, s.model ?? null, tokens(obj(p.info).last_token_usage));
    }
  } else if (r.type === "response_item") {
    const kind = String(p.type);
    if (kind === "message") {
      const role = text(p.role) ?? "?";
      (role === "assistant" ? produced : event)(role === "user" || role === "assistant" ? "message" : "context", role, textOf(p.content));
    } else if (kind === "reasoning") {
      produced("message", "thinking", textOf(p.summary)); // encrypted_content nunca é gravado
    } else if (kind.endsWith("_call_output")) {
      event("tool_result", null, textOf(p.output) || "(sem texto)", text(p.call_id));
    } else if (kind.endsWith("_call")) {
      produced("tool_call",text(p.name) ?? kind, text(p.arguments) ?? text(p.input) ?? JSON.stringify(p.action ?? {}), text(p.call_id));
    }
  }
  return out;
}

export const codex: SourceAdapter = { id: "codex", files, parseLine };
