// T-20261222-centavo-primeiro-nivel: a conta pura do bloco "Cada centavo tem dono" (sem DOM nem banco).
// Soma em nano-dólar (inteiros; 1 centavo = 10.000.000 nano) e só converte em centavos no fim.
import type { Medida } from "./medidas";

export type Papel = "supervisor" | "worker" | "juiz" | "agente" | "bot";

/** Uma linha agregada: o dia, a factory (`null` = sem factory), o papel, quem (especialidade, ou o nome do bot) e as somas. */
export interface Linha {
  dia: string;
  factory: string | null;
  papel: Papel;
  quem: string | null;
  nano: number;
  chamadas: number;
  semPreco: number;
}

/** A chegada: a medida (read_at − ts, em segundos) das chamadas lidas desde o arranque, e `total`, quantas chamadas há nas três horas (com ou sem tempo medido). */
export interface Chegada extends Medida {
  /** ausente em respostas antigas (antes do total); quando há, conta as chamadas com ou sem tempo medido */
  total?: number;
}

/** O `gastos` da resposta de `/api/tokenomics`. `chegada`: a medida das chamadas das últimas três horas, desde o arranque; `null` sem medida. */
export interface Gastos {
  corte: string | null;
  linhas: Linha[];
  chegada: Chegada | null;
}

export interface Recorte {
  de: string;
  ate: string;
  factory: string | null;
}

/** O que a tela mostra para um recorte: os números em nano e as linhas que entram nele. */
export interface Resumo {
  total: number;
  /** dentro das factories: papel que não é bot e factory não nula */
  dentro: number;
  /** conversas com os bots, de dentro ou de fora de factory */
  bots: number;
  /** agentes sem factory (papel que não é bot) */
  avulsos: number;
  /** só o que está dentro das factories */
  porPapel: { supervisor: number; worker: number; juiz: number; agente: number };
  chamadas: number;
  semPreco: number;
  linhas: Linha[];
}

const CENTAVO = 10_000_000;
/** Nomes que não são especialidade declarada (aparecem com o nome, mas não contam). */
const GENERICOS = new Set(["general-purpose", "claude", "Explore", "Plan", "fork"]);

/**
 * Centavos de cada parte, meio para cima. A diferença para o total vai, um centavo por vez, para a parte que o
 * arredondamento mais mudou no sentido da correção (falta: a que mais perdeu; sobra: a que mais ganhou). Empate: a primeira.
 */
export function centavosDe(partes: number[], total: number): number[] {
  const c = partes.map((n) => Math.floor((n + CENTAVO / 2) / CENTAVO));
  // quanto o arredondamento mexeu, em nano (inteiro, sem erro de ponto flutuante): centavos × 10.000.000 − nano
  const mexeu = partes.map((n, i) => c[i]! * CENTAVO - n);
  let falta = Math.floor((total + CENTAVO / 2) / CENTAVO) - c.reduce((s, x) => s + x, 0);
  while (falta !== 0 && partes.length > 0) {
    const passo = Math.sign(falta);
    let i = 0;
    for (let k = 1; k < partes.length; k++) {
      // falta: o menor (mais perdeu); sobra: o maior (mais ganhou). Empate fica com o primeiro.
      if (passo > 0 ? mexeu[k]! < mexeu[i]! : mexeu[k]! > mexeu[i]!) i = k;
    }
    const proximo = c[i]! + passo;
    c[i] = proximo;
    mexeu[i] = mexeu[i]! + passo * CENTAVO;
    falta -= passo;
  }
  return c;
}

/** O recorte: as linhas do período e, com uma factory escolhida, só as dela (a linha de bots não entra). */
export function resumo(gastos: Gastos, { de, ate, factory }: Recorte): Resumo {
  /** Diz se a linha entra pela factory escolhida: `null` são todas, "sem-factory" as sem factory; uma factory deixa os bots fora. */
  const noRecorte = (l: Linha) => factory === null || (factory === "sem-factory" ? l.factory === null : l.factory === factory && l.papel !== "bot");
  const linhas = gastos.linhas.filter((l) => l.dia >= de && l.dia <= ate && noRecorte(l));
  /** Nano dólar somado das linhas do recorte que passam no filtro; nenhuma dá 0. */
  const soma = (f: (l: Linha) => boolean) => linhas.filter(f).reduce((s, l) => s + l.nano, 0);
  /** Nano dólar de um papel dentro das factories. */
  const dentroDe = (papel: Papel) => soma((l) => l.factory !== null && l.papel === papel);
  const dentro = soma((l) => l.factory !== null && l.papel !== "bot");
  const bots = soma((l) => l.papel === "bot");
  const avulsos = soma((l) => l.factory === null && l.papel !== "bot");
  return {
    total: dentro + bots + avulsos,
    dentro,
    bots,
    avulsos,
    porPapel: { supervisor: dentroDe("supervisor"), worker: dentroDe("worker"), juiz: dentroDe("juiz"), agente: dentroDe("agente") },
    chamadas: linhas.reduce((s, l) => s + l.chamadas, 0),
    semPreco: linhas.reduce((s, l) => s + l.semPreco, 0),
    linhas,
  };
}

