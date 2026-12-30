// T308 agentes-lista: as contas puras da lista de agentes (ordem, busca, separação, somas e estados). Servem na tela; só importam o tipo da conta.
import type { LinhaDoAgente, TokensDaLinha } from "../server/agentes";

/** Os campos que a lista ordena e que a busca usa (B-8). */
export const CAMPOS = ["nome", "papel", "catalogo", "chamadas", "tarefas", "tokens", "entrada", "saida", "cache", "custo", "modelos", "temperaturas", "mediana", "p90", "p99", "casos", "ultima"] as const;
export type Campo = (typeof CAMPOS)[number];

/** Campos de texto começam em "A a Z"; os de número, em "maior primeiro". */
const TEXTO: ReadonlySet<Campo> = new Set<Campo>(["nome", "papel", "catalogo"]);
/** Diz se o campo ordena como texto ("A a Z" primeiro) e não como número (maior primeiro). */
export const ehTexto = (campo: Campo): boolean => TEXTO.has(campo);

/** Campos de chamada: sem chamada, mostram "nunca chamado" (zero provado), e não "sem dado". */
const DE_CHAMADA: ReadonlySet<Campo> = new Set<Campo>(["tokens", "entrada", "saida", "cache", "custo", "modelos", "temperaturas", "mediana", "p90", "p99", "casos", "ultima"]);

/** Soma dos cinco campos de tokens; `null` se algum falta (um campo sem dado deixa o total sem dado). */
export function tokensTotal(tokens: TokensDaLinha | null): number | null {
  if (tokens === null) return null;
  const partes = [tokens.input, tokens.output, tokens.cacheWriteShort, tokens.cacheWriteLong, tokens.cacheRead];
  if (partes.some((p) => p === null)) return null;
  return partes.reduce<number>((soma, p) => soma + (p ?? 0), 0);
}

/** Cache é a escrita curta, a longa e a leitura somadas; `null` se algum falta. */
const cacheDe = (tokens: TokensDaLinha | null): number | null =>
  tokens === null || tokens.cacheWriteShort === null || tokens.cacheWriteLong === null || tokens.cacheRead === null ? null : tokens.cacheWriteShort + tokens.cacheWriteLong + tokens.cacheRead;

/** O valor de um campo: número, texto, ou `null` (sem dado). Usado para ordenar e, no número, para decidir o estado. */
export function valor(linha: LinhaDoAgente, campo: Campo): number | string | null {
  switch (campo) {
    case "nome":
      return linha.especialidade;
    case "papel":
      return linha.papel;
    case "catalogo":
      return linha.origem;
    case "chamadas":
      return linha.chamadas;
    case "tarefas":
      return linha.tarefas.length;
    case "tokens":
      return tokensTotal(linha.tokens);
    case "entrada":
      return linha.tokens?.input ?? null;
    case "saida":
      return linha.tokens?.output ?? null;
    case "cache":
      return cacheDe(linha.tokens);
    case "custo":
      return linha.nanoUsd;
    case "modelos":
      return linha.modelos.length;
    case "temperaturas":
      return linha.temperaturas.length;
    case "mediana":
      return linha.tempo?.mediana ?? null;
    case "p90":
      return linha.tempo?.p90 ?? null;
    case "p99":
      return linha.tempo?.p99 ?? null;
    case "casos":
      return linha.tempo?.casos ?? null;
    case "ultima":
      return linha.ultimaVez === null ? null : Date.parse(linha.ultimaVez);
  }
}

/** "nunca" = nunca chamado (zero provado, só nos campos de chamada); "sem" = falta o dado; "valor" = há número ou texto. */
export function exibe(linha: LinhaDoAgente, campo: Campo): "nunca" | "sem" | "valor" {
  if (DE_CHAMADA.has(campo) && linha.chamadas === 0) return "nunca";
  return valor(linha, campo) === null ? "sem" : "valor";
}

/**
 * Ordena pelo campo. `sentido` 1 é crescente e -1 é decrescente. Nulo fica sempre no fim, nos dois sentidos.
 * Empate, nos dois sentidos, segue a ordem de entrada (a do servidor).
 */
export function ordena(linhas: LinhaDoAgente[], campo: Campo, sentido: 1 | -1): LinhaDoAgente[] {
  return linhas
    .map((linha, i) => ({ linha, i, v: valor(linha, campo) }))
    .sort((a, b) => {
      if (a.v === null || b.v === null) return a.v === b.v ? a.i - b.i : a.v === null ? 1 : -1;
      const c = typeof a.v === "string" && typeof b.v === "string" ? a.v.localeCompare(b.v, "pt-BR") : (a.v as number) - (b.v as number);
      return c === 0 ? a.i - b.i : sentido * c;
    })
    .map((x) => x.linha);
}

/** Sem acento e sem caixa: a forma em que a busca compara. */
const simples = (s: string): string => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Tudo em que a busca olha: especialidade, papel, catálogo, modelo, temperatura, factory, projeto, número e título de tarefa. */
function textoDaLinha(linha: LinhaDoAgente): string {
  const partes: (string | null)[] = [
    linha.especialidade,
    linha.papel,
    linha.origem,
    ...linha.modelos.map((m) => m.modelo),
    ...linha.temperaturas.map((x) => x.temperatura),
    ...linha.factories,
    ...linha.projetos,
    ...linha.tarefas.flatMap((x) => [String(x.numero), x.titulo]),
    linha.semEspecialidade ? "sem especialidade" : null,
  ];
  return simples(partes.filter((p): p is string => typeof p === "string" && p !== "").join(" | "));
}

/** Cada palavra do texto tem de aparecer na linha (em qualquer ordem). Texto vazio não filtra. */
export function filtra(linhas: LinhaDoAgente[], termo: string): LinhaDoAgente[] {
  const palavras = simples(termo).split(/\s+/).filter((p) => p !== "");
  if (palavras.length === 0) return linhas;
  return linhas.filter((linha) => {
    const texto = textoDaLinha(linha);
    return palavras.every((p) => texto.includes(p));
  });
}

/** Agentes de um lado; as execuções sem especialidade (falha de registro) do outro. */
export function separa(linhas: LinhaDoAgente[]): { agentes: LinhaDoAgente[]; semEspecialidade: LinhaDoAgente[] } {
  return { agentes: linhas.filter((l) => !l.semEspecialidade), semEspecialidade: linhas.filter((l) => l.semEspecialidade) };
}

/** O papel em maiúsculas, igual nos três idiomas (são nomes da Factory). `null` quando não há papel. */
export function rotuloPapel(papel: string | null): string | null {
  return papel === null ? null : papel.toUpperCase();
}

/** Tokens na linha: abaixo de mil, o número inteiro; de mil em diante, uma casa decimal e a unidade do idioma (mil, mi, bi). Se o arredondamento chegar a 1000, sobe para a unidade seguinte (AD-2). */
export function abreviaTokens(n: number, unidades: [string, string, string], local: string): string {
  if (n < 1000) return new Intl.NumberFormat(local, { maximumFractionDigits: 0 }).format(Math.round(n));
  const fmt = new Intl.NumberFormat(local, { maximumFractionDigits: 1 });
  for (const [base, nome] of [[1e3, unidades[0]], [1e6, unidades[1]]] as const) {
    const x = Math.round((n / base) * 10) / 10;
    if (x < 1000) return `${fmt.format(x)} ${nome}`;
  }
  return `${fmt.format(Math.round((n / 1e9) * 10) / 10)} ${unidades[2]}`;
}
