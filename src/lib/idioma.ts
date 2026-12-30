// F28 idioma-base: a tabela de textos, o idioma escolhido, `t` (texto de tela) e `traduz` (texto de interface que já vem pronto do servidor).
import aoVivo from "../i18n/ao-vivo.json";
import casca from "../i18n/casca.json";
import fonte from "../i18n/fonte.json";
import foto from "../i18n/foto.json";
import principal from "../i18n/principal.json";
import desempenho from "../i18n/desempenho.json";
import spec from "../i18n/spec.json";
import agile from "../i18n/agile.json";
import conversa from "../i18n/conversa.json";
import traces from "../i18n/traces.json";
import testeSimples from "../i18n/teste-simples.json";
import listas from "../i18n/listas.json";
import finops from "../i18n/finops.json";
import como from "../i18n/como.json";
import factoryNaAba from "../i18n/factory-na-aba.json";
import estadoWorker from "../i18n/estado-worker.json";
import arquitetura from "../i18n/arquitetura.json";
import detalhe from "../i18n/detalhe.json";
import agileMuda from "../i18n/agile-muda.json";
import agileEpico from "../i18n/agile-epico.json";
import agentes from "../i18n/agentes.json";
import quadroAgile from "../i18n/quadro-agile.json";
import backlog from "../i18n/backlog.json";
import agentesRankings from "../i18n/agentes-rankings.json";
import agileTempo from "../i18n/agile-tempo.json";
import tempos from "../i18n/tempos.json";
import agileRelatorios from "../i18n/agile-relatorios.json";
import sprintQuadro from "../i18n/sprint-quadro.json";
import agentesDesenho from "../i18n/agentes-desenho.json";
import periodo from "../i18n/periodo.json";
import fluxo from "../i18n/fluxo.json";
import lista from "../i18n/lista.json";
import pessoas from "../i18n/pessoas.json";
import comentario from "../i18n/comentario.json";
import relatorios from "../i18n/relatorios.json";
import giro from "../i18n/giro.json";
import tokenomics from "../i18n/tokenomics.json";
import factorySchool from "../i18n/factory-school.json";
import esperas from "../i18n/esperas.json";

export type Idioma = "pt" | "es" | "en";

/** Todas as tabelas de `src/i18n` somadas: texto em português → [espanhol, inglês]. */
export const TEXTOS = { ...casca, ...principal, ...fonte, ...foto, ...desempenho, ...aoVivo, ...agile, ...spec, ...traces, ...listas, ...finops, ...conversa, ...como, ...arquitetura, ...estadoWorker, ...detalhe, ...factoryNaAba, ...agileMuda, ...agileEpico, ...agentes, ...quadroAgile, ...backlog, ...agentesRankings, ...agileTempo, ...tempos, ...agileRelatorios, ...sprintQuadro, ...agentesDesenho, ...periodo, ...fluxo, ...lista, ...comentario, ...relatorios, ...pessoas, ...testeSimples, ...giro, ...tokenomics, ...factorySchool, ...esperas };
/** Chave de tela: só texto que está na tabela compila. */
export type Chave = keyof typeof TEXTOS;

export const IDIOMAS: Record<Idioma, { lang: string; sigla: string; nome: string }> = {
  pt: { lang: "pt-BR", sigla: "PT-BR", nome: "Português (Brasil)" },
  es: { lang: "es-ES", sigla: "ES-ES", nome: "Español (España)" },
  en: { lang: "en-US", sigla: "EN-US", nome: "English (United States)" },
};
/** Empresas donas das tabelas de preço: nome próprio, igual nos três idiomas. */
export const EMPRESAS: Record<string, string> = { anthropic: "Anthropic", openai: "OpenAI" };

// nome novo para esquecer, uma vez, o cookie antigo: ele podia guardar uma troca feita sem querer pelas setas do teclado
export const COOKIE_IDIOMA = "obs-idioma-escolhido";

// o idioma de agora fica aqui porque `t` também é chamado fora de componentes
let atual: Idioma = "pt";

