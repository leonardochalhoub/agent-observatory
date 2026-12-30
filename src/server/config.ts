import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

/** Registro (`factory/runs.jsonl`) de um worktree, achado pela ingestão; `repo` é o repositório que ele representa. */
export interface Livro {
  arquivo: string;
  repo: string;
}

export interface Config {
  port: number;
  claude_projects: string;
  codex_roots: string[];
  codex_state: string | null;
  factory_repos: string[];
  orca_bin: string | null;
  /** Pasta de dados do Orca, onde ficam os arquivos que avisam mudança de tarefa; null desliga o aviso. */
  orca_dados: string | null;
  default_project_filter: string[];
  timezone: "America/Sao_Paulo";
  max_body_bytes: number;
  billing_override: Record<string, "api" | "subscription">;
  /** Registro global de nascimento dos executores (JSON Lines); null desliga. */
  nascimentos: string | null;
  /** Se um comentário do dono pedido avisa o bot dono pelo Orca; ausente vale verdadeiro. */
  avisar_bot: boolean;
  /** Registros dos worktrees: só a ingestão preenche; ausente fora dela. */
  livros?: Livro[];
}

/** Troca o `~` inicial pela pasta pessoal. */
const home = (p: string) => (p === "~" || p.startsWith("~/") ? join(homedir(), p.slice(1)) : p);

/** Lê e valida o arquivo de configuração, aplicando os padrões; lança erro com o campo inválido. */
export function loadConfig(path: string = process.env.OBS_CONFIG || "config/observatory.json"): Config {
  const raw: unknown = JSON.parse(readFileSync(path, "utf8"));
  /** Lança o erro de configuração inválida no campo dado. */
  const bad = (key: string): never => {
    throw new Error(`configuração inválida em ${path}: ${key}`);
  };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) bad("raiz");
  const o = raw as Record<string, unknown>;

  /** Exige texto não vazio no campo. */
  const str = (key: string, v: unknown): string => (typeof v === "string" && v ? v : bad(key));
  /** Lista de textos do campo, ou o padrão se ausente. */
  const list = (key: string, def: string[]): string[] => {
    const v = o[key] ?? def;
    return Array.isArray(v) ? v.map((x) => str(key, x)) : bad(key);
  };
  /** Exige inteiro de 1 a `max`. */
  const int = (key: string, v: unknown, max: number): number =>
    Number.isInteger(v) && (v as number) > 0 && (v as number) <= max ? (v as number) : bad(key);
  /** Caminho absoluto, com `~` expandido. */
  const dir = (p: string) => resolve(home(p));
  // null desliga; ausente usa o padrão (com ~ expandido, como o valor dado)
  /** Caminho opcional: `null` desliga, ausente usa o padrão. */
  const optional = (key: string, def: string | null): string | null =>
    o[key] === null ? null : o[key] === undefined ? (def === null ? null : home(def)) : home(str(key, o[key]));

  const billing = o.billing_override ?? {};
  if (typeof billing !== "object" || Array.isArray(billing)) bad("billing_override");
  if (!Object.values(billing as object).every((v) => v === "api" || v === "subscription")) bad("billing_override");
  if ((o.timezone ?? "America/Sao_Paulo") !== "America/Sao_Paulo") bad("timezone");
  const avisarBot = o.avisar_bot === undefined ? true : o.avisar_bot;
  if (typeof avisarBot !== "boolean") bad("avisar_bot");

  return {
    port: int("port", process.env.PORT ? Number(process.env.PORT) : (o.port ?? 4317), 65535),
    claude_projects: dir(str("claude_projects", o.claude_projects ?? "~/.claude/projects")),
    codex_roots: list("codex_roots", ["~/.codex/sessions", "~/.codex/archived_sessions"]).map(dir),
    codex_state: optional("codex_state", null),
    factory_repos: list("factory_repos", []).map(dir),
    orca_bin: optional("orca_bin", "orca"),
    orca_dados: optional("orca_dados", "~/.orca"),
    default_project_filter: list("default_project_filter", []),
    timezone: "America/Sao_Paulo",
    max_body_bytes: int("max_body_bytes", o.max_body_bytes ?? 32768, Number.MAX_SAFE_INTEGER),
    billing_override: billing as Config["billing_override"],
    nascimentos: optional("nascimentos", "~/.local/state/fabrica/nascimentos.jsonl"),
    avisar_bot: avisarBot as boolean,
  };
}
