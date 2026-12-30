// Nome e projeto curto de uma execução, calculados na leitura. O texto livre não é limpo nem reescrito.
import { formatDateTime } from "../lib/period";
import { redact } from "./redact";

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

// o que o Codex injeta: só as pontas são olhadas, o miolo não é interpretado (pode citar as próprias tags)
const STARTS = /^(<environment_context>|<user_instructions>|<INSTRUCTIONS>|# AGENTS\.md instructions)/;
const ENDS = /<\/(environment_context|user_instructions|INSTRUCTIONS)>$/;
/** Mensagem do Codex que é só contexto injetado: começa e termina por um bloco da lista fechada. */
export const injected = (message: string) => STARTS.test(message.trim()) && ENDS.test(message.trim());

/** "Home" é pasta e UUID é identificador: não são título. */
const registered = (title: string | null) => {
  const whole = title && redact(title).trim();
  return whole && whole !== "Home" && !UUID.test(title) ? whole : null;
};

// F10: id de Task-Spec (T-AAAAMMDD-slug); o ciclo (-c2, -d) é tentativa da mesma folha, não outra folha
const TASK = /T-\d{8}-[a-z0-9]+(?:-[a-z0-9]+)*/;
const CICLO = /-(c\d+|d)$/;
const BRIEF = /tasks\/(T-\d{8}-[a-z0-9]+(?:-[a-z0-9]+)*)\.md/;
const EXECUTOR = /^You are executing ONE/;
const JUIZ = /^You are an adversarial verifier/;
const JUIZ_DIRETRIZES = /^You are a guideline judge/;
// prompt de persona ("You are a helpful…"): não é nome. "You are working inside Orca." segue como veio (guarda)
const PERSONA = /^You are an? /;
// F10b: texto de máquina sem id com hífen: id com data sem slug, "Converge task" e "Exit Check" (sufixo ou no meio)
const MAQUINA = /\bT-\d{8}(?![-\w])|\bConverge task\b|\bExit Check\b/;

/** Título de máquina: tira o id sem slug, o processo e o Exit Check final; hífen vira espaço; vazio não deixa nome. */
function limpa(linha: string): string | null {
  const palavras = linha
    .replace(/\bT-\d{8}(?![-\w])/g, " ")
    .replace(/\bConverge task\b/g, " ")
    .replace(/(?:\s*\bC\d+)?\s*\bExit Check(?:\s+\w+)?\s+failure$/, " ")
    .replace(/\s*\bExit Check$/, " ")
    .replace(/\bExit Check\b/g, "Conferência final")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return palavras ? palavras.charAt(0).toUpperCase() + palavras.slice(1) : null;
}

export interface OpcoesDoRotulo {
  /** `task_id -> titulo` do medidor da fábrica (runs.jsonl) */
  titulos?: ReadonlyMap<string, string>;
  /** papel do bot (Orca) quando a sessão é de bot */
  role?: string | null;
}

/** Nome da folha: o título do medidor quando é conhecido; senão as palavras do id (sem data nem ciclo). */
function folha(id: string, titulos?: ReadonlyMap<string, string>): string {
  const base = id.replace(CICLO, "");
  return titulos?.get(id) ?? titulos?.get(base) ?? `Tarefa da fábrica: ${base.replace(/^T-\d{8}-/, "").replace(/-/g, " ")}`;
}

/** 1ª linha não vazia, depois de redigir o texto inteiro. */
const primeira = (texto: string) => redact(texto).split("\n").map((l) => l.trim()).find(Boolean) ?? null;

/**
 * Regra de máquina sobre a 1ª linha. Devolve o nome limpo; null se a regra não deixa nome (o rótulo cai no
 * fallback de origem); undefined se nenhuma regra se aplica e o texto segue igual.
 */
function regra(texto: string, { titulos, role }: OpcoesDoRotulo): string | null | undefined {
  const linha = primeira(texto);
  if (!linha) return null;
  // pedido do executor da fábrica: a folha é a do `tasks/T-….md` do próprio pedido; sem ela, não há nome
  if (EXECUTOR.test(linha)) {
    const id = BRIEF.exec(redact(texto))?.[1];
    return id ? folha(id, titulos) : null;
  }
  // brief do executor da fábrica: `Tarefa: <titulo>`
  const semTarefa = linha.replace(/^Tarefa: /, "");
  const id = TASK.exec(semTarefa)?.[0];
  if (id) return folha(id, titulos); // o id manda: os sufixos de processo (task, exit check, eval_N failure) saem junto
  if (JUIZ.test(semTarefa)) return "Juiz: confere a entrega";
  if (JUIZ_DIRETRIZES.test(semTarefa)) return "Juiz: confere as diretrizes";
  if (PERSONA.test(semTarefa)) return null;
  if (/^\[Orca/.test(semTarefa)) return role ? `Bot ${role}` : "Sessão de bot";
  if (MAQUINA.test(semTarefa)) return limpa(semTarefa);
  return semTarefa === linha ? undefined : semTarefa;
}

/** Nome ou título: a regra, ou o texto como está (título com várias linhas sai inteiro). */
function doNome(texto: string | null, opcoes: OpcoesDoRotulo): string | null {
  if (!texto) return null;
  const r = regra(texto, opcoes);
  return r === undefined ? texto : r || null;
}

/** Pedido: a regra, ou a 1ª linha. */
function doPedido(texto: string | null, opcoes: OpcoesDoRotulo): string | null {
  if (!texto) return null;
  const r = regra(texto, opcoes);
  return r === undefined ? primeira(texto) : r || null;
}

/** Nome de tela da execução (nome, título, primeiro pedido ou fonte e data), redigido e com até 80 caracteres. */
export function labelOf(
  run: { name: string | null; title: string | null; source: string; startedAt: string | null },
  firstRequest: string | null,
  repo: string,
  opcoes: OpcoesDoRotulo = {},
): string {
  // na Fábrica o nome é o papel (supervisor, executor, juiz), não um título
  const found = doNome(run.source === "fabrica" ? null : registered(run.name), opcoes) ?? doNome(registered(run.title), opcoes) ?? doPedido(firstRequest, opcoes);
  // F12b: o supervisor sem título nem pedido é o registro do medidor, sem sessão real; executor e juiz seguem "Fábrica"
  const fabrica = run.name === "supervisor" ? "Registro da fábrica sem sessão" : "Fábrica";
  const source = run.source === "codex" ? "Codex" : run.source === "fabrica" ? fabrica : "Claude";
  const label = found ?? [source, repo, run.startedAt && formatDateTime(new Date(run.startedAt))].filter(Boolean).join(" · ");
  // corta por caractere, sem partir emoji
  return Array.from(redact(label)).slice(0, 80).join("");
}

/** O projeto pela pasta: workspace do Orca, bot, cópia temporária ou o último nome; sem nada, `não registrado`. */
export function repoOf(cwd: string | null, project: string): string {
  if (cwd) {
    const workspace = /\/orca\/workspaces\/([^/]+)/.exec(cwd);
    if (workspace) return workspace[1]!;
    const bot = /\/\.orca\/bots\/([^/]+)/.exec(cwd);
    if (bot) return `bot ${bot[1]}`;
    // executor do loop ligado ao supervisor leva o repositório dele como projeto (derive); solto, a pasta temporária
    if (/\/cvg-(wt|judge)-/.test(cwd)) return project && !/cvg-(wt|judge)-/.test(project) ? project : "cópia temporária";
  }
  return cwd?.split("/").filter(Boolean).pop() || project || "não registrado";
}
