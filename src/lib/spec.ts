// Leitura da spec registrada (anexo A da SPEC_F64). Puro: serve no servidor e na tela.
// Tudo sai como texto (os pedaços de `tarefa.ts`): nunca HTML nem link.
import { blocos, pedacos, type Bloco, type Pedaco } from "./tarefa";

export interface Ficha {
  titulo: string;
  tarefa: number;
  versao: number;
  data: string;
  autor: string;
  factory: string;
  pontos: number;
  prazo: string;
  risco: string;
}
export type BlocoSpec = Bloco | { tipo: "codigo"; texto: string };
export type Citacao ={ tipo: "P" | "D" | "F"; numero: number };
export type Item =
  | { tipo: "grupo"; nome: string }
  | { tipo: "requisito"; id: string; texto: Pedaco[]; citacoes: Citacao[]; provas: string[] }
  | { tipo: "fonte"; id: string; cabeca: string; texto: Pedaco[] }
  | { tipo: "bloco"; bloco: Bloco };
export interface Secao {
  numero: number;
  nome: string;
  itens: Item[];
}
export type LeituraSpec = { tipo: "spec"; ficha: Ficha; abertura: Bloco[]; secoes: Secao[]; anexo: BlocoSpec[] } | { tipo: "livre"; blocos: BlocoSpec[] };

const NOMES = ["Pedido", "Objetivo", "Escopo", "Requisitos", "Critérios de aceite", "Partes e prazo", "Decisões", "Referências", "Versões"];
/** D2: as seções que a tarefa de 1 ou 2 pontos precisa ter. */
const PEQUENA = [1, 2, 4, 5, 6];
const LIVRE = /^\s*<!--\s*formato:\s*livre\s*-->[ \t]*(\r?\n|$)/;
/** Rótulo da linha da ficha → campo. */
const CAMPOS = [
  ["Tarefa", "tarefa"],
  ["Versão", "versao"],
  ["Data", "data"],
  ["Autor", "autor"],
  ["Factory", "factory"],
  ["Pontos", "pontos"],
  ["Prazo", "prazo"],
  ["Risco", "risco"],
] as const;

/** O título e os oito campos; o texto que vem depois da ficha completa é a abertura. */
function lerFicha(linhas: string[]): { ficha: Ficha; abertura: string[] } | null {
  let titulo: string | undefined;
  const valores = new Map<string, string>();
  const abertura: string[] = [];
  for (const linha of linhas) {
    const t = linha.trim();
    if (t === "") {
      if (abertura.length > 0) abertura.push(linha);
      continue;
    }
    const campo = /^- \*\*([^*:]+):\*\*(.*)$/.exec(t);
    if (titulo === undefined && t.startsWith("# ")) titulo = t.slice(2).trim();
    else if (campo && !valores.has(campo[1]!)) valores.set(campo[1]!, campo[2]!.trim());
    else if (titulo !== undefined && valores.size === CAMPOS.length && !t.startsWith("- **")) abertura.push(linha);
    else return null; // linha que a ficha não prevê não some em silêncio
  }
  if (!titulo || valores.size !== CAMPOS.length) return null;
  const ficha: Record<string, string | number> = { titulo };
  for (const [rotulo, chave] of CAMPOS) {
    const valor = valores.get(rotulo);
    if (!valor) return null;
    if (chave === "tarefa" || chave === "versao" || chave === "pontos") {
      if (!/^\d{1,9}$/.test(valor)) return null;
      ficha[chave] = Number(valor);
    } else ficha[chave] = valor;
  }
  return { ficha: ficha as unknown as Ficha, abertura };
}

/** `- **R-1.** texto [P1, D1] Prova: A-1.` */
function requisito(linha: string): Extract<Item, { tipo: "requisito" }> | null {
  const m = /^- \*\*(R-\d+)\.\*\*\s+(.*)$/.exec(linha);
  if (!m) return null;
  let resto = m[2]!;
  let provas: string[] = [];
  const corte = resto.lastIndexOf("Prova:");
  if (corte >= 0) {
    provas = resto.slice(corte).match(/A-\d+/g) ?? [];
    resto = resto.slice(0, corte).trimEnd();
  }
  // a citação é o colchete que fecha o requisito
  const abre = resto.lastIndexOf("[");
  const dentro = abre >= 0 && resto.endsWith("]") ? resto.slice(abre + 1, -1) : "";
  if (!/^[PDF]\d+(\s*,\s*[PDF]\d+)*$/.test(dentro)) return null;
  const citacoes = dentro.split(",").map((c): Citacao => ({ tipo: c.trim()[0] as Citacao["tipo"], numero: Number(c.trim().slice(1)) }));
  const texto = resto.slice(0, abre).trimEnd();
  if (!/\*\*(NÃO )?DEVEM?\*\*/.test(texto) || provas.length === 0) return null;
  return { tipo: "requisito", id: m[1]!, texto: pedacos(texto), citacoes, provas };
}