/** Escolhe o idioma de agora: `t` e `traduz` passam a usá-lo. */
export function define(idioma: Idioma): void {
  atual = idioma;
}
/** Código de localidade do idioma de agora, para formatar números e datas. */
export function localAtual(): string {
  return IDIOMAS[atual].lang;
}
/** A escolha guardada vence; qualquer outro valor (ou nenhum) fica no `padrao`. */
export function lerIdioma(valor: string | undefined, padrao: Idioma = "pt"): Idioma {
  return valor === "pt" || valor === "es" || valor === "en" ? valor : padrao;
}

const LUGAR = /\{(\w+)\}/g;
/** Troca cada `{lugar}` pelo valor numa passada só: um valor nunca é lido de novo. Lugar sem valor fica escrito. */
const preenche = (texto: string, valores: Record<string, string | number>): string =>
  texto.replace(LUGAR, (lugar, nome: string) => (Object.hasOwn(valores, nome) ? String(valores[nome]) : lugar));

/** O texto de tela na língua de agora. `valores` troca os lugares; `constructor` e outros nomes herdados não são valor. */
export function t(chave: Chave, valores: Record<string, string | number> = {}): string {
  const texto = atual === "pt" ? chave : TEXTOS[chave][atual === "es" ? 0 : 1];
  return preenche(texto, valores);
}

/**
 * Relógio de texto no idioma: em inglês, cada "14:07" ou "14:07:09" vira "02:07 PM" ou "02:07:09 PM"; nos outros fica em 24 h.
 * Instante ISO ("…T14:07") não é tocado.
 */
export function relogio(texto: string): string {
  if (atual !== "en") return texto;
  return texto.replace(/(?<![\d:T])([01]\d|2[0-3])(:[0-5]\d(?::[0-5]\d)?)(?![\d:])/g, (_, h: string, resto: string) =>
    `${String(Number(h) % 12 || 12).padStart(2, "0")}${resto} ${Number(h) < 12 ? "AM" : "PM"}`);
}

/**
 * Datas de texto na ordem do idioma. Só inglês muda: a hora passa por `relogio`, "21/12/2026 a 27/12/2026" vira "12/21/2026 to 12/27/2026";
 * "1 a 22/11" vira "11/1 to 11/22" (o dia sem mês pega o mês da outra data). O resto fica como veio.
 */
export function datas(texto: string): string {
  if (atual !== "en") return texto;
  return relogio(texto)
    .replace(/(\d{1,2})\/(\d{1,2})/g, "$2/$1")
    .replace(/(?<![\d:/])(\d{1,2}) a (\d{1,2})\/(\d{1,2})(?![\d:/])/g, "$2/$1 to $2/$3")
    .replace(/(\d) a (?=\d)/g, "$1 to ");
}

/** Protege os metacaracteres para o texto casar literalmente numa expressão regular. */
const escapa = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Cada texto da tabela como expressão: o fixo casa inteiro e cada lugar casa qualquer coisa. */
const FORMAS = (Object.keys(TEXTOS) as Chave[]).map((chave) => {
  const partes = chave.split(/\{\w+\}/);
  return { chave, re: new RegExp(`^${partes.map(escapa).join("(.+?)")}$`), fixo: partes.join("").length };
});

/**
 * Texto de interface que já vem pronto do servidor (ou de fora da tela). Em português volta igual.
 * Nos outros, acha a chave que casa com o texto inteiro e põe os valores na tradução; se casar mais de uma, vence a de mais texto fixo.
 * Fora da tabela, volta como veio.
 */
export function traduz(texto: string): string {
  if (atual === "pt") return texto;
  let melhor: { chave: Chave; valores: Record<string, string>; fixo: number } | null = null;
  for (const { chave, re, fixo } of FORMAS) {
    const m = re.exec(texto);
    if (m === null || (melhor !== null && fixo <= melhor.fixo)) continue;
    const nomes = [...chave.matchAll(LUGAR)].map((x) => x[1]);
    melhor = { chave, valores: Object.fromEntries(nomes.map((n, i) => [n, m[i + 1]])), fixo };
  }
  return melhor === null ? texto : t(melhor.chave, melhor.valores);
}
