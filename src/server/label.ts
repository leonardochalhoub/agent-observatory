// Nome legível e projeto curto de uma execução, calculados na leitura.
import { redact } from "./redact";

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const PREAMBLE = /^(You are working inside Orca|Please carry out this task from my Orca coordinator)/;
const TASK = "=== TASK ===";

// bloco sem outro igual dentro; repetir tira os aninhados de dentro para fora
const BLOCK = /<([A-Za-z][\w-]*)\b[^>]*>(?:(?!<\1\b)[\s\S])*?<\/\1\b[^>]*>/g;
function withoutBlocks(text: string): string {
  // a marca "<>" mantém a regra: linha que começa em tag não conta, nem o resto dela
  const next = text.replace(BLOCK, "<>");
  return next === text ? text : withoutBlocks(next);
}

const usable = (s: string | null | undefined) => {
  const t = s?.trim();
  return t && t !== "Home" && !UUID.test(t) ? t : null;
};

/** 1ª linha do pedido, sem o que foi injetado em volta dele. */
/** Mensagem do Codex que é só contexto injetado: blocos e o cabeçalho do AGENTS.md. */
export const injected = (message: string) =>
  withoutBlocks(message).split("\n").every((l) => ["", "<>"].includes(l.trim()) || l.startsWith("# AGENTS.md instructions"));

function requestLine(message: string): string | null {
  // tira os blocos antes de procurar o TASK: um despacho citado dentro deles não é o pedido
  const bare = withoutBlocks(message);
  const at = bare.indexOf(TASK);
  const text = (at < 0 ? bare : bare.slice(at + TASK.length)).trim();
  if (at < 0 && PREAMBLE.test(text)) return null;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    // o cabeçalho que o Codex injeta antes das instruções não é pedido
    if (!line || line.startsWith("<") || line.startsWith("=") || line.startsWith("# AGENTS.md instructions")) continue;
    const clean = line.replace(/^#+\s*/, "");
    if (clean) return clean;
  }
  return null;
}

export function labelOf(
  run: { name: string | null; title: string | null; role: string | null; kind: string; startedAt: string | null },
  firstMessage: string | null,
  repo: string,
): string {
  // redige o texto inteiro antes de escolher a linha e de cortar
  const found = usable(run.name) ?? usable(run.title) ?? usable(firstMessage && requestLine(redact(firstMessage)));
  const role = usable(run.role);
  let label: string;
  if (found) label = run.kind === "bot" && role ? `${role} · ${found}` : found;
  else {
    const time = run.startedAt && new Date(run.startedAt).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
    label = [role ?? "sessão", repo, time].filter(Boolean).join(" · ");
  }
  return redact(label).slice(0, 80);
}

export function repoOf(cwd: string | null, project: string): string {
  if (cwd) {
    const workspace = /\/orca\/workspaces\/([^/]+)/.exec(cwd);
    if (workspace) return workspace[1]!;
    const bot = /\/\.orca\/bots\/([^/]+)/.exec(cwd);
    if (bot) return `bot ${bot[1]}`;
    if (/\/cvg-(wt|judge)-/.test(cwd)) return "cópia temporária";
  }
  return cwd?.split("/").filter(Boolean).pop() || project || "não registrado";
}
