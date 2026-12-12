// O comando de shell executa `codex exec`? Lê a linha como o shell (aspas, comentários, heredoc, operadores,
// substituições) e olha só a posição de programa. Usado pela ingestão e pela reconciliação.
// Não expande variáveis, alias nem scripts: nesses casos não há prova e não sai aresta.
// `true || …` e `false && …` literais não executam; itens de array `x=(…)` não são comandos.
// Ramo de `if`/`while`/`until` com condição literal que não o escolhe não executa; corpo de função só é definido, não rodado.

const SLACK_MS = 5_000;

/** A sessão que o comando criou começa entre a chamada e o resultado: id antigo lido de um log não é filho. */
export function startedDuring(start: string | null | undefined, called: string | null | undefined, returned: string | null | undefined): boolean {
  if (!start || !called || !returned) return false;
  return Date.parse(start) >= Date.parse(called) - SLACK_MS && Date.parse(start) <= Date.parse(returned) + SLACK_MS;
}

/** Estado de saída de um comando literal; null = só executando para saber. */
const literal = (words: string[]) => (words.length !== 1 ? null : words[0] === "true" || words[0] === ":" ? true : words[0] === "false" ? false : null);

/**
 * Lê comandos simples (listas de palavras) de `src` a partir de `i`, até `close`; devolve onde parou.
 * `array`: as palavras deste nível são itens, não comandos (as substituições dentro continuam executando).
 */