/** Nano dólar de juízes e agentes dentro das factories. */
const outrosDe = (r: Resumo): number => r.porPapel.juiz + r.porPapel.agente;

/**
 * Quanto de cada dólar dentro das factories foi para supervisores e workers, em centavos inteiros (meio para cima).
 * Se arredonda para 100 mas sobra centavo para juízes ou agentes, é 99: nunca se diz "cada centavo" quando não é.
 */
export function parteDeN(r: Resumo): number | null {
  if (r.dentro === 0) return null;
  const pessoas = r.porPapel.supervisor + r.porPapel.worker;
  let n = Math.floor((200 * pessoas + r.dentro) / (2 * r.dentro));
  if (n === 100 && outrosDe(r) > 0) n = 99;
  return n;
}

/** Vale "cada centavo gasto dentro das factories foi para eles": 100 e nenhum juiz ou agente dentro. */
export function todoCentavo(r: Resumo): boolean {
  return parteDeN(r) === 100 && outrosDe(r) === 0;
}

/** Porcentagem de supervisores e workers dentro das factories com especialidade declarada (uma casa); `null` sem gasto deles. */
export function especialidadeDe(r: Resumo): number | null {
  const eles = r.linhas.filter((l) => l.factory !== null && (l.papel === "supervisor" || l.papel === "worker"));
  const total = eles.reduce((s, l) => s + l.nano, 0);
  if (total === 0) return null;
  const declarada = eles.filter((l) => l.quem !== null && !GENERICOS.has(l.quem)).reduce((s, l) => s + l.nano, 0);
  return Math.round((declarada * 1000) / total) / 10;
}

/** Uma fatia de um nível: `normal` tem a chave; `outras` é o resto (`n` fatias); `sem` é a conta sem especialidade. */
export interface Fatia {
  tipo: "normal" | "outras" | "sem";
  chave: string | null;
  nano: number;
  cents: number;
  n: number;
}

/** A janela da tela: o mesmo recorte de `resumo`. */
export type Janela = Recorte;

/** Até quantas fatias nomeadas um nível mostra; o resto vai para "outras". */
const MAX_FATIAS = 6;
const PAPEIS_DENTRO = ["supervisor", "worker", "juiz", "agente"];
const PAPEIS_FORA = ["bot", "avulso"];

/** Os filhos de `pai` em nano, sem arredondar (chave `null` = sem especialidade). Caminho que não existe: nenhum. */
function filhosEmNano(r: Resumo, pai: string[]): { chave: string | null; nano: number }[] {
  const [lado, papel] = pai;
  if (pai.length === 0) return [{ chave: "dentro", nano: r.dentro }, { chave: "fora", nano: r.bots + r.avulsos }];
  if (pai.length === 1) {
    if (lado === "dentro") return [{ chave: "supervisor", nano: r.porPapel.supervisor }, { chave: "worker", nano: r.porPapel.worker }, { chave: "juiz", nano: r.porPapel.juiz }, { chave: "agente", nano: r.porPapel.agente }];
    if (lado === "fora") return [{ chave: "bot", nano: r.bots }, { chave: "avulso", nano: r.avulsos }];
    return [];
  }
  if (pai.length !== 2) return [];
  // o nível de especialidade: as linhas do papel, agrupadas por `quem` (vazio = sem especialidade)
  const linhas: Linha[] | null =
    lado === "dentro" && PAPEIS_DENTRO.includes(papel ?? "")
      ? r.linhas.filter((l) => l.factory !== null && l.papel === papel)
      : lado === "fora" && papel === "bot"
        ? r.linhas.filter((l) => l.papel === "bot")
        : lado === "fora" && papel === "avulso"
          ? r.linhas.filter((l) => l.factory === null && l.papel !== "bot")
          : null;
  if (linhas === null) return [];
  const porQuem = new Map<string | null, number>();
  for (const l of linhas) porQuem.set(l.quem || null, (porQuem.get(l.quem || null) ?? 0) + l.nano);
  return [...porQuem].map(([chave, nano]) => ({ chave, nano }));
}

