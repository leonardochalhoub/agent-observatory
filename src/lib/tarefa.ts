// Tela da tarefa (F26): estado, situação sem supervisor, ordem e nome dos despachos e o resumo em blocos. Puro: serve no servidor e no cliente.
import { datas, relogio, t } from "./idioma";
import { formatDateTime } from "./period";

export type EstadoDaTarefa = { icone: string; texto: string; cor: string };

const ESTADOS = new Map<string, EstadoDaTarefa>([
  ["planned", { icone: "◌", texto: "Planejada", cor: "criado" }],
  ["in_progress", { icone: "●", texto: "Em andamento", cor: "andamento" }],
  ["needs_you", { icone: "◐", texto: "Esperando você", cor: "esperando" }],
  ["waiting", { icone: "◐", texto: "Esperando", cor: "esperando" }],
  ["done", { icone: "✓", texto: "Concluída", cor: "concluido" }],
  ["canceled", { icone: "–", texto: "Cancelada", cor: "sem-resultado" }],
]);
const DESCONHECIDO: EstadoDaTarefa = { icone: "?", texto: "Estado desconhecido", cor: "sem-sinal" };

/** Estado do Orca em português, com ícone e a cor da pílula; estado novo ou ausente vira "Estado desconhecido", nunca o código cru. */
export function estadoDaTarefa(estado: string | null): EstadoDaTarefa {
  return (estado && ESTADOS.get(estado)) || DESCONHECIDO;
}

/** Data e hora no calendário de São Paulo: "dd/mm/aaaa" e "hh:mm". */
function partes(quando: string | number): [data: string, hora: string] {
  const s = formatDateTime(new Date(quando));
  return [s.slice(0, 10), relogio(s.slice(11, 16))];
}

/** O dia (dd/mm/aaaa) de um instante ISO, em São Paulo. */
export const dia = (iso: string): string => partes(iso)[0];

/** "21:13" quando é hoje (em São Paulo); "21/12 às 23:13" quando é outro dia. */
export function desde(iso: string, agora: number): string {
  const [data, hora] = partes(iso);
  return data === partes(agora)[0] ? hora : `${data.slice(0, 5)} às ${hora}`;
}

/** "Na fila desde 21:13" quando é hoje; "Na fila desde 21/12 às 23:13" quando é outro dia. A data passa por `datas`. */
function naFila(iso: string, agora: number): string {
  const [data, hora] = partes(iso);
  return data === partes(agora)[0] ? t("Na fila desde {hora}", { hora }) : t("Na fila desde {dia} às {hora}", { dia: datas(data.slice(0, 5)), hora });
}

/** "SUPERVISOR chamado às 22:29" quando é hoje; "SUPERVISOR chamado em 20/12 às 22:29" quando é outro dia. */
function quando(iso: string, agora: number): string {
  const [data, hora] = partes(iso);
  return data === partes(agora)[0] ? t("SUPERVISOR chamado às {hora}", { hora }) : t("SUPERVISOR chamado em {dia} às {hora}", { dia: datas(data.slice(0, 5)), hora });
}

/** Frase que avisa quando a arquitetura vai aparecer. */
const depois = (): string => t("A arquitetura aparece aqui quando o SUPERVISOR for chamado.");

/** Tarefa sem supervisor: a situação em uma frase e, só quando a arquitetura ainda pode aparecer, o que vai acontecer. */
export function semSupervisor(estado: string | null, criadaEm: string | null, bot: string, agora: number): [situacao: string, depois: string | null] {
  switch (estado) {
    case "planned":
      return [criadaEm === null ? "Na fila" : naFila(criadaEm, agora), depois()];
    case "in_progress":
      return [t("Em andamento na conversa de {bot}, sem SUPERVISOR até agora", { bot }), depois()];
    case "needs_you":
      return [t("Esperando a sua resposta, sem SUPERVISOR até agora"), depois()];
    case "waiting":
      return [t("Esperando, sem SUPERVISOR até agora"), depois()];
    case "canceled":
      return [t("Cancelada antes de chamar um SUPERVISOR"), null];
    case "done":
      return [t("Feita na conversa de {bot}, sem chamar SUPERVISOR", { bot }), null];
    // estado desconhecido: não dá para prometer nada
    default:
      return [t("Estado desconhecido, sem SUPERVISOR até agora"), null];
  }
}

/** Despacho que ainda roda ou espera você: vem primeiro e leva a marca "agora". */
export const vivo = (codigo: string | null | undefined): boolean => codigo === "andamento" || codigo === "esperando";

type ComEstado = { inicio: string | null; estadoAgente: { codigo: string } | null };

// sem início vai para o fim, nas duas direções
/** Comparador crescente de instantes em ms; `null` vai para o fim. */
const cresce = (a: number | null, b: number | null) => (a === null ? (b === null ? 0 : 1) : b === null ? -1 : a - b);
/** Comparador decrescente de instantes em ms; `null` vai para o fim. */
const decresce = (a: number | null, b: number | null) => (a === null ? (b === null ? 0 : 1) : b === null ? -1 : b - a);

/**
 * Ordem de exibição. `n` é o número pela ordem de início (1 = o primeiro). Vivos primeiro; o resto do mais recente para o mais antigo.
 * A lista de entrada não muda.
 */
