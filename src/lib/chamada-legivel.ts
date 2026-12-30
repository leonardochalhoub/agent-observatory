// Texto de uma chamada de ferramenta como o agente escreveu: o comando primeiro, com as quebras de verdade;
// os outros campos depois, um por linha. Pura, sem React: serve à tela.

type Objeto = Record<string, unknown>;

/** Verdadeiro só para objeto que não é `null` nem lista. */
const ehObjeto = (v: unknown): v is Objeto => v !== null && typeof v === "object" && !Array.isArray(v);

/** Lê o JSON sem lançar, embrulhado em `{ v }`; `null` para texto ausente ou inválido. */
function leJson(s: string | null): { v: unknown } | null {
  if (s === null) return null;
  try {
    return { v: JSON.parse(s) as unknown };
  } catch {
    return null;
  }
}

// cortada no banco: fecha a aspa e a chave; um número ímpar de barras no fim é metade de um escape, sai antes
/** Tenta fechar um JSON cortado, acrescentando aspa e chave; `null` se o texto não começa com "{". */
function fechaCorte(texto: string): string | null {
  if (!texto.startsWith("{")) return null;
  const barras = /\\*$/.exec(texto)?.[0].length ?? 0;
  const sem = barras % 2 === 1 ? texto.slice(0, -1) : texto;
  return `${sem}"}`;
}

// sem JSON: o texto fica como veio; só sem nenhuma quebra de verdade os escapes viram quebra e aspas
/** Texto sem nenhuma quebra de linha tem os `\n` e `\"` literais trocados; com quebra, volta como veio. */
function semJson(texto: string): string {
  return texto.includes("\n") ? texto : texto.replace(/\\n/g, "\n").replace(/\\"/g, '"');
}

/** Linha "nome: valor"; texto de várias linhas e objeto (em JSON recuado) vão na linha de baixo. */
function campo(nome: string, valor: unknown): string {
  if (typeof valor === "string") return valor.includes("\n") ? `${nome}:\n${valor}` : `${nome}: ${valor}`;
  if (valor !== null && typeof valor === "object") return `${nome}:\n${JSON.stringify(valor, null, 2)}`;
  return `${nome}: ${String(valor)}`;
}

/** Chamada de ferramenta legível: o comando primeiro, os outros campos depois. Sem JSON, o texto com os escapes trocados; lista, escalar ou `{}` volta como veio. */
export function chamadaLegivel(texto: string): string {
  const lido = leJson(texto) ?? leJson(fechaCorte(texto));
  if (lido === null) return semJson(texto);
  const v = lido.v;
  // lista, número, texto e {} ficam como vieram
  if (!ehObjeto(v) || Object.keys(v).length === 0) return texto;
  const chaves = Object.keys(v);
  const comando = v.command;
  if (typeof comando !== "string") return chaves.map((k) => campo(k, v[k])).join("\n");
  const outros = chaves.filter((k) => k !== "command").map((k) => campo(k, v[k]));
  return outros.length === 0 ? comando : `${comando}\n\n${outros.join("\n")}`;
}
