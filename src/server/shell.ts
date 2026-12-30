// O comando de shell é uma invocação de `codex exec` e mais nada? Usado pela ingestão e pela reconciliação.
// Não interpreta shell (o bash não se deixa analisar estaticamente): aceita só a forma fechada abaixo, em que nada
// além do Codex imprime texto, então um id de sessão na saída é dele. O resto perde a aresta e vira "participou".

const SLACK_MS = 5_000;

/** A sessão que o comando criou começa entre a chamada e o resultado: id antigo lido de um log não é filho. */
export function startedDuring(start: string | null | undefined, called: string | null | undefined, returned: string | null | undefined): boolean {
  if (!start || !called || !returned) return false;
  return Date.parse(start) >= Date.parse(called) - SLACK_MS && Date.parse(start) <= Date.parse(returned) + SLACK_MS;
}

// ARG: palavra sem metacaractere, '…' ou "…" sem expansão, um dos três e sem emendar.
// Sem pipe nem `2>/dev/null`: o cabeçalho com o id próprio sai no stderr e precisa chegar inteiro à saída.
const ARG = String.raw`(?:[\w./=:,@%+-]+|'[^']*'|"[^"$\x60\\]*")`;
const GAP = String.raw`[ \t]+`;
// com `--json` o id próprio não sai como `session id:`; um que apareça é de outra coisa
const NOT_JSON = String.raw`(?!['"]?--(?:experimental-)?json)`;
// `resume` continua uma sessão que já existia: o id que sai não é de uma criada por este comando
const NOT_RESUME = String.raw`(?!(?:resume|'resume'|"resume")(?![^ \t]))`;
const CODEX = new RegExp(
  `^(?:cd${GAP}${ARG}${GAP}&&${GAP})?(?:[A-Za-z_]\\w*=${ARG}${GAP})*(?:timeout${GAP}\\d+[smh]?${GAP})?` +
    `codex${GAP}(?:exec|e)(?:${GAP}${NOT_JSON}${NOT_RESUME}${ARG})*(?:${GAP}2>&1)?$`,
);

/** Diz se o comando é só uma invocação de `codex exec`, na forma fechada aceita. */
export const runsCodexExec = (command: string): boolean => CODEX.test(command.trim());
