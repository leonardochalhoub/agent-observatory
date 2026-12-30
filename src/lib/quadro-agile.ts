// F84 agile-quadro: as contas do quadro por épico da aba Agile, sem DOM e sem banco.
// Faixas, o que abre por padrão, as prontas, o endereço (`?visao=quadro&por=&epico=&bot=&faixas=`) e o que a pessoa mexeu.

/** Como as faixas se agrupam: por épico, por responsável ou por nada (uma faixa só). */
export type Por = "epico" | "bot" | "nada";
/** O que a pessoa abriu (`faixas=EP-4`) ou fechou (`faixas=-EP-7`) sobre o padrão. */
export interface Faixas {
  abre: string[];
  fecha: string[];
}
export interface Endereco {
  visao: "quadro" | null;
  por: Por;
  /** chave de um épico; "sem" é só as histórias sem épico; null é todos */
  epico: string | null;
  bots: string[];
  faixas: Faixas;
}
/** O que o endereço pode citar: só valor que existe vale. */
export interface Conhecidos {
  epicos: string[];
  pessoas: string[];
}
/** O mínimo que a conta precisa de uma história. `coluna` null é cancelada. */
export interface Historia {
  numero: number;
  epico: string | null;
  bot: string;
  coluna: string | null;
  esperaVoce: boolean;
}
export interface FaixaDoQuadro<H extends Historia> {
  /** chave do épico ou da pessoa; null é "Ainda sem épico"; em "tudo" não há chave */
  chave: string | null;
  tipo: "epico" | "bot" | "tudo";
  hs: H[];
}

/** Aberta é tudo que não está concluída. */
const aberta = (h: Historia): boolean => h.coluna !== null && h.coluna !== "concluida";

/** Quanto a faixa tem de trabalho em aberto (fora de Concluída). */
const quantasAbertas = <H extends Historia>(hs: H[]): number => hs.filter(aberta).length;

/**
 * As faixas na ordem da tela. Épico: a ordem de `epicos`, e "Ainda sem épico" no fim. Responsável: quem tem mais histórias abertas
 * primeiro, no empate pelo nome. Nada: uma faixa só. Faixa sem história não entra.
 */
export function faixasDoQuadro<H extends Historia>(hs: H[], epicos: { chave: string }[], por: Por): FaixaDoQuadro<H>[] {
  if (hs.length === 0) return [];
  if (por === "nada") return [{ chave: null, tipo: "tudo", hs }];
  if (por === "bot") {
    const pessoas = [...new Set(hs.map((h) => h.bot))];
    const faixas: FaixaDoQuadro<H>[] = pessoas.map((bot) => ({ chave: bot, tipo: "bot", hs: hs.filter((h) => h.bot === bot) }));
    /** Texto do desempate por nome: a chave da faixa, ou vazio sem chave. */
    const nome = (f: FaixaDoQuadro<H>) => f.chave ?? "";
    return faixas.sort((a, b) => quantasAbertas(b.hs) - quantasAbertas(a.hs) || (nome(a) < nome(b) ? -1 : nome(a) > nome(b) ? 1 : 0));
  }
  const faixas: FaixaDoQuadro<H>[] = epicos
    .map((e) => ({ chave: e.chave, tipo: "epico" as const, hs: hs.filter((h) => h.epico === e.chave) }))
    .filter((f) => f.hs.length > 0);
  const chaves = new Set(epicos.map((e) => e.chave));
  const soltas = hs.filter((h) => h.epico === null || !chaves.has(h.epico));
  if (soltas.length > 0) faixas.push({ chave: null, tipo: "epico", hs: soltas });
  return faixas;
}

/** Tem alguma história fora de Concluída: a faixa é "viva"; senão vai para as prontas. */
export const temAlgoAberto = (hs: Historia[]): boolean => hs.some(aberta);

/**
 * Abre por padrão se tem andamento, erro ou espera você; senão, só se há menos de quatro faixas vivas.
 * Uma faixa só de planejadas fica fechada quando já há quatro.
 */
export function abertaPorPadrao(hs: Historia[], quantasVivas: number): boolean {
  if (hs.some((h) => h.coluna === "andamento" || h.coluna === "erro" || h.esperaVoce)) return true;
  return quantasVivas < 4;
}

/** As vivas, cada uma com se abre por padrão; as prontas (só concluídas) vêm à parte. */
export function separaFaixas<H extends Historia>(faixas: FaixaDoQuadro<H>[]): { vivas: { faixa: FaixaDoQuadro<H>; aberta: boolean }[]; prontas: FaixaDoQuadro<H>[] } {
  const vivas = faixas.filter((f) => temAlgoAberto(f.hs));
  const prontas = faixas.filter((f) => !temAlgoAberto(f.hs));
  return { vivas: vivas.map((faixa) => ({ faixa, aberta: abertaPorPadrao(faixa.hs, vivas.length) })), prontas };
}

/** Lê o endereço. Valor que não existe em `conhecidos` é ignorado; `visao` só vale `quadro`. */
export function leEndereco(busca: string, conhecidos: Conhecidos): Endereco {
  const p = new URLSearchParams(busca);
  const lido = p.get("epico");
  const epico = lido === "sem" ? "sem" : lido !== null && conhecidos.epicos.includes(lido) ? lido : null;
  const porLido = p.get("por");
  const por: Por = porLido === "bot" ? "bot" : porLido === "nada" ? "nada" : "epico";
  const abre: string[] = [];
  const fecha: string[] = [];
  for (const item of (p.get("faixas") ?? "").split(",")) {
    if (item === "") continue;
    const fechar = item.startsWith("-");
    const chave = fechar ? item.slice(1) : item;
    if (!conhecidos.epicos.includes(chave) && !conhecidos.pessoas.includes(chave)) continue;
    (fechar ? fecha : abre).push(chave);
  }
  return {
    visao: p.get("visao") === "quadro" ? "quadro" : null,
    por,
    epico,
    bots: p.getAll("bot").filter((b) => conhecidos.pessoas.includes(b)),
    faixas: { abre, fecha },
  };
}

/** Aberta agora: o que a pessoa mexeu ganha; o resto segue o padrão. */
export function faixaAberta(padrao: boolean, faixas: Faixas, chave: string): boolean {
  if (faixas.fecha.includes(chave)) return false;
  if (faixas.abre.includes(chave)) return true;
  return padrao;
}

/** Troca o agrupamento e apaga as faixas mexidas; visão, pessoas e épico ficam. */
export function trocaPor(endereco: Endereco, por: Por): Endereco {
  return { ...endereco, por, faixas: { abre: [], fecha: [] } };
}

/** Anota que a faixa foi mexida: só entra em `abre` ou `fecha` se a pessoa levou ela para fora do padrão. */
export function mudaFaixa(faixas: Faixas, chave: string, abertaAgora: boolean, padrao: boolean): Faixas {
  const abre = faixas.abre.filter((c) => c !== chave);
  const fecha = faixas.fecha.filter((c) => c !== chave);
  if (abertaAgora !== padrao) (abertaAgora ? abre : fecha).push(chave);
  return { abre, fecha };
}

/** O valor de `faixas=` na URL: abre sem sinal, fecha com o menos. */
export const textoDasFaixas = (faixas: Faixas): string => [...faixas.abre, ...faixas.fecha.map((c) => `-${c}`)].join(",");
