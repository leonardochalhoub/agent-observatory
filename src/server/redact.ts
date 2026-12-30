// Redação por padrões (DESIGN, Security Considerations). Na dúvida, redige a mais.
// Os padrões evitam prefixos de tamanho livre (ex.: [A-Za-z]*_KEY) para não ficarem quadráticos em textos grandes.

/** Marca que substitui o trecho redigido, com o tipo do segredo. */
const mark = (type: string) => `[REDIGIDO:${type}]`;

// início de palavra, inclusive depois de "\n" escapado em JSON ou de %XX em URL
const START = String.raw`(?:(?<![A-Za-z0-9])|(?<=\\[nrtbf])|(?<=%[0-9A-Fa-f]{2}))`;

const PATTERNS: [RegExp, string][] = [
  // sem END (bloco cortado) redige até o fim do texto
  [/-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----|$)/g, mark("pem")],
  // senha em URL; "porta/caminho@x" não é senha
  [/(:\/\/[^\s/?#:@"'<>]*:)(?!\d{1,5}[/?#])[^\s"'<>]+@/g, `$1${mark("url")}@`],
  [new RegExp(`${START}sk-ant-[A-Za-z0-9_-]{8,}`, "g"), mark("anthropic")],
  [new RegExp(`${START}sk-[A-Za-z0-9_-]{16,}`, "g"), mark("openai")],
  [/sbp_[A-Za-z0-9_-]{16,}|sb_secret_[A-Za-z0-9_-]{10,}/g, mark("supabase")],
  [/gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{20,}/g, mark("github")],
  [/(?:AKIA|ASIA)[0-9A-Z]{16}/g, mark("aws")],
  [/AIza[0-9A-Za-z_-]{30,}/g, mark("google")],
  [/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, mark("jwt")],
  // exige dígito ou 16+ caracteres para não apagar "bearer authentication"
  [/(bearer\s+)(?=[A-Za-z._~+/=-]*\d|[A-Za-z0-9._~+/=-]{16})[A-Za-z0-9._~+/=-]{8,}/gi, `$1${mark("bearer")}`],
  [/(authorization["']?\s*[:=]\s*["']?basic\s+)[A-Za-z0-9+/=]{8,}/gi, `$1${mark("basic")}`],
  [/(?<!\d)\d{6,12}:[A-Za-z0-9_-]{30,}/g, mark("telegram")],
  // NOME_KEY=..., "password": "...", inclusive com aspas escapadas
  [
    /((?:_KEY|_TOKEN|_SECRET|PASSWORD|PASSWD|api[-_]?key|client[-_]?secret|access[-_]?token|refresh[-_]?token)(?![A-Za-z0-9_])(?:\\*["'])?[ \t]*(?::=|=>|={1,3}|:)[ \t]*)(?:\\+"[^"\n]*"|\\+'[^'\n]*'|"(?:\\.|[^"\\\n])*"?|'[^'\n]*'?|[^\s"']+)/gi,
    `$1${mark("segredo")}`,
  ],
  [/(?<!\d)\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)/g, mark("cpf")],
];

/** Diz se os 11 dígitos têm os verificadores de um CPF. */
function validCpf(d: string): boolean {
  if (/^(\d)\1*$/.test(d)) return false;
  return [9, 10].every((n) => {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += Number(d[i]) * (n + 1 - i);
    return ((sum * 10) % 11) % 10 === Number(d[n]);
  });
}

/** Diz se os dígitos passam no algoritmo de Luhn. */
function luhn(d: string): boolean {
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2) n = n > 4 ? n * 2 - 9 : n * 2;
    sum += n;
  }
  return sum % 10 === 0;
}

// começa em 2–6 (bandeiras); exclui timestamps em ms/ns, que começam em 1
/** Diz se os dígitos parecem um número de cartão: tamanho, bandeira e Luhn. */
const isCard = (d: string) => d.length >= 13 && d.length <= 19 && /^[2-6]/.test(d) && !/^(\d)\1*$/.test(d) && luhn(d);

/** Procura cartões dentro de uma sequência de grupos ("4111 1111 1111 1111 12/29"). */
function redactCards(run: string): string {
  const parts = run.split(/([ -])/); // grupos nos índices pares, separadores nos ímpares
  let out = "";
  for (let i = 0; i < parts.length; i += 2) {
    let end = -1;
    let digits = "";
    for (let j = i; j < parts.length; j += 2) {
      // separado: 4 dígitos no começo, grupos de 3 a 6 e o mesmo separador
      if (j > i && (parts[i]!.length !== 4 || parts[j]!.length < 3 || parts[j]!.length > 6 || parts[j - 1] !== parts[i + 1])) break;
      digits += parts[j];
      if (digits.length > 19) break;
      if (isCard(digits)) end = j;
    }
    if (end >= 0) {
      out += mark("cartao");
      i = end;
    } else out += parts[i];
    out += parts[i + 1] ?? "";
  }
  return out;
}

/** Troca chaves, senhas, CPF e cartões do texto por marcas de redação. */
export function redact(text: string): string {
  let out = text;
  for (const [re, to] of PATTERNS) out = out.replace(re, to);
  return out
    .replace(/(?:(?<![A-Za-z0-9])|(?<=cpf)|(?<=\\[nrt]))\d{11}(?![A-Za-z0-9])/gi, (d) => (validCpf(d) ? mark("cpf") : d))
    .replace(/(?<![A-Za-z0-9]|\d\.)\d+(?:[ -]\d+)*(?![A-Za-z0-9])/g, redactCards);
}

/** JSON com toda string (chaves inclusive) redigida: redigir o texto já serializado poderia quebrar o JSON. */
export function redactJson(value: unknown): string {
  return JSON.stringify(value, (_, v) =>
    typeof v === "string" ? redact(v) : v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [redact(k), x])) : v,
  );
}

/** Corta em maxBytes (UTF-8) sem partir um caractere. Redigir antes de truncar. */
export function truncate(text: string, maxBytes: number): { body: string; truncated: boolean } {
  const buf = Buffer.from(text, "utf8");
  if (buf.length <= maxBytes) return { body: text, truncated: false };
  let end = Math.max(0, maxBytes);
  while (end > 0 && (buf[end]! & 0xc0) === 0x80) end--;
  return { body: buf.subarray(0, end).toString("utf8"), truncated: true };
}
