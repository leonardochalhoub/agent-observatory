// Nome legível e projeto curto de uma execução, calculados na leitura.
import { redact } from "./redact";

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const PREAMBLE = /^(You are working inside Orca|Please carry out this task from my Orca coordinator)/;
const TASK = "=== TASK ===";

// bloco sem outro igual dentro; repetir tira os aninhados de dentro para fora
const BLOCK = /<([A-Za-z][\w-]*)\b[^>]*>(?:(?!<\1\b)[\s\S])*?<\/\1\b[^>]*>/g;
/** Onde havia um bloco: linha que começa por ele não conta. */
const GONE = "\u0000";
function withoutBlocks(text: string): string {
  // a tag autofechada sai antes: não abre nem fecha bloco
  const next = text.replace(/<[A-Za-z][\w.-]*\b[^<>]*\/>/g, GONE).replace(BLOCK, GONE);
  return next === text ? text : withoutBlocks(next);
}

/** Linhas do texto, já sem os blocos, que podem ser um pedido. */
const spoken = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    // o cabeçalho que o Codex injeta antes das instruções também não é pedido
    .filter((l) => !/^([<=\u0000]|# AGENTS\.md instructions)/.test(l))
    // só os espaços em volta do bloco que saiu se juntam; o resto do pedido fica como foi escrito
    .map((l) => l.replace(/[ \t]*(\u0000[ \t]*)+/g, " ").trim().replace(/^#+\s*/, ""))
    .filter(Boolean);

const usable = (s: string | null | undefined) => {
  const t = s?.trim();
  return t && t !== "Home" && !UUID.test(t) ? t : null;
};

/** O que o Codex injeta antes do pedido: lista fechada, para não confundir com marcação colada pelo usuário. */
const INJECTED = /<(environment_context|user_instructions|INSTRUCTIONS)>[\s\S]*?<\/\1>|^# AGENTS\.md instructions.*$/gm;
/** Mensagem do Codex que é só contexto injetado. */
export const injected = (message: string) => message.replace(INJECTED, "").trim() === "";

/** 1ª linha do pedido, sem o que foi injetado em volta dele. */
function requestLine(message: string): string | null {
  // tira os blocos antes de procurar o TASK: um despacho citado dentro deles não é o pedido
  const bare = withoutBlocks(message);
  const at = bare.indexOf(TASK);
  const lines = spoken(at < 0 ? bare : bare.slice(at + TASK.length));
  if (at < 0 && lines[0] && PREAMBLE.test(lines[0])) return null;
  return lines[0] ?? null;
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