/** Os itens de uma seção, na ordem do texto. `null` = requisito fora do formato. */
function itensDe(numero: number, linhas: string[]): Item[] | null {
  const itens: Item[] = [];
  let soltas: string[] = [];
  /** Converte as linhas soltas acumuladas em itens de bloco e zera o acúmulo. */
  const fecha = () => {
    for (const bloco of blocos(soltas.join("\n"))) itens.push({ tipo: "bloco", bloco });
    soltas = [];
  };
  // linha recuada continua o item de lista anterior
  const juntas: string[] = [];
  for (const linha of linhas) {
    const anterior = juntas.at(-1);
    if (/^\s+\S/.test(linha) && anterior?.startsWith("- ")) juntas[juntas.length - 1] = `${anterior} ${linha.trim()}`;
    else juntas.push(linha.trimEnd());
  }
  for (const linha of juntas) {
    const grupo = numero === 4 ? /^\*\*([^*]+)\*\*$/.exec(linha) : null;
    const fonte = /^- \*\*([PDF]\d+)\*\*\s*(.*)$/.exec(linha);
    let item: Item | null = null;
    if (grupo) item = { tipo: "grupo", nome: grupo[1]! };
    else if (numero === 4 && /^- \*\*R-/.test(linha)) {
      item = requisito(linha);
      if (!item) return null;
    } else if (fonte) {
      // a cabeça é o que vem antes do primeiro ": " ("· você, data, lugar")
      const resto = fonte[2]!;
      const dois = resto.indexOf(": ");
      const cabeca = dois < 0 ? "" : resto.slice(0, dois).replace(/^·\s*/, "");
      item = { tipo: "fonte", id: fonte[1]!, cabeca, texto: pedacos(dois < 0 ? resto : resto.slice(dois + 2)) };
    }
    if (!item) soltas.push(linha);
    else {
      fecha();
      itens.push(item);
    }
  }
  fecha();
  return itens;
}

/** `blocos`, com o que está entre cercas de três crases como foi escrito. Sem a cerca do fim, o resto é código. */
export function blocosComCodigo(texto: string): BlocoSpec[] {
  const out: BlocoSpec[] = [];
  let linhas: string[] = [];
  let cerca = false;
  /** Descarrega o acumulado como texto ou como código; código vazio não gera bloco. */
  const fecha = () => {
    if (!cerca) out.push(...blocos(linhas.join("\n")));
    else if (linhas.length > 0) out.push({ tipo: "codigo", texto: linhas.join("\n") });
    linhas = [];
  };
  // a quebra que encerra o texto não é uma linha do código
  for (const linha of texto.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n")) {
    if (!linha.startsWith("```")) linhas.push(linha);
    else {
      fecha();
      cerca = !cerca;
    }
  }
  fecha();
  return out;
}

/** O texto no formato, ou `null`. */
function noFormato(texto: string): Extract<LeituraSpec, { tipo: "spec" }> | null {
  const cabeca: string[] = [];
  const partes: { titulo: string; linhas: string[] }[] = [];
  let cerca = false; // dentro de bloco de código, `## ` é texto
  for (const linha of texto.replace(/\r\n?/g, "\n").split("\n")) {
    if (linha.startsWith("```")) cerca = !cerca;
    if (!cerca && linha.startsWith("## "))partes.push({ titulo: linha.slice(3).trim(), linhas: [] });
    else (partes.at(-1)?.linhas ?? cabeca).push(linha);
  }
  const lida = lerFicha(cabeca);
  if (!lida) return null;
  const { ficha, abertura } = lida;
  const anexo = /^Anexo\b/.test(partes.at(-1)?.titulo ?? "") ? partes.pop()!.linhas : [];

  const secoes: Secao[] = [];
  for (const { titulo, linhas } of partes) {
    const m = /^([1-9])\.\s+(.*)$/.exec(titulo);
    const numero = Number(m?.[1]);
    if (!m || m[2] !== NOMES[numero - 1] || numero <= (secoes.at(-1)?.numero ?? 0)) return null;
    const itens = itensDe(numero, linhas);
    if (!itens) return null;
    secoes.push({ numero, nome: m[2]!, itens });
  }
  const obrigatorias = ficha.pontos <= 2 ? PEQUENA : NOMES.map((_, i) => i + 1);
  if (!obrigatorias.every((n) => secoes.some((s) => s.numero === n))) return null;

  // toda citação e toda prova apontam para algo que existe no texto
  // P vem da seção 1, D da 7 e F da 8
  const casa: Record<string, number> = { P: 1, D: 7, F: 8 };
  const fontes = new Set(secoes.flatMap((s) => s.itens.flatMap((i) => (i.tipo === "fonte" && casa[i.id[0]!] === s.numero ? [i.id] : []))));
  const aceites = new Set(partes.find((p) => p.titulo.startsWith("5."))?.linhas.flatMap((l) => /^- \*\*(A-\d+)\.\*\*/.exec(l)?.[1] ?? []));
  const requisitos = secoes.flatMap((s) => s.itens.flatMap((i) => (i.tipo === "requisito" ? [i] : [])));
  if (requisitos.length === 0) return null;
  if (!requisitos.every((r) => r.citacoes.every((c) => fontes.has(`${c.tipo}${c.numero}`)) && r.provas.every((p) => aceites.has(p)))) return null;

  return { tipo: "spec", ficha, abertura: blocos(abertura.join("\n")), secoes, anexo: blocosComCodigo(anexo.join("\n")) };
}

/** Lê a spec em ficha e seções; marcada como livre ou fora do formato, devolve "livre" com o texto em blocos. */
export function lerSpec(texto: string): LeituraSpec {
  const marcado = LIVRE.exec(texto);
  if (marcado) return { tipo: "livre", blocos: blocosComCodigo(texto.slice(marcado[0].length)) };
  return noFormato(texto) ?? { tipo: "livre", blocos: blocosComCodigo(texto) };
}
