// Contas da aba Conversa da tarefa: filtrar, agrupar, buscar, anexos, links, pontos e limite. Puro, sem React.
import type { Historia as HistoriaDaArvore } from "../server/agile/arvore";
import type { Historia as HistoriaDaConversa } from "../server/agile/conversas";
import { localAtual, t } from "./idioma";
import { estadoDaTarefa } from "./tarefa";

export type Ac = HistoriaDaConversa["conversa"]["acontecimentos"][number];
export type Pontos = NonNullable<HistoriaDaArvore["pontos"]>;
export type Vista = "tudo" | "comentarios" | "historico";
export type Filtro = { vista: Vista; soDono: boolean };
export type Trecho = { tipo: "texto"; texto: string } | { tipo: "link"; texto: string; href: string };

const LINHAS = 20;
const JANELA_MS = 300_000;

/** Nome exibido do autor; bot sem nome aparece como "Bot que saiu". Só o nome "Agente" (a troca que o agente grava) passa pela tabela: traduzir todo nome de bot mudaria o de outro autor que coincida com um texto da tela. */
export function nomeDoAutor(a: Ac["autor"]): string {
  if (a.tipo === "dono") return t("Você");
  if (a.tipo === "orca") return "Orca";
  if (a.nome === "Agente") return t("Agente");
  return a.nome ?? t("Bot que saiu");
}

/** Acontecimentos da vista pedida. Com `soDono`, ficam só os comentários da pessoa usuária e a vista é ignorada. */
export function filtrar(ev: Ac[], { vista, soDono }: Filtro): Ac[] {
  if (soDono) return ev.filter((a) => a.tipo === "comentario" && a.autor.tipo === "dono");
  if (vista === "tudo") return ev;
  return ev.filter((a) => (a.tipo === "comentario") === (vista === "comentarios"));
}

/** O que pode juntar: mudança de texto, trabalho ligado e comentário de bot sem pergunta. Nunca o do dono. */
function familia(a: Ac): string | null {
  if (a.autor.tipo === "dono") return null;
  if (a.tipo === "edicao") return a.campo === "titulo" ? null : "edicao";
  if (a.tipo === "ligacao") return "ligacao";
  if (a.tipo === "comentario" && a.autor.tipo === "bot" && a.perguntas.length === 0) return "comentario";
  return null;
}

/** Vizinhos iguais, cada um a até 5 min do anterior. Comentários só juntam de três em diante. */
export function agrupar(ev: Ac[]): Ac[][] {
  const grupos: Ac[][] = [];
  for (const a of ev) {
    const grupo = grupos.at(-1);
    const antes = grupo?.at(-1);
    const f = familia(a);
    if (antes && f !== null && familia(antes) === f && antes.autor.nome === a.autor.nome && antes.autor.tipo === a.autor.tipo && Date.parse(a.em) - Date.parse(antes.em) <= JANELA_MS) grupo!.push(a);
    else grupos.push([a]);
  }
  return grupos.flatMap((g) => (g.length === 2 && g[0]!.tipo === "comentario" ? g.map((a) => [a]) : [g]));
}

/** Sem acento e sem maiúscula, guardando de onde cada letra veio. */
function dobra(texto: string): { dobrado: string; de: number[] } {
  let dobrado = "";
  const de: number[] = [];
  let i = 0;
  for (const letra of texto) {
    const limpa = letra.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    for (let k = 0; k < limpa.length; k++) de.push(i);
    dobrado += limpa;
    i += letra.length;
  }
  de.push(texto.length);
  return { dobrado, de };
}

/** Parte o texto em trechos, marcando onde o termo aparece sem olhar acento nem caixa. Termo vazio dá um trecho sem marca; texto vazio, lista vazia. */
export function marcas(texto: string, termo: string): { texto: string; marca: boolean }[] {
  const q = dobra(termo.trim()).dobrado;
  const { dobrado, de } = dobra(texto);
  const partes: { texto: string; marca: boolean }[] = [];
  let ate = 0;
  for (let i = q ? dobrado.indexOf(q) : -1; i >= 0; i = dobrado.indexOf(q, i + q.length)) {
    const [ini, fim] = [de[i]!, de[i + q.length]!];
    if (ini > ate) partes.push({ texto: texto.slice(ate, ini), marca: false });
    partes.push({ texto: texto.slice(ini, fim), marca: true });
    ate = fim;
  }
  if (ate < texto.length) partes.push({ texto: texto.slice(ate), marca: false });
  return partes;
}

const ANEXO = /^@\/\S*\/agent-session-attachments\/[^/\s]+\/(\S+)$/;

/** O texto sem as linhas de anexo e o nome de cada arquivo: o caminho do computador não sai daqui. */
export function separaAnexos(texto: string): [string, string[]] {
  const anexos: string[] = [];
  const fica = texto.split("\n").filter((linha) => {
    const nome = ANEXO.exec(linha.trim())?.[1];
    if (nome) anexos.push(nome);
    return !nome;
  });
  return [anexos.length ? fica.join("\n").trimEnd() : texto, anexos];
}

