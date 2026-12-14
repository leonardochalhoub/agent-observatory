// Nome legível e projeto curto de uma execução, calculados na leitura.
import { redact } from "./redact";

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const PREAMBLE = /^(You are working inside Orca|Please carry out this task from my Orca coordinator)/;
const TASK = "=== TASK ===";

const usable = (s: string | null | undefined) => {
  const t = s?.trim();
  return t && t !== "Home" && !UUID.test(t) ? t : null;
};

/** 1ª linha do pedido, sem o que foi injetado em volta dele. */
function requestLine(message: string): string | null {
  // tira os blocos antes de procurar o TASK: um despacho citado dentro deles não é o pedido
  const bare = message.replace(/<([A-Za-z][\w-]*)\b[^>]*>[\s\S]*?<\/\1\b[^>]*>/g, "");
  const at = bare.indexOf(TASK);
  const text = (at < 0 ? bare : bare.slice(at + TASK.length)).trim();
  if (at < 0 && PREAMBLE.test(text)) return null;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("<") || line.startsWith("=")) continue;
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