export function ordemDosDespachos<T extends ComEstado>(lista: readonly T[]): { n: number; d: T }[] {
  /** Início do despacho de índice `i` em ms de época; `null` sem início. */
  const tempo = (i: number) => (lista[i]!.inicio === null ? null : Date.parse(lista[i]!.inicio!));
  const idx = lista.map((_, i) => i);
  const n: number[] = [];
  [...idx].sort((a, b) => cresce(tempo(a), tempo(b)) || a - b).forEach((i, k) => (n[i] = k + 1));
  /** Ordena no próprio array os índices do mais recente ao mais antigo; empate pelo índice. */
  const porDataDesc = (xs: number[]) => xs.sort((a, b) => decresce(tempo(a), tempo(b)) || a - b);
  const vivos = porDataDesc(idx.filter((i) => vivo(lista[i]!.estadoAgente?.codigo)));
  const demais = porDataDesc(idx.filter((i) => !vivo(lista[i]!.estadoAgente?.codigo)));
  return [...vivos, ...demais].map((i) => ({ n: n[i]!, d: lista[i]! }));
}

/**
 * Nome do despacho. A Orca corta o título em 80 letras e repete o da tarefa: quando o título é só o da tarefa (inteiro ou cortado),
 * o nome é "SUPERVISOR chamado às HH:mm" (com o dia quando é outro); "<tarefa> · parte" vira a parte; senão, o próprio título.
 */
export function nomeDoDespacho(titulo: string, tarefa: string, inicio: string | null, agora: number): string {
  const reticencias = /(\.\.\.|…)$/;
  const semReticencias = titulo.replace(reticencias, "");
  const repete = titulo === tarefa || (reticencias.test(titulo) && semReticencias.length > 0 && tarefa.startsWith(semReticencias));
  if (repete) return inicio === null ? t("SUPERVISOR chamado") : quando(inicio, agora);
  const prefixo = `${tarefa} · `;
  if (titulo.startsWith(prefixo) && titulo.length > prefixo.length) {
    const parte = titulo.slice(prefixo.length);
    return parte.charAt(0).toUpperCase() + parte.slice(1);
  }
  return titulo;
}

export type Pedaco = { tipo: "texto" | "forte" | "codigo"; texto: string };
export type Bloco = { tipo: "paragrafo" | "titulo"; linhas: Pedaco[][] } | { tipo: "lista" | "numerada"; itens: Pedaco[][] };

const MARCAS = /\*\*([^*\n]+?)\*\*|`([^`\n]+)`/g;

/** Trechos de uma linha: `**negrito**` e `` `código` ``. Texto literal, nunca HTML; um `**` sem par some e não sobra na tela. */
export function pedacos(texto: string): Pedaco[] {
  const out: Pedaco[] = [];
  let ultimo = 0;
  /** Acrescenta um trecho simples sem os `**` sem par; trecho que fica vazio não entra. */
  const solto = (t: string) => {
    const limpo = t.replaceAll("**", "");
    if (limpo !== "") out.push({ tipo: "texto", texto: limpo });
  };
  for (const m of texto.matchAll(MARCAS)) {
    const at = m.index ?? 0;
    solto(texto.slice(ultimo, at));
    if (m[1] !== undefined) out.push({ tipo: "forte", texto: m[1] });
    else out.push({ tipo: "codigo", texto: m[2]! });
    ultimo = at + m[0].length;
  }
  solto(texto.slice(ultimo));
  return out;
}

type Cru = { tipo: "paragrafo" | "titulo"; linhas: string[] } | { tipo: "lista" | "numerada"; itens: string[] };

/**
 * Resumo em blocos: parágrafos, títulos (`#`), listas (`-`) e numeradas (`1.` ou `1)`). Linha recuada continua o item anterior.
 * CRLF vale como quebra de linha.
 */
export function blocos(texto: string): Bloco[] {
  const cru: Cru[] = [];
  let aberto: Cru | undefined;
  for (const bruta of texto.replace(/\r\n?/g, "\n").split("\n")) {
    const linha = bruta.trimEnd();
    const t = linha.trim();
    if (t === "") {
      aberto = undefined;
      continue;
    }
    const titulo = /^#{1,6}\s+(.*)$/.exec(t);
    const marca = /^(-|\d+[.)])\s+(.*)$/.exec(linha);
    if (titulo) {
      cru.push({ tipo: "titulo", linhas: [titulo[1]!] });
      aberto = undefined;
    } else if (marca) {
      const tipo = marca[1] === "-" ? "lista" : "numerada";
      if (aberto && (aberto.tipo === "lista" || aberto.tipo === "numerada") && aberto.tipo === tipo) aberto.itens.push(marca[2]!);
      else {
        aberto = { tipo, itens: [marca[2]!] };
        cru.push(aberto);
      }
    } else if (aberto && "itens" in aberto && /^\s/.test(linha)) {
      aberto.itens[aberto.itens.length - 1] += ` ${t}`;
    } else if (aberto && "linhas" in aberto) {
      aberto.linhas.push(t);
    } else {
      aberto = { tipo: "paragrafo", linhas: [t] };
      cru.push(aberto);
    }
  }
  return cru.map((b): Bloco => ("itens" in b ? { tipo: b.tipo as "lista" | "numerada", itens: b.itens.map(pedacos) } : { tipo: b.tipo as "paragrafo" | "titulo", linhas: b.linhas.map(pedacos) }));
}
