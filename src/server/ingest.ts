// Ingestão: cursor por arquivo, só linhas completas, idempotente por chave. As fontes só são abertas para leitura.
import { execFile } from "node:child_process";
import { closeSync, existsSync, fstatSync, openSync, readFileSync, readSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { claudeCode } from "./adapters/claude-code";
import { codex } from "./adapters/codex";
import { fabrica, nomeDoProjeto, registroDaPasta } from "./adapters/fabrica";
import { sincronizarWorkerShow } from "./adapters/orca-worker-show";
import { botsDaLeve, comHistorico, conservaHistorico, itensDaPagina, mergeOrca, readOrca, type OrcaItem, type OrcaState } from "./adapters/orca";
import { dirs, obj, sha, type Row, type SourceAdapter } from "./adapters/types";
import type { Config, Livro } from "./config";
import type { Db } from "./db";
import { declaraNaHora, derive, lerNascimentos } from "./derive";
import { redact, redactJson, truncate } from "./redact";
import { runsCodexExec } from "./shell";
import { leUsoMaquina, type UsoMaquina } from "./uso-maquina";

export { loadConfig } from "./config";
export type { Row, SourceAdapter } from "./adapters/types";

export interface IngestReport {
  files: number;
  linesRead: number;
  inserted: number;
  ignored: number;
  /** execuções alteradas neste ciclo */
  runIds: number[];
  /** o estado do Orca mudou, tarefas incluídas (sem execução afetada, a tela ainda precisa saber) */
  orca: boolean;
}

const CHUNK = 1 << 20;
/** Tempo de trabalho seguido depois do qual `ingestAll` devolve a vez ao Node, entre um arquivo e outro. */
const FATIA_MS = 200;

/** Redige e corta. O pré-corte limita o custo; a folga garante que nada cortado ali chegue ao corpo final. */
function clean(body: string, max: number) {
  const capped = body.slice(0, max * 8).replace(/[A-Za-z0-9+/]{2000,}={0,2}/g, "[base64 omitido]");
  const t = truncate(redact(capped), max);
  return { body: t.body, truncated: t.truncated || body.length > max * 8 };
}

/** Redige cada string antes de serializar (entrada de ferramenta chega como JSON). */
function cleanBody(body: string, max: number) {
  if (body.startsWith("{") && body.length <= max * 8) {
    try {
      return clean(JSON.stringify(JSON.parse(body), (_, v) => (typeof v === "string" ? redact(v) : v)), max);
    } catch {
      /* não era JSON */
    }
  }
  return clean(body, max);
}

/** `codex exec` na chamada, ids de sessão Codex na saída: procurados no texto inteiro, o corpo guardado é cortado. */
function markOf(type: string, name: string | null | undefined, body: string): string | null {
  // só a ferramenta de shell executa; o corpo dela é a entrada em JSON
  if (type === "tool_call") return name === "Bash" && runsCodexExec(String(JSON.parse(body).command ?? "")) ? "codex-exec" : null;
  if (type !== "tool_result") return null;
  return [...new Set([...body.matchAll(/session id:\s*([0-9A-Za-z][0-9A-Za-z-]*)/g)].map((m) => m[1]))].join(",") || null;
}

const opt = (v: string | null | undefined) => v || null;
const safe = (v: any) => (typeof v === "string" ? redact(v) : v);

/**
 * Única porta de escrita e de busca por chave: toda string é redigida, caminhos inclusive.
 * O caminho cru só serve para abrir o arquivo. Os nomes dos transcripts são UUIDs: a versão redigida não colide.
 */
function prepare(db: Db, sql: string) {
  const st = db.raw.prepare(sql);
  return { run: (...args: any[]) => st.run(...args.map(safe)), get: (...args: any[]) => st.get(...args.map(safe)) as any };
}

/** O texto que marca a falha de leitura de um arquivo (a linha dela é 1, que também pode ser linha de dado). */
const FALHA_DE_LEITURA = "reason LIKE 'falha ao ler o arquivo%'";

/** A falha de leitura guarda o caminho cru (a API leva só o hash): por isso não passa pelo `redact` de `prepare`. */
function apagaFalhaDeLeitura(db: Db, path: string) {
  db.raw.prepare(`DELETE FROM ingest_issue WHERE path = ? AND line = 1 AND ${FALHA_DE_LEITURA}`).run(path);
}

/** A procedência muda para a linha nova quando a antiga sumiu: arquivo movido, apagado ou reescrito. */
const relocate = (path: string | null, line: number | null, now: string) =>
  path === null || line === null || (path === redact(now) ? line < 0 : !existsSync(path));

const FIELDS = ["ts", "model", "speed", "geo", "effort", "input", "output", "cache_write_short", "cache_write_long", "cache_read", "reasoning"] as const;
type Origin = [path: string, line: number, readAt: string];

function writer(db: Db, config: Config, source: string, report: IngestReport, changed: Set<number>) {
  const sql = (s: string) => prepare(db, s);
  const st = {
    newRun: sql("INSERT OR IGNORE INTO run (external_id, source) VALUES (?, ?)"),
    runId: sql("SELECT id FROM run WHERE external_id = ?"),
    patch: sql(`UPDATE run SET project = coalesce(?, project), kind = CASE WHEN kind = 'bot' THEN kind ELSE coalesce(?, kind) END,
      role = coalesce(?, role), name = coalesce(?, name), title = coalesce(?, title), cwd = coalesce(cwd, ?), branch = coalesce(?, branch),
      task_id = coalesce(task_id, ?), parent_ext = coalesce(?, parent_ext), tool_use_id = coalesce(?, tool_use_id),
      observed_billing = coalesce(?, observed_billing), inferred = coalesce(?, inferred), src_path = ?, src_line = ?, read_at = ?, mtime = max(coalesce(mtime, 0), ?) WHERE id = ?`),
    declared: sql("UPDATE run SET declarado = ? WHERE id = ?"),
    opened: sql("UPDATE run SET agente_aberto = coalesce(?, agente_aberto), aberto_por = coalesce(?, aberto_por) WHERE id = ?"),
    // um arquivo mais antigo relido depois não desfaz o resultado
    outcome: sql("UPDATE run SET outcome = ?1 WHERE id = ?2 AND (?3 IS NULL OR ended_at IS NULL OR ended_at <= ?3)"),
    span: sql("SELECT started_at, start_path, start_line, ended_at, end_path, end_line FROM run WHERE id = ?"),
    start: sql("UPDATE run SET started_at = ?, start_path = ?, start_line = ?, start_read_at = ? WHERE id = ?"),
    end: sql("UPDATE run SET ended_at = ?, end_path = ?, end_line = ?, end_read_at = ? WHERE id = ?"),
    findUsage: sql("SELECT * FROM usage WHERE source = ? AND message_id = ?"),
    perCall: sql("SELECT 1 FROM usage WHERE run_id = ? AND source = ? AND message_id NOT LIKE 'count:%'"),
    newUsage: sql(`INSERT INTO usage (source, message_id, run_id, provider, src_path, src_line, read_at, origins, request_id, purpose, ${FIELDS.join(", ")})
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${FIELDS.map(() => "?").join(", ")})`),
    // a mesma chamada no transcript (purpose NULL) e no registro (purpose preenchido), no mesmo run
    transcriptCall: sql("SELECT 1 FROM usage WHERE run_id = ? AND request_id = ? AND purpose IS NULL"),
    dropRecordCall: sql("DELETE FROM usage WHERE run_id = ? AND request_id = ? AND purpose IS NOT NULL"),
    setUsage: sql(`UPDATE usage SET src_path = ?, src_line = ?, read_at = ?, origins = ?, ${FIELDS.map((f) => `${f} = ?`).join(", ")} WHERE id = ?`),
    event: sql(`INSERT OR IGNORE INTO event (run_id, ts, type, name, body, truncated, ref, error, src_path, src_line, read_at, key, mark)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    // a hora que faltava (versão 6) entra na linha que já existe
    fillEvent: sql("UPDATE event SET ts = ? WHERE key = ? AND ts IS NULL"),
    findEvent: sql("SELECT src_path, src_line FROM event WHERE key = ?"),
    moveEvent: sql("UPDATE event SET src_path = ?, src_line = ?, read_at = CASE WHEN body IS ? THEN read_at ELSE ? END WHERE key = ?"),
    decision: sql(`INSERT OR IGNORE INTO decision (run_id, task_id, who, what, why, evidence_ref, ts, src_path, src_line, read_at, key)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    // versão 6: o veredito sem hora tinha `null` na chave; a linha antiga ganha a chave nova e a hora, sem criar um segundo
    renameDecision: sql("UPDATE decision SET key = ?1, ts = ?2 WHERE key = ?3 AND ts IS NULL AND NOT EXISTS (SELECT 1 FROM decision WHERE key = ?1)"),
    findDecision: sql("SELECT src_path, src_line FROM decision WHERE key = ?"),
    // reescrito ou movido: o que continua dizendo o mesmo mantém a hora da primeira leitura
    moveDecision: sql("UPDATE decision SET read_at = CASE WHEN who IS ? AND why IS ? THEN read_at ELSE ? END, who = ?, why = ?, src_path = ?, src_line = ? WHERE key = ?"),
    edge: sql("INSERT OR IGNORE INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, ?, ?, ?, 'fabrica')"),
    judgment: sql("INSERT OR REPLACE INTO judgment VALUES (?, ?, ?, ?, ?)"),
    cost: sql("INSERT OR REPLACE INTO cost_state VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"),
    // o fallback é da sessão: o arquivo pode ter sido movido desde que o gravou
    drop: sql("DELETE FROM usage WHERE run_id = ? AND source = ? AND message_id LIKE 'count:%'"),
    issue: sql("INSERT OR REPLACE INTO ingest_issue (path, line, reason, ignored) VALUES (?, ?, ?, ?)"),
  };
  const run = (external: string) => {
    st.newRun.run(external, source);
    return Number(st.runId.get(external).id);
  };
  const added = (r: { changes: number | bigint }) => (report.inserted += Number(r.changes));

  return (row: Row, path: string, line: number, mtime: number, readAt: string) => {
    switch (row.kind) {
      case "run": {
        const id = run(row.externalId);
        st.patch.run(
          opt(row.project), row.runKind ?? null, opt(row.role), opt(row.name), row.title ? clean(row.title, 500).body : null, opt(row.cwd), opt(row.branch),
          row.taskId ?? null, opt(row.parentExternalId), opt(row.toolUseId), row.billing ?? null,
          row.inferred === undefined ? null : Number(row.inferred), path, line, readAt, mtime, id,
        );
        if (row.declarado !== undefined) st.declared.run(JSON.stringify(row.declarado), id);
        if (row.agentSetting || row.derivedFrom)
          st.opened.run(row.agentSetting ? clean(row.agentSetting, 200).body : null, row.derivedFrom ? clean(row.derivedFrom, 200).body : null, id);
        if (row.outcome !== undefined) st.outcome.run(row.outcome, id, row.endedAt ?? null);
        const span = st.span.get(id);
        const { startedAt: from, endedAt: to } = row;
        if (from && (!span.started_at || from < span.started_at || (from === span.started_at && relocate(span.start_path, span.start_line, path))))
          st.start.run(from, path, line, readAt, id);
        if (to && (!span.ended_at || to > span.ended_at || (to === span.ended_at && relocate(span.end_path, span.end_line, path))))
          st.end.run(to, path, line, readAt, id);
        changed.add(id);
        break;
      }
      case "usage": {
        const id = run(row.runExternalId);
        // sessão com registro por chamada não usa o acumulado, venha ele de que arquivo vier
        if (row.callId.startsWith("count:") && st.perCall.get(id, source)) break;
        const old = st.findUsage.get(source, row.callId);
        // chamada nova que já existe no run por requestId: o registro cede ao transcript; o transcript apaga a linha do registro
        if (!old && row.requestId) {
          if (row.purpose == null) st.dropRecordCall.run(id, row.requestId);
          else if (st.transcriptCall.get(id, row.requestId)) break;
        }
        const t = row.tokens;
        const next: Record<(typeof FIELDS)[number], string | number | null> = {
          ts: row.at, model: opt(row.model), speed: opt(row.speed), geo: opt(row.geo), effort: opt(row.effort), input: t.input, output: t.output,
          cache_write_short: t.cacheWriteShort, cache_write_long: t.cacheWriteLong, cache_read: t.cacheRead, reasoning: t.reasoning,
        };
        const here: Origin = [redact(path), line, readAt];
        const origins: Record<string, Origin> = old ? JSON.parse(old.origins) : {};
        const value = old ?? { ...next };
        let grew = !old;
        for (const f of FIELDS) {
          const v = next[f];
          if (v === null) continue;
          // chamada repetida: vale o maior valor; a procedência é a da linha que sustenta o valor atual
          if (!old || value[f] === null || (typeof v === "number" && v > value[f])) {
            value[f] = v;
            origins[f] = here;
            grew = true;
          } else if (origins[f] && safe(v) === value[f] && relocate(origins[f]![0], origins[f]![1], path)) origins[f] = here;
        }
        // chamada sem nenhum valor ainda precisa apontar para a sua linha
        if (!Object.keys(origins).length || (origins.call && relocate(origins.call[0], origins.call[1], path))) origins.call = here;
        const main = origins.output ?? Object.values(origins)[0]!;
        const values = FIELDS.map((f) => value[f]);
        const json = redactJson(origins);
        if (old) {
          if (json !== old.origins) st.setUsage.run(main[0], main[1], grew ? readAt : old.read_at, json, ...values, old.id);
        } else {
          st.newUsage.run(source, row.callId, id, row.provider, main[0], main[1], readAt, json, opt(row.requestId), opt(row.purpose), ...values);
          report.inserted++;
        }
        changed.add(id);
        break;
      }
      case "event": {
        const id = run(row.runExternalId);
        const { body, truncated } = cleanBody(row.body, config.max_body_bytes);
        const r = st.event.run(id, row.at ?? null, row.type, opt(row.name), body, Number(truncated), opt(row.ref), Number(row.error ?? false), path, line, readAt, row.key, markOf(row.type, row.name, row.body));
        if (r.changes) changed.add(id);
        else {
          if (row.at && Number(st.fillEvent.run(row.at, row.key).changes)) changed.add(id);
          const old = st.findEvent.get(row.key);
          if (old && relocate(old.src_path, old.src_line, path)) st.moveEvent.run(path, line, body, readAt, row.key);
        }
        added(r);
        break;
      }
      case "decision": {
        const why = row.why?.trim() ? clean(row.why, config.max_body_bytes).body : null;
        const origem = row.origem ?? path;
        const key = `${origem}|${row.what}|${row.at}|${row.taskId}|${row.runExternalId}`;
        if (row.at) st.renameDecision.run(key, row.at, `${origem}|${row.what}|null|${row.taskId}|${row.runExternalId}`);
        const at = row.line || line;
        const r = st.decision.run(run(row.runExternalId), row.taskId, row.who, row.what, why, row.evidenceRef, row.at, path, at, readAt, key);
        if (!r.changes) {
          const old = st.findDecision.get(key);
          if (old && relocate(old.src_path, old.src_line, path)) st.moveDecision.run(row.who, why, readAt, row.who, why, path, at, key);
        }
        added(r);
        break;
      }
      case "edge":
        st.edge.run(run(row.from), run(row.to), row.edge, row.evidence, Number(row.inferred));
        break;
      case "judgment":
        st.judgment.run(run(row.runExternalId), opt(row.verdict), row.passes, opt(row.judgeType), row.judgeTemperature);
        break;
      case "cost":
        st.cost.run(run(row.runExternalId), row.model, row.input, row.output, row.cacheWrite, row.cacheRead, row.costUsd, path, line);
        break;
      case "drop-fallback":
        st.drop.run(run(row.runExternalId), source);
        break;
      case "ignored":
        report.ignored++;
        st.issue.run(path, line, row.reason, 1);
        break;
      case "issue":
        st.issue.run(path, line, row.reason, 0);
        break;
    }
  };
}

/** Linhas terminadas em "\n" a partir de `offset`, em blocos: memória limitada ao tamanho da maior linha. */
function* completeLines(fd: number, offset: number): Generator<{ text: string; end: number }> {
  const chunk = Buffer.alloc(CHUNK);
  let pending: Buffer[] = [];
  let position = offset;
  for (;;) {
    const n = readSync(fd, chunk, 0, CHUNK, position);
    if (!n) return;
    let from = 0;
    for (let nl = chunk.indexOf(10); nl >= 0 && nl < n; nl = chunk.indexOf(10, from)) {
      pending.push(chunk.subarray(from, nl));
      yield { text: Buffer.concat(pending).toString("utf8"), end: position + nl + 1 };
      pending = [];
      from = nl + 1;
    }
    if (from < n) pending.push(Buffer.from(chunk.subarray(from, n)));
    position += n;
  }
}

/** Assinatura do fim do trecho já lido: se mudou, o arquivo foi reescrito e não apenas acrescido. */
function tailOf(fd: number, offset: number): string {
  const buf = Buffer.alloc(Math.min(offset, 4096));
  const n = readSync(fd, buf, 0, buf.length, offset - buf.length);
  return sha(buf.toString("base64", 0, n));
}

/** Encadeia os hashes das linhas lidas: diz se um trecho relido é o mesmo sem guardar o conteúdo. */
const link = (chain: string, line: string) => sha(chain + line);

/** As primeiras `lines` linhas ainda são as que foram lidas e terminam no mesmo ponto. */
function samePrefix(fd: number, lines: number, offset: number, chain: string): boolean {
  let seen = "";
  let n = 0;
  for (const { text, end } of completeLines(fd, 0)) {
    seen = link(seen, text);
    if (++n === lines) return end === offset && seen === chain;
  }
  return false;
}

/** O que veio deste arquivo fica como histórico, marcado (linha negativa) até ser visto de novo. */
function markStale(db: Db, path: string) {
  const shown = redact(path);
  for (const t of ["event", "decision"]) db.raw.prepare(`UPDATE ${t} SET src_line = -abs(src_line) WHERE src_path = ?`).run(shown);
  db.raw.prepare("UPDATE run SET start_line = -abs(start_line) WHERE start_path = ?").run(shown);
  db.raw.prepare("UPDATE run SET end_line = -abs(end_line) WHERE end_path = ?").run(shown);
  db.raw.prepare("UPDATE run SET src_line = -abs(src_line) WHERE src_path = ?").run(shown);
  const set = db.raw.prepare("UPDATE usage SET origins = ?, src_line = ? WHERE id = ?");
  for (const u of db.raw.prepare("SELECT id, origins, src_path, src_line FROM usage WHERE instr(origins, ?) > 0").all(JSON.stringify(shown)) as any[]) {
    const origins = JSON.parse(u.origins) as Record<string, Origin>;
    for (const o of Object.values(origins)) if (o[0] === shown) o[1] = -Math.abs(o[1]);
    set.run(JSON.stringify(origins), u.src_path === shown ? -Math.abs(u.src_line) : u.src_line, u.id);
  }
}

/** O cursor marcado para reler (`size = -1`) cujo arquivo não mudou desde a última leitura: só ele pode esperar a próxima volta. */
function soMarcado(cursor: { inode: number; mtime: number } | undefined, path: string): boolean {
  if (!cursor) return false;
  const stat = statSync(path);
  return Number(cursor.inode) === stat.ino && Number(cursor.mtime) === stat.mtimeMs;
}

/**
 * Lê o que há de novo num arquivo, numa transação só, com o cursor junto. Passado `parteMs`, a leitura por linhas para no meio,
 * com o cursor em `size = -1`, e a volta seguinte continua dali. Devolve se leu até o fim.
 */
function ingestFile(db: Db, config: Config, adapter: SourceAdapter, path: string, write: ReturnType<typeof writer>, report: IngestReport, parteMs = Infinity): boolean {
  const fd = openSync(path, "r");
  try {
    const stat = fstatSync(fd);
    const prev = prepare(db, "SELECT * FROM cursor WHERE path = ?").get(path);
    const whole = adapter.whole?.(path) ?? false;
    const same = !!prev && Number(prev.inode) === stat.ino;
    const unchanged = same && Number(prev.size) === stat.size && Number(prev.mtime) === stat.mtimeMs;
    // o vizinho (.meta.json) muda por conta própria: é relido sempre
    const side = adapter.sidecar?.(path, config) ?? [];
    const sideKey = side.length ? sha(JSON.stringify(side)) : "";
    if (unchanged && (!sideKey || sideKey === prev.side)) return true;
    const [tail, seen = ""] = String(prev?.tail ?? "").split(" ");
    // arquivo inteiro: lido uma vez só, e a hora é a desta leitura
    const content = whole && !unchanged ? readFileSync(fd, "utf8") : "";
    const contentAt = new Date().toISOString();
    // só cresceu; ou mudou a data, ou foi regravado, com o já lido idêntico: não há o que reler nem readAt a trocar
    const grew = same && !whole && stat.size > Number(prev.size) && tailOf(fd, Number(prev.offset)) === tail;
    const identical =
      !!prev && !unchanged && !grew && !!seen && (whole ? sha(content) === seen : samePrefix(fd, Number(prev.line), Number(prev.offset), seen));
    const resume = unchanged || grew || identical;
    let offset = resume ? Number(prev.offset) : 0;
    let line = resume ? Number(prev.line) : 0;
    const state = resume ? JSON.parse(prev.state) : {};
    let chain = whole && !unchanged ? sha(content) : resume ? seen : "";
    const now = () => new Date().toISOString(); // hora de leitura: tomada a cada linha, quando é lida

    let noMeio = false;
    db.raw.exec("BEGIN IMMEDIATE");
    try {
      if (prev && !resume) prepare(db, "DELETE FROM ingest_issue WHERE path = ?").run(path);
      const parse = (content: string, at: number, st: Record<string, any> = state): Row[] | null => {
        try {
          return adapter.parseLine(content, { path, line: at, db, config, state: st });
        } catch {
          return null;
        }
      };
      const invalid: Row = { kind: "ignored", reason: "conteúdo inválido (JSON)" };
      const put = (rows: Row[], at: number, readAt: string) => {
        for (const row of rows) write(row, path, at, stat.mtimeMs, readAt);
      };
      if (unchanged || (whole && identical)) {
        // conteúdo igual: no máximo o vizinho mudou
      } else if (whole) {
        const readAt = contentAt;
        const rows = parse(content, 1);
        // gravação pela metade ou inválida não apaga o que a versão anterior trouxe
        // o que já estava lá com o mesmo conteúdo citado mantém a hora da primeira leitura; editado, ganha a nova
        const firstRead: { t: string; key: string; said: string; at: string }[] = [];
        const said = { decision: "json_array(who, what, why, ts)", event: "json_array(type, name, body, ts)" };
        if (rows) {
          for (const t of ["decision", "event"] as const)
            for (const r of db.raw.prepare(`SELECT key, read_at, ${said[t]} AS said FROM ${t} WHERE src_path = ?`).all(path) as any[])
              firstRead.push({ t, key: r.key, said: r.said, at: r.read_at });
          prepare(db, "DELETE FROM decision WHERE src_path = ?").run(path);
          prepare(db, "DELETE FROM event WHERE src_path = ?").run(path);
        }
        put(rows ?? [{ kind: "ignored", reason: "arquivo incompleto ou inválido; vale a versão anterior" }], 1, readAt);
        for (const f of firstRead)
          db.raw.prepare(`UPDATE ${f.t} SET read_at = ? WHERE key = ? AND src_path = ? AND ${said[f.t as keyof typeof said]} = ?`).run(f.at, f.key, path, f.said);
        report.linesRead += content.split("\n").filter(Boolean).length;
        offset = stat.size;
      } else {
        if (prev && !resume) markStale(db, path);
        // banco v1 (cursor invalidado): o início que a própria linha derivava na v1 sai antes da releitura, e vale o mínimo de agora
        // só a Fábrica devolve `v1StartedAt`; arquivo parado no meio (`resume`) já passou por aqui
        if (adapter.id === "fabrica" && prev && !resume && Number(prev.size) === -1) {
          const unstart = prepare(db, `UPDATE run SET started_at = NULL, start_path = NULL, start_line = NULL, start_read_at = NULL
            WHERE external_id = ? AND started_at = ? AND start_path = ?`);
          let n = 0;
          const scratch: Record<string, any> = {}; // a passada não deixa estado (turno, effort) para a leitura de verdade
          for (const { text } of completeLines(fd, 0))
            for (const r of parse(text, ++n, scratch) ?? [])
              if (r.kind === "run" && r.v1StartedAt && r.startedAt !== r.v1StartedAt) unstart.run(r.externalId, r.v1StartedAt, path);
        }
        const comeco = performance.now();
        for (const { text, end } of completeLines(fd, offset)) {
          const readAt = now();
          line++;
          offset = end;
          chain = link(chain, text);
          report.linesRead++;
          if (text.trim()) put(parse(text, line) ?? [invalid], line, readAt);
          if (end < stat.size && performance.now() - comeco >= parteMs) {
            noMeio = true;
            break;
          }
        }
      }
      // sem execução ainda (nenhuma linha completa) o vizinho fica para depois
      const known = prepare(db, "SELECT 1 FROM run WHERE external_id = ?");
      const apply = side.filter((r) => r.kind === "run" && known.get(r.externalId));
      for (const row of apply) write(row, path, Math.max(line, 1), stat.mtimeMs, now());
      // o estado já vai como JSON redigido valor a valor
      db.raw
        .prepare("INSERT OR REPLACE INTO cursor (path, inode, size, mtime, offset, line, state, updated_at, tail, side) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(redact(path), stat.ino, noMeio ? -1 : stat.size, stat.mtimeMs, offset, line, redactJson(state), now(), `${tailOf(fd, offset)} ${chain}`, apply.length ? sideKey : "");
      db.raw.exec("COMMIT");
      return !noMeio;
    } catch (e) {
      db.raw.exec("ROLLBACK");
      throw e;
    }
  } finally {
    closeSync(fd);
  }
}

const getMeta = (db: Db, key: string) => (db.raw.prepare("SELECT value FROM meta WHERE key = ?").get(key) as any)?.value as string | undefined;
const setMeta = (db: Db, key: string, value: string) => db.raw.prepare("INSERT OR REPLACE INTO meta VALUES (?, ?)").run(key, value);

const seenFiles = new WeakMap<Db, { sig: string; files: Map<string, { stamp: string; shown: string }> }>();

// o último derive deste processo: `maxId` é o maior run.id na hora; `pendente`, uma linha nova que esperou o intervalo; `ms`, quanto durou;
// `marca`, o que a declaração na hora já viu desde então (`marcaDaDeclaracao`)
const derivados = new WeakMap<Db, { at: number; maxId: number; pendente: boolean; ms: number; marca: string }>();
const maxRunId = (db: Db) => Number((db.raw.prepare("SELECT coalesce(max(id), 0) AS m FROM run").get() as any).m);
/** O que a declaração na hora ainda não viu: o registro (hash), o maior id e quantas execuções acima de `depois` já têm mensagem. */
const marcaDaDeclaracao = (db: Db, registro: string, depois: number) =>
  JSON.stringify([registro, maxRunId(db), Number((db.raw.prepare("SELECT count(DISTINCT run_id) AS n FROM event WHERE run_id > ? AND type = 'message' AND name = 'user'").get(depois) as any).n)]);
const fonteDe = (db: Db, id: number) => (db.raw.prepare("SELECT source FROM run WHERE id = ?").get(id) as any)?.source as string | undefined;

const stampOf = (path: string) => {
  try {
    const s = statSync(path);
    return `${s.ino}:${s.size}:${s.mtimeMs}`;
  } catch {
    return "-";
  }
};

const cursorSig = (db: Db) => JSON.stringify(db.raw.prepare("SELECT count(*) AS n, sum(offset) AS o, sum(size) AS s FROM cursor").get());

/** Caminho real; `null` quando não existe. */
const real = (path: string): string | null => {
  try {
    return realpathSync(path);
  } catch {
    return null;
  }
};

/** Saída de um comando sem shell e com tempo máximo. */
const saida = (bin: string, args: string[], cwd?: string) =>
  new Promise<string>((resolve, reject) =>
    execFile(bin, args, { cwd, timeout: 10_000, maxBuffer: 16 * 1024 * 1024 }, (error, stdout) => (error ? reject(error) : resolve(stdout))),
  );

// pasta → repositório principal (null: sem git, inexistente ou git ausente); o git de cada pasta roda uma vez por processo
const repoDaPasta = new Map<string, string | null>();

async function repoPrincipal(cwd: string): Promise<string | null> {
  const known = repoDaPasta.get(cwd);
  if (known !== undefined) return known;
  let achado: string | null = null;
  try {
    const comum = (await saida("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], cwd)).trim();
    // o git comum de um worktree é <repo>/.git: o repositório principal é a pasta que o contém
    achado = basename(comum) === ".git" ? dirname(comum) : comum;
  } catch {
    /* sem git, pasta inexistente ou git ausente: ignorada sem erro */
  }
  repoDaPasta.set(cwd, achado);
  return achado;
}

/** `orca repo list --json`: falha ou resposta fora do formato não é erro do Orca, só não há repositório a achar. */
async function reposDoOrca(bin: string): Promise<string[]> {
  try {
    const { repos } = obj(obj(JSON.parse(await saida(bin, ["repo", "list", "--json"]))).result);
    if (!Array.isArray(repos)) return [];
    return repos.flatMap((r: unknown) => {
      const path = obj(r).path;
      return typeof path === "string" && path ? [path] : [];
    });
  } catch {
    return [];
  }
}

/** Pastas das sessões Claude já no banco, sem subagente nem worktree de worker ou juiz da Fábrica. */
const pastasDeSessao = (db: Db): string[] =>
  (db.raw.prepare("SELECT DISTINCT cwd FROM run WHERE source = 'claude-code' AND kind <> 'subagent' AND cwd IS NOT NULL").all() as { cwd: string }[])
    .map((r) => r.cwd)
    .filter((cwd) => !/^cvg-(wt|judge)-/.test(basename(cwd)));

/** Repositório principal de uma pasta, lido do disco (sem git): o clone principal é a própria pasta; um worktree leva ao `.git` comum. Sem isso, null. */
export function principalDe(pasta: string): string | null {
  try {
    if (statSync(join(pasta, ".git")).isDirectory()) return pasta;
    // worktree: o `.git` dele é um arquivo com `gitdir: <principal>/.git/worktrees/<nome>`
    const gitdir = readFileSync(join(pasta, ".git"), "utf8").match(/^gitdir:\s*(.+)$/m)?.[1]?.trim();
    const admin = gitdir ? resolve(pasta, gitdir) : "";
    return admin && basename(dirname(admin)) === "worktrees" && basename(dirname(dirname(admin))) === ".git" ? dirname(dirname(dirname(admin))) : null;
  } catch {
    return null; // sem `.git`: pasta comum, como a cópia da prévia
  }
}

/** Pastas dos worktrees de um principal, lidas de `.git/worktrees/<nome>/gitdir` (sem git). `cvg-wt-*` e `cvg-judge-*` ficam de fora. */
function worktreesDe(principal: string): string[] {
  return dirs(join(principal, ".git", "worktrees")).flatMap((admin) => {
    try {
      const pasta = dirname(readFileSync(join(admin, "gitdir"), "utf8").trim());
      return /^cvg-(wt|judge)-/.test(basename(pasta)) ? [] : [pasta];
    } catch {
      return []; // gitdir ilegível: o worktree não tem caminho para ler
    }
  });
}

/**
 * Repositórios e registros a ler além de `factory_repos`. Conhecidos: os configurados, os do Orca e o principal de cada
 * pasta de sessão Claude. Cada um leva o registro do clone principal e o dos worktrees dele.
 * O principal que já tem representante em `factory_repos` (ele mesmo, um worktree dele, ou a pasta sem git com o mesmo
 * nome de projeto) fica com ele: nenhuma folha aparece em dois projetos. Sem representante, o principal com registro
 * entra como repositório, e os registros dos worktrees levam o principal. O que não existe ou não tem registro fica de fora sem erro.
 */
export async function descobreRepos(db: Db, config: Config): Promise<{ repos: string[]; livros: Livro[] }> {
  const configurados = new Set(config.factory_repos.map((p) => real(p) ?? p));
  const conhecidos: string[] = [...config.factory_repos, ...(config.orca_bin ? await reposDoOrca(config.orca_bin) : [])];
  for (const cwd of pastasDeSessao(db)) {
    const repo = await repoPrincipal(cwd);
    if (repo) conhecidos.push(repo);
  }
  const principais = new Set<string>();
  for (const c of conhecidos) {
    const path = real(c);
    if (path) principais.add(real(principalDe(path) ?? path) ?? path);
  }
  // representante: o primeiro configurado do mesmo principal; a pasta sem git vale pelo nome de projeto
  const representante = (principal: string): string | undefined =>
    config.factory_repos.find((c) => {
      const pasta = real(c);
      if (!pasta) return false;
      const dono = principalDe(pasta);
      return dono ? dono === principal : pasta === principal || nomeDoProjeto(pasta) === nomeDoProjeto(principal);
    });
  const repos = new Set<string>();
  const livros = new Map<string, Livro>();
  for (const principal of principais) {
    const rep = representante(principal);
    for (const pasta of [principal, ...worktreesDe(principal)]) {
      const arquivo = registroDaPasta(pasta);
      // o configurado já é lido pelo próprio factory_repos
      if (!arquivo || configurados.has(real(pasta) ?? pasta)) continue;
      if (!rep && pasta === principal) repos.add(principal);
      else livros.set(arquivo, { arquivo, repo: rep ?? principal });
    }
  }
  return { repos: [...repos].sort(), livros: [...livros.values()].sort((a, b) => a.arquivo.localeCompare(b.arquivo)) };
}

/**
 * Quanto esperar antes da próxima volta de `derive`: `pedida`, ou, se a última durou 250 ms ou mais, quatro vezes a duração
 * dela. Assim a thread fica com no máximo um quinto do tempo em `derive`, e o servidor segue respondendo.
 */
export function esperaDoDerive(duracaoMs: number, pedida: number): number {
  return Math.max(pedida, duracaoMs >= 250 ? 4 * duracaoMs : 0);
}

// quando começou (performance.now()) a leitura que trouxe as tarefas guardadas de cada bot: a que começou depois vale
const tarefasDesde = new WeakMap<Db, Map<string, number>>();
const desdeDas = (db: Db): Map<string, number> => {
  let desde = tarefasDesde.get(db);
  if (!desde) tarefasDesde.set(db, (desde = new Map()));
  return desde;
};

/** Só conversas e pastas do Orca: é o que pede o derive. As tarefas não pedem. */
const ligacoesDoOrca = (state: string | undefined) => {
  if (state === undefined) return undefined;
  const o = JSON.parse(state) as OrcaState;
  return JSON.stringify({ chats: o.chats, worktrees: o.worktrees, goneChats: o.goneChats });
};

/**
 * A leitura completa não desfaz as tarefas de um bot que a leve leu depois do começo dela: para esse bot fica o guardado.
 * A decisão é tomada antes de marcar os bots que a completa aplica, com o começo dela.
 */
function tarefasDaCompleta(db: Db, prev: OrcaState | null, seen: OrcaState, inicio: number): OrcaState {
  if (!seen.items) return seen; // leitura falhou num bot: vale o anterior
  const desde = desdeDas(db);
  const bots = new Set([...seen.items, ...(prev?.items ?? [])].map((i) => i.bot));
  const guardado = new Set([...bots].filter((bot) => (desde.get(bot) ?? -Infinity) >= inicio));
  for (const i of seen.items) if (!guardado.has(i.bot)) desde.set(i.bot, inicio);
  // o histórico só a completa lê: passa também para o que fica do guardado
  const daLeve = conservaHistorico(seen.items, (prev?.items ?? []).filter((i) => guardado.has(i.bot)));
  return { ...seen, items: [...seen.items.filter((i) => !guardado.has(i.bot)), ...daLeve] };
}

/**
 * Leitura leve do Orca: uma página das tarefas só dos bots que importam (`botsDaLeve`), em paralelo.
 * Não toca conversas nem pastas e não pede derive. Falha de um bot deixa o que ele já tinha. Devolve se as tarefas mudaram.
 */
export async function leituraLeveDoOrca(db: Db, bin: string, agora = Date.now()): Promise<boolean> {
  const antes = getMeta(db, "orca");
  if (antes === undefined) return false; // sem leitura completa ainda, não há o que reler
  const bots = botsDaLeve((JSON.parse(antes) as OrcaState).items ?? [], agora);
  const inicio = performance.now();
  const lidas = await Promise.allSettled(bots.map((bot) => itensDaPagina(bin, bot)));
  // depois do await: o guardado agora é o que vale
  const atual = getMeta(db, "orca");
  if (atual === undefined) return false;
  const state = JSON.parse(atual) as OrcaState;
  const desde = desdeDas(db);
  let itens: OrcaItem[] = state.items ?? [];
  for (const [k, bot] of bots.entries()) {
    const r = lidas[k];
    if (r.status === "rejected") {
      // só o código: a mensagem pode carregar conteúdo ou caminho; a próxima mudança tenta de novo
      console.error(`leitura leve do Orca falhou (${(r.reason as NodeJS.ErrnoException)?.code ?? "erro"}); o que já se sabia fica`);
      continue;
    }
    if ((desde.get(bot) ?? -Infinity) >= inicio) continue; // a guardada veio de uma leitura mais nova
    const lidos = conservaHistorico(state.items, JSON.parse(redactJson(r.value)) as OrcaItem[]);
    const uids = new Set(lidos.map((i) => i.uid));
    itens = [...itens.filter((i) => i.bot !== bot || !uids.has(i.uid)), ...lidos];
    desde.set(bot, inicio);
  }
  // a ordem não conta para comparar: só o conteúdo muda o aviso
  const porUid = (xs: OrcaItem[]) => JSON.stringify([...xs].sort((a, b) => a.uid.localeCompare(b.uid)));
  if (porUid(itens) === porUid(state.items ?? [])) return false;
  setMeta(db, "orca", JSON.stringify({ ...state, items: [...itens].sort((a, b) => a.number - b.number) }));
  return true;
}

/** Execuções antigas sem fim de resposta: por volta entram no máximo estas, e nenhuma começa depois do tempo. */
const ANTIGAS_POR_VOLTA = 5;
const ANTIGAS_MS = 500;
/** Máquina livre: CPU e RAM abaixo disto. Medida que falta conta como ocupada. */
const CPU_LIVRE = 70;
const RAM_LIVRE = 85;
/** Último `run.id` tratado, da maior para a menor; 0 = acabou. */
const MARCA_ANTIGAS = "respostas_antigas_v1";

/**
 * Sessão lida antes do leitor gravar o `end_turn`: acrescenta só esse evento. Escolhe pela ligação (os três tipos em que o
 * cartão fica "Sem resultado"), nunca pelo papel. Não toca cursor, `run` nem `usage`; a marca anda com o evento, na mesma
 * transação, e cada execução é tratada uma vez, tenha resposta ou não. Devolve os ids que ganharam evento.
 */
function releAntigas(db: Db, config: Config, listados: Map<string, string>, write: ReturnType<typeof writer>, uso: () => UsoMaquina | undefined): number[] {
  const antes = Number(getMeta(db, MARCA_ANTIGAS) ?? Number.MAX_SAFE_INTEGER);
  // sem listagem (pasta fora do ar) nada é marcado como tratado
  if (antes <= 0 || !listados.size) return [];
  const { cpuPct, ramPct } = uso() ?? {};
  if (cpuPct === undefined || ramPct === undefined || cpuPct >= CPU_LIVRE || ramPct >= RAM_LIVRE) return [];
  const candidatas = db.raw
    .prepare(`SELECT r.id AS id, r.src_path AS path FROM run r
      WHERE r.id < ? AND r.source = 'claude-code' AND r.outcome = 'done' AND r.origin_removed = 0
        AND EXISTS (SELECT 1 FROM edge g WHERE g.to_id = r.id AND g.kind = 'spawn' AND g.origin IN ('derived-from', 'loop', 'nascimento'))
        AND NOT EXISTS (SELECT 1 FROM edge g WHERE g.to_id = r.id AND g.kind = 'spawn' AND g.origin IN ('dispatch', 'worker-show'))
        AND NOT EXISTS (SELECT 1 FROM event e WHERE e.run_id = r.id AND e.type = 'end_turn')
      ORDER BY r.id DESC LIMIT ?`)
    .all(antes, ANTIGAS_POR_VOLTA) as { id: number; path: string | null }[];
  const comeco = performance.now();
  const ganharam: number[] = [];
  let tratadas = 0;
  for (const c of candidatas) {
    if (tratadas && performance.now() - comeco >= ANTIGAS_MS) break;
    const raw = c.path === null ? undefined : listados.get(c.path);
    const achados = raw === undefined ? [] : fimDaResposta(db, config, raw);
    db.raw.exec("BEGIN IMMEDIATE");
    try {
      for (const a of achados) write(a.row, raw!, a.line, a.mtime, a.readAt);
      setMeta(db, MARCA_ANTIGAS, String(c.id));
      db.raw.exec("COMMIT");
    } catch (e) {
      db.raw.exec("ROLLBACK");
      throw e;
    }
    if (achados.length) ganharam.push(c.id);
    tratadas++;
  }
  if (tratadas === candidatas.length && candidatas.length < ANTIGAS_POR_VOLTA) setMeta(db, MARCA_ANTIGAS, "0");
  return ganharam;
}

/**
 * As linhas `end_turn` do trecho que o cursor já leu. Só interpreta a linha que cita `end_turn`. Arquivo ilegível ou
 * regravado desde a leitura não devolve nada: o que mudou é lido pela volta normal, com o leitor novo.
 */
function fimDaResposta(db: Db, config: Config, path: string): { row: Row; line: number; mtime: number; readAt: string }[] {
  const cursor = prepare(db, "SELECT * FROM cursor WHERE path = ?").get(path);
  if (!cursor) return [];
  const achados: { row: Row; line: number; mtime: number; readAt: string }[] = [];
  try {
    const fd = openSync(path, "r");
    try {
      const stat = fstatSync(fd);
      const offset = Number(cursor.offset);
      if (Number(cursor.inode) !== stat.ino || stat.size < offset || tailOf(fd, offset) !== String(cursor.tail).split(" ")[0]) return [];
      let line = 0;
      for (const { text } of completeLines(fd, 0)) {
        if (++line > Number(cursor.line)) break;
        if (!text.includes("end_turn")) continue;
        try {
          for (const row of claudeCode.parseLine(text, { path, line, db, config, state: {} }))
            if (row.kind === "event" && row.type === "end_turn") achados.push({ row, line, mtime: stat.mtimeMs, readAt: new Date().toISOString() });
        } catch {
          // linha inválida: a primeira leitura já a registrou em `ingest_issue`
        }
      }
    } finally {
      closeSync(fd);
    }
  } catch (e) {
    // só o código: o caminho não vai para o log
    console.error(`releitura de execução antiga falhou (${(e as NodeJS.ErrnoException).code ?? "erro"})`);
    return [];
  }
  return achados;
}

/**
 * `deriveEvery` (ms): linha nova numa sessão Claude Code que já existia espera o intervalo antes do derive. Ausente ou 0: deriva a cada mudança.
 * `relerMs`: teto da volta para reler arquivos marcados e sem mudança (ao menos um entra). `parteMs`: teto por arquivo lido por linhas. Ausentes: sem teto.
 * Com `relerMs` (o vigia do servidor), a volta também relê execuções antigas (`releAntigas`); `uso` troca a medida da máquina no teste.
 */
export async function ingestAll(db: Db, config: Config, adapters?: SourceAdapter[], opts: { deriveEvery?: number; relerMs?: number; parteMs?: number; uso?: () => UsoMaquina | undefined } = {}): Promise<IngestReport> {
  const report: IngestReport = { files: 0, linesRead: 0, inserted: 0, ignored: 0, runIds: [], orca: false };
  const changed = new Set<number>();

  // o Orca fica fora das transações (é assíncrono); na falha vale o último estado
  let orcaChanged = false;
  let orcaMudou = false;
  if (!adapters && config.orca_bin) {
    const inicio = performance.now();
    try {
      const jaLido = getMeta(db, "orca");
      const seen = JSON.parse(redactJson(await readOrca(config.orca_bin, jaLido ? (JSON.parse(jaLido) as OrcaState).workers : undefined))) as OrcaState;
      if (seen.items) {
        const guardado = getMeta(db, "orca");
        seen.items = await comHistorico(config.orca_bin, seen.items, guardado ? (JSON.parse(guardado) as OrcaState).items : undefined);
      }
      // lido depois do último await: a leve pode ter escrito no meio
      const antes = getMeta(db, "orca");
      const prev = antes ? (JSON.parse(antes) as OrcaState) : null;
      const state = JSON.stringify(mergeOrca(prev, tarefasDaCompleta(db, prev, seen, inicio)));
      orcaChanged = ligacoesDoOrca(state) !== ligacoesDoOrca(antes);
      orcaMudou = state !== antes;
      if (orcaMudou) setMeta(db, "orca", state);
      db.raw.prepare("DELETE FROM meta WHERE key IN ('orca_error_since', 'orca_ausente')").run();
    } catch (e) {
      // o Orca é opcional: ausente = o programa não existe (ENOENT) e nunca houve leitura guardada; o resto é falha
      if ((e as NodeJS.ErrnoException).code === "ENOENT" && getMeta(db, "orca") === undefined) {
        db.raw.prepare("DELETE FROM meta WHERE key = 'orca_error_since'").run();
        db.raw.prepare("INSERT OR REPLACE INTO meta VALUES ('orca_ausente', ?)").run(new Date().toISOString());
      } else {
        // falha de verdade: a marca de ausência de antes sai, para não mostrar duas situações ao mesmo tempo
        db.raw.prepare("DELETE FROM meta WHERE key = 'orca_ausente'").run();
        db.raw.prepare("INSERT OR IGNORE INTO meta VALUES ('orca_error_since', ?)").run(new Date().toISOString());
      }
    }
  }
  report.orca = orcaMudou;

  // uma vez só: os transcripts já lidos são relidos para trazer as mensagens `queued_command`; nada é apagado
  if ((adapters ?? [claudeCode]).includes(claudeCode) && getMeta(db, "tokenomics_queued_v1") === undefined) {
    // o cursor guarda o caminho redigido: o prefixo passa pela mesma redação
    const raiz = redact(join(config.claude_projects, "x")).slice(0, -1);
    db.raw.exec("BEGIN IMMEDIATE");
    try {
      db.raw.prepare("UPDATE cursor SET size = -1, tail = '' WHERE substr(path, 1, length(?1)) = ?1").run(raiz);
      setMeta(db, "tokenomics_queued_v1", new Date().toISOString());
      db.raw.exec("COMMIT");
    } catch (e) {
      db.raw.exec("ROLLBACK");
      throw e;
    }
  }

  const present = new Set<string>();
  // caminho redigido -> caminho real dos arquivos do Claude Code desta volta
  const listados = new Map<string, string>();
  // arquivos já lidos e sem mudança (stamp igual) não são abertos; banco mexido por fora invalida o mapa
  let memo = seenFiles.get(db);
  if (!memo || memo.sig !== cursorSig(db)) seenFiles.set(db, (memo = { sig: "", files: new Map() }));
  // com os adaptadores padrão, a Fábrica também lê os repositórios descobertos; a descoberta roda depois de as sessões Claude do ciclo entrarem no banco
  let cfg = config;
  const marcado = prepare(db, "SELECT inode, mtime FROM cursor WHERE path = ? AND size = -1");
  const relerMs = opts.relerMs ?? Infinity;
  let relendo = 0;
  let desde = performance.now();
  for (const adapter of adapters ?? [claudeCode, codex, fabrica]) {
    if (!adapters && adapter === fabrica) {
      const achados = await descobreRepos(db, config);
      cfg = { ...config, factory_repos: [...config.factory_repos, ...achados.repos], livros: achados.livros };
    }
    const write = writer(db, cfg, adapter.id, report, changed);
    for await (const path of adapter.files(cfg)) {
      // entre arquivos, nunca dentro de `ingestFile`: ali há transação aberta
      if (performance.now() - desde >= FATIA_MS) {
        await new Promise<void>((r) => setImmediate(r));
        desde = performance.now();
      }
      report.files++;
      // o stamp vem ANTES da leitura: linha escrita durante ela muda o stamp e é lida no ciclo seguinte
      const side = adapter.sidecarPath?.(path, config);
      const stamp = side ? `${stampOf(path)} ${stampOf(side)}` : stampOf(path);
      const known = memo.files.get(path);
      if (known && known.stamp === stamp) {
        present.add(known.shown);
        if (adapter === claudeCode) listados.set(known.shown, path);
        continue;
      }
      const shown = redact(path);
      present.add(shown);
      if (adapter === claudeCode) listados.set(shown, path);
      try {
        const releitura = soMarcado(marcado.get(shown), path);
        if (releitura && relendo > relerMs) continue; // fica para a próxima volta
        const comeco = performance.now();
        const inteiro = ingestFile(db, cfg, adapter, path, write, report, opts.parteMs);
        if (releitura) relendo += performance.now() - comeco;
        if (inteiro) memo.files.set(path, { stamp, shown });
        else memo.files.delete(path);
        // leitura que deu certo tira só a falha de leitura deste caminho (a linha 1 pode ser dado: o texto diz qual é)
        apagaFalhaDeLeitura(db, path);
      } catch (e) {
        memo.files.delete(path);
        // um arquivo ilegível não para os outros; o motivo não leva conteúdo
        const code = (e as NodeJS.ErrnoException).code ?? "erro";
        // ENOENT: o arquivo sumiu entre a listagem e a leitura, e não há o que registrar
        if (code === "ENOENT") apagaFalhaDeLeitura(db, path);
        else db.raw.prepare("INSERT OR REPLACE INTO ingest_issue VALUES (?, 1, ?, 0)").run(path, `falha ao ler o arquivo (${String(code)})`);
      }
    }
  }

  // caminho redigido não abre: vale o que a listagem deste ciclo achou
  const gone = (path: string) => Number(!present.has(path) && !existsSync(path));
  const cursorRemoved = db.raw.prepare("UPDATE cursor SET removed = ? WHERE path = ?");
  for (const c of db.raw.prepare("SELECT path, removed FROM cursor").all() as any[]) {
    const removed = gone(c.path);
    if (removed !== Number(c.removed)) cursorRemoved.run(removed, c.path);
  }
  const mark = db.raw.prepare("UPDATE run SET origin_removed = ? WHERE id = ?");
  for (const r of db.raw.prepare("SELECT id, src_path, origin_removed FROM run WHERE src_path IS NOT NULL").all() as any[]) {
    const removed = gone(r.src_path);
    if (removed !== Number(r.origin_removed)) {
      mark.run(removed, r.id);
      changed.add(Number(r.id));
    }
  }

  // falha de leitura de arquivo que deixou de existir sai nesta mesma passada; linha de dado nunca sai
  for (const f of db.raw.prepare(`SELECT DISTINCT path FROM ingest_issue WHERE line = 1 AND ${FALHA_DE_LEITURA}`).all() as { path: string }[]) {
    if (gone(f.path)) apagaFalhaDeLeitura(db, f.path);
  }

  // a configuração também muda o que é derivado, mesmo sem arquivo novo; só o hash vai ao banco
  const derivedFrom = sha(JSON.stringify(config.billing_override));
  const configMudou = derivedFrom !== getMeta(db, "derived_config");
  // o registro de nascimento muda o que é derivado sem arquivo de sessão novo: vale o conteúdo lido
  const nascimentosFrom = sha(JSON.stringify(lerNascimentos(config.nascimentos)));
  const nascimentosMudou = nascimentosFrom !== getMeta(db, "nascimentos_sha");
  // Consulta a fonte oficial antes de decidir se há derive; uma prova nova pode chegar com transcripts quietos.
  const workerProvasMudaram = config.orca_bin ? await sincronizarWorkerShow(db, config.orca_bin) : false;
  const ultimo = derivados.get(db);
  const every = opts.deriveEvery ?? 0;
  // só linhas novas em sessões Claude Code que já existiam esperam o intervalo; execução nova, Codex, Fábrica, Orca, configuração ou nascimento não
  const soSessoesAntigas = () => !orcaChanged && !configMudou && !nascimentosMudou && !workerProvasMudaram && maxRunId(db) === ultimo?.maxId && [...changed].every((id) => fonteDe(db, id) === "claude-code");
  if (changed.size || orcaChanged || configMudou || nascimentosMudou || workerProvasMudaram || ultimo?.pendente) {
    // sem `deriveEvery` nada espera; com ele, espera o intervalo se só há sessões antigas, senão só o que a volta cara pede
    const espera = every > 0 && ultimo ? esperaDoDerive(ultimo.ms, soSessoesAntigas() ? every : 0) : 0;
    if (ultimo && Date.now() - ultimo.at < espera) {
      // a novidade fica pendente e deriva sozinha quando a espera passa; as linhas já estão no banco
      if (changed.size || orcaChanged || workerProvasMudaram) ultimo.pendente = true;
      // enquanto o derive espera, o registro e as execuções novas valem já; roda só quando a marca desde o último derive mudou
      const marca = marcaDaDeclaracao(db, nascimentosFrom, ultimo.maxId);
      if (marca !== ultimo.marca) {
        db.raw.exec("BEGIN IMMEDIATE");
        try {
          for (const id of declaraNaHora(db, config, ultimo.maxId)) changed.add(id);
          db.raw.exec("COMMIT");
        } catch (e) {
          db.raw.exec("ROLLBACK");
          throw e;
        }
        ultimo.marca = marca;
      }
    } else {
      const orca = getMeta(db, "orca");
      const snapshot = () => db.raw.prepare("SELECT id, billing, kind FROM run").all() as any[];
      const before = new Map(snapshot().map((r) => [r.id, `${r.billing} ${r.kind}`]));
      const inicio = Date.now();
      db.raw.exec("BEGIN IMMEDIATE");
      try {
        // o que o Orca já mostrou é histórico, mesmo com o Orca desligado depois
        derive(db, config, orca ? (JSON.parse(orca) as OrcaState) : null);
        setMeta(db, "derived_config", derivedFrom);
        setMeta(db, "nascimentos_sha", nascimentosFrom);
        db.raw.exec("COMMIT");
      } catch (e) {
        db.raw.exec("ROLLBACK");
        throw e;
      }
      const maxId = maxRunId(db);
      derivados.set(db, { at: Date.now(), maxId, pendente: false, ms: Date.now() - inicio, marca: marcaDaDeclaracao(db, nascimentosFrom, maxId) });
      for (const r of snapshot()) if (before.get(r.id) !== `${r.billing} ${r.kind}`) changed.add(Number(r.id));
    }
  }
  memo.sig = cursorSig(db);
  setMeta(db, "last_ingest", JSON.stringify({ at: new Date().toISOString(), files: report.files, linesRead: report.linesRead }));
  report.runIds = [...changed];
  // depois do derive: o evento não muda aresta nenhuma, e o id só avisa a tela
  if (opts.relerMs !== undefined) {
    const lidas = releAntigas(db, cfg, listados, writer(db, cfg, claudeCode.id, report, new Set()), opts.uso ?? leUsoMaquina);
    report.runIds = [...new Set([...report.runIds, ...lidas])];
  }
  return report;
}