interface Repartida {
  chave: string | null;
  nano: number;
  cents: number;
}

/**
 * Os filhos de `pai` com centavos. Cada nível reparte o centavo do pai com `centavosDe` (D-A): a soma dos filhos é
 * sempre o centavo do pai. Os de zero centavo não entram.
 */
function repartidos(r: Resumo, pai: string[]): Repartida[] {
  const filhos = filhosEmNano(r, pai).filter((f) => f.nano > 0);
  let centavosDoPai: number;
  if (pai.length === 0) {
    centavosDoPai = Math.round(r.total / CENTAVO);
  } else {
    const acima = repartidos(r, pai.slice(0, -1)).find((f) => (f.chave ?? "") === pai[pai.length - 1]);
    if (!acima) return [];
    centavosDoPai = acima.cents;
  }
  const cents = centavosDe(
    filhos.map((f) => f.nano),
    centavosDoPai * CENTAVO,
  );
  return filhos.map((f, i) => ({ chave: f.chave, nano: f.nano, cents: cents[i] ?? 0 }));
}

/** Total das fatias em nano dólar ou em centavos, conforme `campo`; lista vazia dá 0. */
const soma = (xs: Repartida[], campo: "nano" | "cents") => xs.reduce((s, f) => s + f[campo], 0);
/** Compara dois textos por código de caractere: -1, 0 ou 1. */
const ordemDoNome = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * As fatias de um nível, dado o caminho do pai (`[]` é o primeiro nível). Até seis nomeadas, da maior para a menor
 * (empate pelo nome); o resto em "outras"; "sem especialidade" por último, fora da conta do resto.
 */
export function fatiasDoNivel(g: Gastos, janela: Janela, caminho: string[]): Fatia[] {
  const todas = repartidos(resumo(g, janela), caminho).filter((f) => f.cents > 0);
  const nomeadas = todas.filter((f) => f.chave !== null).sort((a, b) => b.nano - a.nano || ordemDoNome(a.chave ?? "", b.chave ?? ""));
  const fatias: Fatia[] = nomeadas.slice(0, MAX_FATIAS).map((f): Fatia => ({ tipo: "normal", chave: f.chave, nano: f.nano, cents: f.cents, n: 0 }));
  const resto = nomeadas.slice(MAX_FATIAS);
  if (resto.length > 0) fatias.push({ tipo: "outras", chave: null, nano: soma(resto, "nano"), cents: soma(resto, "cents"), n: resto.length });
  const sem = todas.find((f) => f.chave === null);
  if (sem) fatias.push({ tipo: "sem", chave: null, nano: sem.nano, cents: sem.cents, n: 0 });
  return fatias;
}

/** O maior prefixo de `caminho` que existe nos gastos e no recorte. O resto cai (o endereço ruim abre no nível que existe). */
export function caminhoValido(g: Gastos, janela: Janela, caminho: string[]): string[] {
  const r = resumo(g, janela);
  for (let k = 1; k <= caminho.length; k++) {
    const acima = repartidos(r, caminho.slice(0, k - 1));
    if (!acima.some((f) => (f.chave ?? "") === caminho[k - 1])) return caminho.slice(0, k - 1);
  }
  return caminho;
}

/**
 * O `?fatia=` lido: `null` para o que não é caminho (dentro|fora, papel do lado, até 64 letras no nome, texto que
 * `decodeURIComponent` não lê). Sem parâmetro, `[]`. Cada parte é lida depois de separar por `/`.
 */
export function lerCaminho(texto: string | null): string[] | null {
  if (texto === null) return [];
  const partes = texto.split("/");
  if (partes.length > 3) return null;
  const lidas: string[] = [];
  for (const p of partes) {
    try {
      lidas.push(decodeURIComponent(p));
    } catch {
      return null;
    }
  }
  const [lado, papel, quem] = lidas;
  if (lado !== "dentro" && lado !== "fora") return null;
  if (papel !== undefined && !(lado === "dentro" ? PAPEIS_DENTRO : PAPEIS_FORA).includes(papel)) return null;
  if (quem !== undefined && quem.length > 64) return null;
  return lidas;
}

/** O caminho como vai no endereço: cada parte codificada, separadas por `/` (a barra dentro de um nome vira %2F). */
export function escreveCaminho(caminho: string[]): string {
  return caminho.map((p) => encodeURIComponent(p)).join("/");
}
