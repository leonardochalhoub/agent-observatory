import { readFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import type { Config } from "../config";
import { motivoDoTipo } from "./tipo-novo";
import { count, dirs, filesIn, inside, instant, obj, sha, taskIdIn, text, type ParseCtx, type Row, type SourceAdapter } from "./types";

/** Pasta de ferramenta de teste: o que se digita ali não é o dono. */
export const pastaDeTeste = (nome: string): boolean => /tmp|-prova|scratchpad/.test(nome);

export const KNOWN = new Set(
  ("user assistant system attachment summary progress data-flow-records data-flow-incomplete api-request api-request-blob api-request-route " +
    "api-request-shape session-owner atis-latch last-prompt ai-title custom-title agent-name agent-setting agent-color mode permission-mode " +
    "queue-operation pr-link frame-link tag tools-used file-history-snapshot file-history-delta cost-state bridge-session derived-from " +
    "artifact-autoreact-ledger artifact-comment-monitor worktree-state").split(" "),
);

const RECORD = "calls.jsonl.record";

/** Arquivos das sessões: principais, depois subagentes, depois registros de chamadas ao modelo, cada grupo ordenado. */
function files(config: Config): string[] {
  const root = config.claude_projects;
  const main: string[] = [];
  const sub: string[] = [];
  const record: string[] = [];
  for (const project of dirs(root)) {
    main.push(...filesIn(project, root, /\.jsonl$/));
    for (const session of dirs(project))
      for (const d of dirs(session))
        if (basename(d) === "subagents") {
          sub.push(...filesIn(d, root, /^agent-.*\.jsonl$/));
          for (const m of dirs(d)) if (basename(m) === "model-calls") record.push(...filesIn(m, root, /^calls\.jsonl\.record$/));
        }
  }
  // principais primeiro: a chamada repetida fica com quem apareceu primeiro; o registro vem depois (a dedupe vale nos dois sentidos)
  return [...main.sort(), ...sub.sort(), ...record.sort()];
}

/** Id da sessão, pasta do projeto e, em subagente, o id da sessão pai, tirados do caminho. */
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

/** Contagens de tokens do bloco `usage`; a escrita de cache vem separada em 5 minutos e 1 hora e o que falta fica `null`. */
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

/**
 * Registro model-calls da sessão: cada chamada é um `sent` (modelo), uma linha `user` de meta e um `came` (resposta).
 * Só `came` vira usage da sessão pai. O modelo vem do `sent` pela cadeia de parentUuid, guardada em `state`
 * (persiste entre ingestões); sem `sent` achado, o modelo é null.
 */
function parseRecord(line: string, ctx: ParseCtx): Row[] {
  const parsed: unknown = JSON.parse(line);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return [{ kind: "ignored", reason: "registro não é um objeto" }];
  const r = parsed as Record<string, any>;
  const uuid = text(r.uuid);
  const att = obj(r.attachment);
  ctx.state.up = ctx.state.up ?? {}; // uuid de uma linha user de meta -> parentUuid
  ctx.state.model = ctx.state.model ?? {}; // uuid de um sent -> modelo
  const up: Record<string, string | undefined> = ctx.state.up;
  const model: Record<string, string | undefined> = ctx.state.model;
  if (r.type === "user" && r.isMeta === true && uuid) up[uuid] = text(r.parentUuid);
  if (r.type !== "attachment" || att.type !== "model_call") return [];
  if (att.sent && uuid) model[uuid] = text(obj(att.sent).model);
  if (!att.came) return [];

  const came = obj(att.came);
  const requestId = text(came.requestId);
  const session = text(r.sessionId);
  if (!requestId || !session) return [{ kind: "ignored", reason: "chamada sem requestId ou sessão" }];
  // came -> user de meta -> sent: até 4 saltos
  let from = text(r.parentUuid);
  let found: string | null = null;
  for (let hop = 0; hop < 4 && from && !found; hop++) {
    found = model[from] ?? null;
    from = up[from];
  }
  const u = obj(came.usage); // só a compactação traz usage; sem ele, os campos de tokens ficam null
  return [
    {
      kind: "usage",
      runExternalId: session,
      callId: requestId,
      requestId,
      purpose: text(att.source) ?? "sem tipo",
      provider: "anthropic",
      model: found,
      at: instant(r.timestamp),
      tokens: tokens(u),
      speed: text(u.speed),
      geo: text(u.inference_geo),
    },
  ];
}

/** Converte uma linha completa em linhas do banco; tipo desconhecido vira aviso e JSON inválido lança. */
function parseLine(line: string, ctx: ParseCtx): Row[] {
  if (basename(ctx.path) === RECORD) return parseRecord(line, ctx);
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
  if (!KNOWN.has(r.type)) return [...out, { kind: "ignored", reason: motivoDoTipo(r) }];

  const uid = text(r.uuid) ?? sha(line);
  // `vazio`: pensamento sem texto (o provedor omite ou protege) ainda vira passo; o corpo fica vazio, nada é inventado
  /** Acrescenta um passo à saída; corpo vazio só entra se `vazio`. */
  const event = (i: number | string, type: string, name: string | null, body: string, extra: { ref?: string; error?: boolean; vazio?: boolean } = {}) => {
    const { vazio, ...rest } = extra;
    if (body || vazio) out.push({ kind: "event", runExternalId: externalId, type, name, body, at, key: `claude-code:${uid}:${i}`, ...rest });
  };
  const message = obj(r.message);
  // pasta de teste, laço automático ou linha que o próprio Claude Code escreveu: segue `message`, marcada para a conta do dono ignorar
  const automatica =
    pastaDeTeste(project) || r.entrypoint === "sdk-cli" || [r.isMeta, r.isCompactSummary, r.isVisibleInTranscriptOnly, r.isSidechain].includes(true);
  const origem = automatica ? { ref: "automatico" } : {};

  switch (r.type) {
    // mensagem mandada com o agente trabalhando: a hora é a do anexo
    case "attachment": {
      const anexo = obj(r.attachment);
      const body = anexo.type === "queued_command" ? textOf(anexo.prompt) : "";
      if (body) out.push({ kind: "event", runExternalId: externalId, type: "message", name: "user", body, at: instant(anexo.timestamp) ?? at, key: `claude-code:${uid}:q`, ...origem });
      break;
    }
    case "api-request-route": {
      const c = String(r.credential ?? "");
      if (c === "login") run.billing = "subscription";
      else if (/api.?key/i.test(c)) run.billing = "api";
      break;
    }
    case "ai-title":
      run.title = text(r.aiTitle);
      break;
    case "agent-setting":
      run.agentSetting = text(r.agentSetting);
      break;
    case "derived-from": {
      const abertos = (Array.isArray(r.sessions) ? r.sessions : []).flatMap((x: unknown) => {
        const o = obj(x);
        return text(o.id) ? [{ id: text(o.id), via: text(o.via) ?? null }] : [];
      });
      if (abertos.length) run.derivedFrom = JSON.stringify(abertos);
      break;
    }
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
      event("m", "message", "user", textOf(rest), rest.length < blocks.length ? { ref: "automatico" } : origem);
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
      const content: unknown[] = Array.isArray(message.content) ? message.content : [];
      if (message.stop_reason === "end_turn") {
        // Registra também o fim sem texto, para não herdar a prova de um turno anterior.
        const comTexto = content.some((raw) => {
          const bloco = obj(raw);
          return bloco.type === "text" && Boolean(text(bloco.text)?.trim());
        });
        out.push({
          kind: "event", runExternalId: externalId, type: "end_turn", at,
          name: comTexto ? "com-texto" : "sem-texto", body: "", key: `claude-code:${uid}:end`,
        });
      }
      content.forEach((raw, i) => {
        const b = obj(raw);
        // um message.id vem em várias linhas, cada uma com o seu uuid e um bloco
        if (b.type === "text") event(i, "message", "assistant", text(b.text) ?? "");
        // o ref do pensamento é o message.id: a leitura junta os tokens de raciocínio da mesma chamada
        else if (b.type === "thinking") event(i, "message", "thinking", text(b.thinking) ?? "", { ref: id, vazio: true });
        else if (b.type === "redacted_thinking") event(i, "message", "redacted_thinking", "", { ref: id, vazio: true });
        else if (b.type === "tool_use") event(i, "tool_call", text(b.name) ?? "?", JSON.stringify(b.input ?? {}), { ref: text(b.id) });
      });
      const model = text(message.model) ?? null;
      const u = message.usage;
      // mensagem com modelo e sem usage é uma chamada sem dado, não uma chamada que não houve
      if (id && model !== "<synthetic>" && (model || (u && typeof u === "object")))
        out.push({ kind: "usage", runExternalId: externalId, callId: id, requestId: text(r.requestId) ?? null, purpose: null, provider: "anthropic", model, at, tokens: tokens(obj(u)), speed: text(obj(u).speed), geo: text(obj(u).inference_geo), effort: text(r.effort) ?? null });
      break;
    }
  }
  return out;
}

/** Lê o `.meta.json` do subagente (chamada, especialista e título); lista vazia se não houver ou não abrir. */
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

/** Caminho do `.meta.json` de um subagente, ou `null` se o arquivo é de sessão principal. */
function sidecarPath(path: string): string | null {
  return where(path).parent ? path.replace(/\.jsonl$/, ".meta.json") : null;
}

export const claudeCode: SourceAdapter = { id: "claude-code", files, parseLine, sidecar, sidecarPath };
