// F63 filtro-na-coluna: a conta do filtro de uma coluna do quadro e o texto guardado. Puro; o digitado nunca vira expressão regular.
import { norma } from "./operacoes";

export type CampoId = "numero" | "titulo" | "bot" | "situacao" | "motivo" | "factory" | "pontos" | "custo" | "tempo" | "workers" | "epico" | "chave";
export interface Campo {
  id: CampoId;
  /** o texto como está na tela */
  texto: string;
  /** o cartão já o escreve */
  visivel: boolean;
}
export type Faixa = [ini: number, fim: number];
export interface Achado {
  marcas: Partial<Record<CampoId, Faixa[]>>;
  /** dados escondidos que explicam por que o cartão ficou */
  linha: CampoId[];
}

/** O texto sem acento e sem caixa, com a posição de origem (início e fim) de cada letra que sobrou. */
function normaliza(texto: string): { n: string; ini: number[]; fim: number[] } {
  let n = "";
  const ini: number[] = [];
  const fim: number[] = [];
  let i = 0;
  for (const letra of texto) {
    const depois = i + letra.length;
    // a `norma` apara as pontas: o espaço volta como espaço
    const s = letra.trim() === "" ? " " : norma(letra);
    // acento solto (texto já decomposto) pertence à letra de antes
    if (s === "" && fim.length) fim[fim.length - 1] = depois;
    for (let k = 0; k < s.length; k++) {
      ini.push(i);
      fim.push(depois);
    }
    n += s;
    i = depois;
  }
  return { n, ini, fim };
}

/** O caractere é um algarismo de 0 a 9; ausente, `false`. */
const digito = (c: string | undefined) => c !== undefined && c >= "0" && c <= "9";

/** Onde o termo está; o que começa por número só vale no começo de um número. */
function acha(campo: ReturnType<typeof normaliza>, termo: string): Faixa[] {
  const { n, ini, fim } = campo;
  const saida: Faixa[] = [];
  for (let p = n.indexOf(termo); p >= 0; p = n.indexOf(termo, p + 1)) {
    if (digito(termo[0]) && (digito(n[p - 1]) || ((n[p - 1] === "," || n[p - 1] === ".") && digito(n[p - 2])))) continue;
    saida.push([ini[p]!, fim[p + termo.length - 1]!]);
  }
  return saida;
}

/** Em ordem, unindo as faixas que se cruzam. */
function une(faixas: Faixa[]): Faixa[] {
  const saida: Faixa[] = [];
  for (const [a, b] of [...faixas].sort((x, y) => x[0] - y[0])) {
    const ultima = saida.at(-1);
    if (ultima && a < ultima[1]) ultima[1] = Math.max(ultima[1], b);
    else saida.push([a, b]);
  }
  return saida;
}

/** `null`: o cartão sai da coluna. */
export function procura(campos: Campo[], digitado: string): Achado | null {
  const termos = norma(digitado).split(/\s+/).filter(Boolean);
  if (termos.length === 0) return { marcas: {}, linha: [] };
  let com = campos.map((campo) => {
    const normal = normaliza(campo.texto);
    return { campo, achados: termos.map((termo) => acha(normal, termo)) };
  });
  // com número no texto, tudo precisa estar no mesmo dado
  if (termos.some((termo) => /\d/.test(termo))) com = com.filter((c) => c.achados.every((a) => a.length > 0));
  if (!termos.every((_, i) => com.some((c) => c.achados[i]!.length > 0))) return null;

  const marcas: Achado["marcas"] = {};
  for (const { campo, achados } of com) {
    const faixas = une(achados.flat());
    if (faixas.length) marcas[campo.id] = faixas;
  }
  const linha = new Set<CampoId>();
  termos.forEach((_, i) => {
    const onde = com.filter((c) => c.achados[i]!.length > 0);
    if (!onde.some((c) => c.campo.visivel)) linha.add(onde[0]!.campo.id);
  });
  return { marcas, linha: [...linha] };
}

/** Chave do `sessionStorage` para o filtro de uma coluna de um quadro. */
export const chaveDoFiltro = (quadro: string, coluna: string): string => `obs-filtro:${quadro}:${coluna}`;

/** Sem `sessionStorage` (negado pelo navegador), o filtro funciona e só não é lembrado. */
export function leTexto(chave: string): string {
  try {
    return sessionStorage.getItem(chave) ?? "";
  } catch {
    return "";
  }
}

/** Grava o texto do filtro; vazio apaga. Armazenamento negado pelo navegador é ignorado. */
export function guardaTexto(chave: string, texto: string): void {
  try {
    if (texto) sessionStorage.setItem(chave, texto);
    else sessionStorage.removeItem(chave);
  } catch {
    // sem armazenamento: nada a guardar
  }
}
