// F32: o que dizer de uma linha cujo tipo o painel ainda não conhece. O nome do tipo é do programa, não do usuário; mesmo assim só passa se tiver cara de nome.
// Desvio da spec, feito de propósito: a spec diz `{1,40}` (no mínimo dois caracteres), mas o teste tipo-novo aceita `x`. Aqui vale `{0,40}`: um a 41 caracteres.
const NOME = /^[a-z][a-z0-9_-]{0,40}$/i;
/** Campos que dizem consumo, em qualquer lugar da linha: ignorá-la pode deixar tokens ou dinheiro de fora. */
const CONSUMO = new Set(["input_tokens", "output_tokens", "cache_read_input_tokens", "cache_creation_input_tokens", "totalTokens", "total_tokens", "costUSD"]);

/** Diz se há contagem de tokens ou custo acima de zero em qualquer nível, até o sétimo. */
function consome(v: unknown, fundo = 0): boolean {
  if (!v || typeof v !== "object" || fundo > 6) return false;
  return Object.entries(v).some(([k, x]) => (CONSUMO.has(k) ? typeof x === "number" && x > 0 : consome(x, fundo + 1)));
}

/** O motivo de ignorar a linha de tipo desconhecido, dizendo se ela traz consumo. */
export function motivoDoTipo(r: Record<string, unknown>): string {
  const nome = typeof r.type === "string" && NOME.test(r.type) ? `: ${r.type}` : "";
  return `tipo desconhecido${consome(r) ? " com consumo" : ""}${nome}`;
}
