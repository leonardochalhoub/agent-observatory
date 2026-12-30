import { createHash } from "node:crypto";
import { readdirSync, realpathSync, statSync, type Dirent } from "node:fs";
import { join, sep } from "node:path";
import type { Config } from "../config";
import type { Db } from "../db";
import type { Provider, Tokens } from "../types";

export type Row =
  | {
      kind: "run";
      externalId: string;
      project?: string;
      startedAt?: string | null;
      v1StartedAt?: string | null;
      endedAt?: string | null;
      runKind?: "main" | "subagent" | "bot" | "fabrica_role";
      role?: string;
      name?: string;
      title?: string;
      cwd?: string;
      branch?: string;
      taskId?: string;
      parentExternalId?: string;
      toolUseId?: string;
      billing?: "subscription" | "api";
      /** null limpa o resultado anterior */
      outcome?: "done" | "failed" | null;
      inferred?: boolean;
      /** agentes que o medidor declara (`agentes` de factory/runs.jsonl); ausente = a linha não traz */
      declarado?: unknown[];
      /** `agent-setting` do transcript: o agente com que a sessão foi aberta */
      agentSetting?: string;
      /** `derived-from` do transcript: JSON de `[{id, via}]` */
      derivedFrom?: string;
    }
  | {
      kind: "usage";
      runExternalId: string;
      callId: string;
      /** requestId da API: liga a linha do transcript à do registro model-calls */
      requestId?: string | null;
      /** finalidade da chamada do registro (attachment.source cru); null no transcript */
      purpose?: string | null;
      provider: Provider;
      model: string | null;
      at: string | null;
      tokens: Tokens;
      speed?: string | null;
      geo?: string | null;
      /** effort lido da fonte nesta chamada; null = a fonte não trouxe (nunca presumido) */
      effort?: string | null;
    }
  | { kind: "event"; runExternalId: string; type: string; name?: string | null; body: string; at?: string | null; key: string; ref?: string | null; error?: boolean }
  | { kind: "decision"; runExternalId: string; who: string; what: string; why: string | null; evidenceRef: string; at: string | null; taskId: string; line?: number; /** caminho que entra na chave no lugar do arquivo lido (o repositório, para cada worktree) */ origem?: string }
  | { kind: "edge"; from: string; to: string; edge: "spawn" | "participated"; evidence: string; inferred: boolean }
  | { kind: "judgment"; runExternalId: string; verdict: string | null; passes: number | null; judgeType: string | null; judgeTemperature: number | null }
  | { kind: "cost"; runExternalId: string; model: string; costUsd: number | null; input: number | null; output: number | null; cacheWrite: number | null; cacheRead: number | null }
  | { kind: "drop-fallback"; runExternalId: string }
  | { kind: "ignored"; reason: string }
  | { kind: "issue"; reason: string };

export interface ParseCtx {
  path: string;
  line: number;
  db: Db;
  config: Config;
  /** memória por arquivo, persistida junto do cursor */
  state: Record<string, any>;
}

export interface SourceAdapter {
  id: string;
  files(config: Config): Iterable<string> | AsyncIterable<string>;
  parseLine(line: string, ctx: ParseCtx): Row[];
  /** arquivo lido inteiro (md, json) em vez de linha a linha */
  whole?(path: string): boolean;
  /** dados de um arquivo vizinho, relidos quando o principal é lido */
  sidecar?(path: string, config: Config): Row[];
  /** caminho do vizinho que `sidecar` lê */
  sidecarPath?(path: string, config: Config): string | null;
}

/** SHA-1 do texto em hexadecimal. */
export const sha = (s: string) => createHash("sha1").update(s).digest("hex");
/** O valor se for texto não vazio; senão `undefined`. */
export const text = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);
/** O valor se for inteiro de zero para cima; senão `null`. */
export const count = (v: unknown): number | null => (Number.isSafeInteger(v) && (v as number) >= 0 ? (v as number) : null);
/** O valor se for objeto simples; senão um objeto vazio. */
export const obj = (v: unknown): Record<string, any> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, any>) : {});
/** Primeiro id de tarefa (`T-AAAAMMDD-...`) no texto, ou `undefined`. */
export const taskIdIn = (s: string | undefined) => s?.match(/T-\d{8}-[a-z0-9]+(?:-[a-z0-9]+)*/)?.[0];

/** ISO UTC com milissegundos; sem fuso ou inválido não é um instante. */
export function instant(v: unknown): string | null {
  if (typeof v !== "string" || !/T.*(Z|[+-]\d{2}:?\d{2})$/.test(v)) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

/** Entradas de uma pasta; vazio se ela não abrir. */
const entries = (dir: string): Dirent[] => {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch {
    return []; // raiz ausente
  }
};

/** Subpastas de verdade: symlink de pasta nunca é seguido. */
export const dirs = (dir: string) => entries(dir).filter((e) => e.isDirectory()).map((e) => join(dir, e.name));

/** Arquivos que casam com `name` e cujo realpath continua dentro de `root`. */
export function filesIn(dir: string, root: string, name: RegExp): string[] {
  return entries(dir)
    .filter((e) => (e.isFile() || e.isSymbolicLink()) && name.test(e.name))
    // arquivo comum já está dentro da raiz (`dirs` não segue symlink de pasta); só o symlink é conferido
    .filter((e) => e.isFile() || inside(join(dir, e.name), root))
    .map((e) => join(dir, e.name));
}

/** Diz se o caminho real é um arquivo dentro da raiz; falso se não der para ler. */
export function inside(path: string, root: string): boolean {
  try {
    return realpathSync.native(path).startsWith(realpathSync.native(root) + sep) && statSync(path).isFile();
  } catch {
    return false;
  }
}