function scan(src: string, i: number, close: string, out: string[][], array = false): number {
  let words: string[] = [];
  let word: string | null = null;
  let redirect = false; // a próxima palavra é o alvo de um redirecionamento
  const heredocs: { end: string; tabs: boolean }[] = [];
  const add = (s: string) => (word = (word ?? "") + s);
  const endWord = () => {
    if (word !== null && !redirect) words.push(word);
    if (word !== null) redirect = false;
    word = null;
  };
  // lista `&&`/`||`: operador antes do comando atual, estado até ali e chaves de um grupo que não executa
  let op = ";";
  let status: boolean | null = null;
  let previous = false;
  let grouped = false;
  let braces = 0;
  // `if`/`while`/`until` abertos: `dead` = o ramo atual não executa (condição literal que o descarta)
  const ctx: { kind: string; phase: string; cond: boolean | null; taken: boolean; dead: boolean }[] = [];
  let definingFunction = false; // o próximo corpo (`{ … }` ou `( … )`) só define uma função
  const skipped = () => braces > 0 || ctx.some((c) => c.dead) || (op === "&&" ? status === false : op === "||" ? status === true : op === "|" && previous);
  const sink = () => (skipped() || definingFunction ? [] : out);
  const endCommand = (then = ";") => {
    endWord();
    redirect = false;
    // quebra de linha depois de `&&`, `||` ou `|` continua a lista
    if (!words.length && !grouped && then === "\n") return;
    // palavras de controle no começo do comando; o resto é o comando de fato
    while (words.length && !array) {
      const k = words[0]!;
      const cur = ctx.at(-1);
      if (k === "if" || k === "while" || k === "until") ctx.push({ kind: k, phase: "cond", cond: null, taken: false, dead: false });
      else if (cur && k === "then" && cur.kind === "if") Object.assign(cur, { phase: "body", dead: cur.taken || cur.cond === false });
      else if (cur && k === "elif" && cur.kind === "if") Object.assign(cur, { taken: cur.taken || cur.cond === true, phase: "cond", cond: null, dead: cur.taken || cur.cond === true });
      else if (cur && k === "else" && cur.kind === "if") Object.assign(cur, { taken: cur.taken || (cur.phase === "body" && cur.cond === true), phase: "else", dead: cur.taken || (cur.phase === "body" && cur.cond === true) });
      else if (cur && k === "fi" && cur.kind === "if") ctx.pop();
      else if (cur && k === "do" && cur.kind !== "if") Object.assign(cur, { phase: "body", dead: (cur.kind === "while" && cur.cond === false) || (cur.kind === "until" && cur.cond === true) });
      else if (cur && k === "done" && cur.kind !== "if") ctx.pop();
      else break;
      words = words.slice(1);
    }
    let skip = skipped();
    if (!array && words[0] === "function") {
      skip = true;
      if (words.includes("{")) braces++;
      else definingFunction = true;
    } else if (definingFunction) {
      skip = true;
      definingFunction = false;
      if (words[0] === "{") braces++;
    } else if (skip && words[0] === "{") braces++;
    else if (braces && words[0] === "}") braces--;
    if (!skip) {
      if (words.length && !array) out.push(words);
      status = grouped ? null : literal(words);
      const cur = ctx.at(-1);
      if (cur?.phase === "cond" && words.length) cur.cond = status;
    }
    previous = skip;
    op = then;
    words = [];
    grouped = false;
  };

  while (i < src.length) {
    const c = src[i]!;
    const next = src[i + 1] ?? "";
    if (c === close) break;
    if (c === "\\") {
      if (next !== "\n") add(next);
      i += 2;
    } else if (c === "'") {
      const end = src.indexOf("'", i + 1);
      add(src.slice(i + 1, end < 0 ? src.length : end));
      i = end < 0 ? src.length : end + 1;
    } else if (c === '"') {
      add("");
      for (i++; i < src.length && src[i] !== '"'; i++) {
        if (src[i] === "\\" && '"\\$`\n'.includes(src[i + 1] ?? " ")) add(src[++i] === "\n" ? "" : src[i]!);
        else if (src[i] === "$" && src[i + 1] === "(") i = scan(src, i + 2, ")", sink());
        else if (src[i] === "`") i = scan(src, i + 1, "`", sink());
        else add(src[i]!);
      }
      i++;
    } else if (c === "$" && next === "(") {
      i = scan(src, i + 2, ")", sink()) + 1;
      add("$()");
    } else if (c === "`") {
      i = scan(src, i + 1, "`", sink()) + 1;
      add("``");
    } else if (c === "#" && word === null) {
      while (i < src.length && src[i] !== "\n") i++;
    } else if (c === " " || c === "\t") {
      endWord();
      i++;
    } else if (c === "<" && next === "<" && src[i + 2] !== "<") {
      endWord();
      i += 2;
      const tabs = src[i] === "-";
      if (tabs) i++;
      while (src[i] === " " || src[i] === "\t") i++;
      let end = "";
      for (; i < src.length && !" \t\n;&|<>()".includes(src[i]!); i++) if (!"'\"\\".includes(src[i]!)) end += src[i];
      heredocs.push({ end, tabs });
    } else if (c === "<" || c === ">" || (c === "&" && next === ">")) {
      if (word !== null && Number.isInteger(Number(word))) word = null; // descritor: `2>`
      endWord();
      while (i < src.length && "<>&|".includes(src[i]!)) i++;
      redirect = true;
    } else if (c === "(" && src[i - 1] === "=") {
      i = scan(src, i + 1, ")", sink(), true) + 1;
    } else if (c === "(" && !array && (word !== null ? words.length === 0 || words[0] === "function" : words.length === 1 || words[0] === "function") && /^\s*\)/.test(src.slice(i + 1))) {
      // `nome() corpo` / `function nome() corpo`: define, não executa
      endWord();
      words = [];
      i = src.indexOf(")", i) + 1;
      definingFunction = true;
    } else if (c === "(") {
      endWord();
      if (words.length) endCommand();
      i = scan(src, i + 1, ")", sink()) + 1;
      definingFunction = false;
      grouped = true;
    } else if (";&|)\n".includes(c)) {
      const double = (c === "&" || c === "|") && next === c;
      endCommand(double ? c + c : c === "|" ? "|" : c === "\n" ? "\n" : ";");
      i += double || (c === "|" && next === "&") ? 2 : 1;
      // o corpo do heredoc é entrada, não comando
      if (c === "\n")
        for (const h of heredocs.splice(0))
          while (i < src.length) {
            const nl = src.indexOf("\n", i);
            const line = src.slice(i, nl < 0 ? src.length : nl);
            i = nl < 0 ? src.length : nl + 1;
            if ((h.tabs ? line.replace(/^\t+/, "") : line) === h.end) break;
          }
    } else {
      add(c);
      i++;
    }
  }
  endCommand();
  return i;
}