/** Só o que se lê na tela, nunca o nome de um campo. */
function lido(a: Ac): string[] {
  const nome = nomeDoAutor(a.autor);
  switch (a.tipo) {
    case "comentario": {
      const [texto, anexos] = separaAnexos(a.texto);
      return [nome, texto, ...anexos, ...a.perguntas.flatMap((p) => [p.texto, ...p.opcoes])];
    }
    case "situacao":
      return [nome, a.nota ?? "", a.de ? t(estadoDaTarefa(a.de).texto as never) : "", a.para ? t(estadoDaTarefa(a.para).texto as never) : ""];
    case "edicao":
    case "mudanca":
      return [nome, a.de ?? "", a.para ?? ""];
    case "ligacao":
      return [nome, a.titulo ?? "", a.alvo === "pr" ? a.ref : ""];
    default:
      return [nome];
  }
}

/** Acontecimentos cujo texto legível contém o termo; termo vazio devolve a própria lista. */
export function buscar(ev: Ac[], termo: string): Ac[] {
  const q = dobra(termo.trim()).dobrado;
  return q ? ev.filter((a) => lido(a).some((x) => dobra(x).dobrado.includes(q))) : ev;
}

/** As linhas da tela, na ordem dela. Na busca não há grupo; `ev` vem na ordem do servidor. */
export function montar(ev: Ac[], { vista, soDono, termo = "", novo = true }: Filtro & { termo?: string; novo?: boolean }): Ac[][] {
  const filtrados = filtrar(ev, { vista, soDono });
  const grupos = termo.trim() ? buscar(filtrados, termo).map((a) => [a]) : agrupar(filtrados);
  return novo ? grupos.reverse() : grupos;
}

// endereço para em espaço, aspas e sinais de marcação
const LINK = /\[([^\]\n]+)\]\((https?:\/\/[^\s<>"'`“”‘’«»()]+(?:\([^\s()]*\)[^\s<>"'`()]*)?)\)|(https?:\/\/[^\s<>"'`“”‘’«»\\]+)/gi;

/** O ponto final (e o parêntese sem par) fica fora do endereço. */
function apara(url: string): string {
  let u = url;
  for (;;) {
    const fim = u.at(-1)!;
    const sobra = /[.,;:!?\]}*_|]/.test(fim) || (fim === ")" && u.split("(").length < u.split(")").length);
    if (!sobra) return u;
    u = u.slice(0, -1);
  }
}

/** Separa do texto os links http(s), soltos ou em markdown. Texto vazio dá lista vazia. */
export function acharLinks(texto: string): Trecho[] {
  const out: Trecho[] = [];
  let ate = 0;
  /** Acrescenta como texto o que há entre o último link e a posição `fim`. */
  const solto = (fim: number) => {
    if (fim > ate) out.push({ tipo: "texto", texto: texto.slice(ate, fim) });
  };
  for (const m of texto.matchAll(LINK)) {
    const at = m.index ?? 0;
    const href = m[2] ?? apara(m[3]!);
    if (/^https?:\/\/$/i.test(href)) continue;
    solto(at);
    out.push({ tipo: "link", texto: m[1] ?? href, href });
    ate = at + (m[2] ? m[0].length : href.length);
  }
  solto(texto.length);
  return out;
}

/** A conta dos pontos; medido sem as partes não tem o que dizer. */
export function textoDosPontos(p: Pontos | null): string {
  if (!p) return t("sem pontos");
  if (p.origem === "estimado") {
    const [so, com] = t("estimado · estimado: {porque}").split(" · ");
    // o motivo entra depois do corte: ele pode ter " · " dentro
    return p.porque ? com!.replace("{porque}", () => p.porque!) : so!;
  }
  if (!p.etapas) return "";
  const n = p.etapas.xs + p.etapas.s;
  /** Número com o milhar do idioma atual. */
  const num = (x: number) => x.toLocaleString(localAtual(), { useGrouping: "auto" });
  return t(n === 1 ? "medido: 1 parte, {m} min" : "medido: {n} partes, {m} min cada, em média", { n: num(n), m: num(Math.round(p.etapas.minutos)) });
}

/** Os primeiros itens até o limite (20 por padrão). */
export const visiveis = <T>(itens: T[], limite = LINHAS): T[] => itens.slice(0, limite);
/** Rótulo "Mostrar mais {n} de {total}", com `n` de no máximo 20; espera total maior que o limite. */
export const rotuloMais = (total: number, limite = LINHAS): string =>
  t("Mostrar mais {n} de {total}", { n: Math.min(LINHAS, total - limite).toLocaleString(localAtual(), { useGrouping: "auto" }), total: total.toLocaleString(localAtual(), { useGrouping: "auto" }) });
/** Sobe o limite pelo número de itens novos; número negativo não o diminui. */
export const limiteAoVivo = (limite: number, novos: number): number => limite + Math.max(0, novos);
/** O corte é de 10 linhas: o botão só vale com mais de duas escondidas. */
export const temMais = (altura: number, limite: number): boolean => altura - limite > limite / 5;