const RESERVED = new Set(["if", "then", "else", "elif", "while", "until", "do", "!", "{", "coproc"]);

/** Programas que executam o resto da linha: opções que consomem a palavra seguinte e argumentos posicionais próprios. */
const WRAPPERS: Record<string, { values: string[]; positional?: number }> = {
  env: { values: ["-u", "--unset", "-C", "--chdir"] },
  timeout: { values: ["-k", "--kill-after", "-s", "--signal"], positional: 1 },
  nice: { values: ["-n", "--adjustment"] },
  ionice: { values: ["-c", "-n"] },
  stdbuf: { values: ["-i", "-o", "-e"] },
  sudo: { values: ["-u", "-g", "-C", "-D", "-h", "-p", "-U"] },
  xargs: { values: ["-I", "-n", "-P", "-L", "-d", "-a", "-s", "-E"] },
  time: { values: ["-o", "-f"] },
  exec: { values: ["-a"] },
  nohup: { values: [] },
  setsid: { values: [] },
  command: { values: [] },
  npx: { values: ["-p", "--package"] },
  bunx: { values: [] },
};
const SHELLS = new Set(["bash", "sh", "zsh", "dash"]);
/** Opções globais do codex com valor. */
const CODEX_VALUES = new Set(
  "-c --config -m --model -p --profile -s --sandbox -a --ask-for-approval -C --cd -i --image --enable --disable --add-dir --local-provider --remote".split(" "),
);

const isAssignment = (w: string) => /^[A-Za-z_]\w*\+?=/.test(w);
const nameOf = (w: string) => w.slice(w.lastIndexOf("/") + 1);

/** Índice da primeira palavra que não é opção. */
function skipOptions(words: string[], i: number, values: { has(w: string): boolean }): number {
  while (i < words.length && words[i]!.startsWith("-") && words[i] !== "-") {
    if (words[i] === "--") return i + 1;
    i += values.has(words[i]!) ? 2 : 1;
  }
  return i;
}

function runs(words: string[]): boolean {
  let i = 0;
  while (i < words.length && (RESERVED.has(words[i]!) || isAssignment(words[i]!))) i++;
  if (i >= words.length) return false;
  const program = nameOf(words[i]!);
  const rest = i + 1;
  if (program === "codex") {
    const sub = words[skipOptions(words, rest, CODEX_VALUES)];
    return sub === "exec" || sub === "e";
  }
  if (program === "eval") return runsCodexExec(words.slice(rest).join(" "));
  if (SHELLS.has(program)) {
    let command = false;
    let j = rest;
    for (; j < words.length && words[j]!.startsWith("-"); j++) {
      if (!words[j]!.startsWith("--") && words[j]!.includes("c")) command = true;
      if (words[j]!.endsWith("o")) j++; // -o opção, -euo pipefail
    }
    return command && runsCodexExec(words[j] ?? "");
  }
  const wrapper = Object.hasOwn(WRAPPERS, program) ? WRAPPERS[program] : undefined;
  if (!wrapper) return false;
  const j = skipOptions(words, rest, new Set(wrapper.values));
  // `command -v codex` só consulta
  if (program === "command" && words.slice(rest, j).some((w) => w === "-v" || w === "-V")) return false;
  return runs(words.slice(j + (wrapper.positional ?? 0)));
}

export function runsCodexExec(command: string): boolean {
  const commands: string[][] = [];
  scan(command, 0, "", commands);
  return commands.some(runs);
}
