// O quadro por papel na sprint: as contas de cada papel (Scrum Master, Product Owner, Project Manager). Puro: sem DOM e sem banco.
// Cancelada (coluna nula) nunca conta. Dado que falta não vira zero: aparece como `falta` no sinal, com a quantidade que faltou.
export type Papel = "sm" | "po" | "pm";

export interface CartaoDoPapel {
  /** a coluna do Dashboard; `null` é cancelada */
  coluna: string | null;
  /** dias corridos na coluna; `null` sem cartão */
  dias: number | null;
  esperaVoce: boolean;
  epico: string | null;
  pontos: number | null;
  /** os pontos que o dono deu; `null` se ele não deu */
  seu: number | null;
  /** custo em nano-dólar; `null` se não foi calculado */
  custo: number | null;
}

export type IdSinal = "paradas" | "esperando" | "erro" | "semSeusPontos" | "epicos" | "diasRestantes" | "pontosAbertos" | "custo";
/** `falta`: quantos cartões não tinham o dado; só aparece quando falta algum. */
export interface Sinal {
  id: IdSinal;
  n: number;
  falta?: number;
}

const DIA = 86_400_000;
/** Cartões que não estão cancelados nem concluídos. */
const abertos = (cs: CartaoDoPapel[]): CartaoDoPapel[] => cs.filter((c) => c.coluna !== null && c.coluna !== "concluida");
/** Cartões com coluna: a nula é cancelada. */
const naoCancelados = (cs: CartaoDoPapel[]): CartaoDoPapel[] => cs.filter((c) => c.coluna !== null);
/** Total da lista; vazia dá 0. */
const soma = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
/** `{ falta: n }` quando faltou dado em `n` cartões; com zero, objeto vazio. */
const falta = (n: number): { falta?: number } => (n > 0 ? { falta: n } : {});

/** Dias úteis (segunda a sexta) depois de `hoje` até `fim`, inclusive. Datas `AAAA-MM-DD`. Sem intervalo, zero. */
export function diasUteisRestantes(hoje: string, fim: string): number {
  let n = 0;
  for (let d = Date.parse(`${hoje}T00:00:00Z`) + DIA; d <= Date.parse(`${fim}T00:00:00Z`); d += DIA) {
    const dia = new Date(d).getUTCDay();
    if (dia !== 0 && dia !== 6) n += 1;
  }
  return n;
}

/** Dias corridos inteiros desde `desde` até `agora`. Instante no futuro vale zero. */
export function diasNaColuna(desde: string, agora: Date): number {
  return Math.max(0, Math.floor((agora.getTime() - Date.parse(desde)) / DIA));
}

/**
 * Os sinais de cada papel, na ordem da tela. SM: paradas (3 dias ou mais), esperando você, com erro.
 * PO: abertas sem os pontos do dono, épicos na sprint. PM: dias úteis (só se há sprint), pontos abertos, custo.
 */
export function sinaisDoPapel(papel: Papel, cartoes: CartaoDoPapel[], diasRestantes: number | null): Sinal[] {
  const abertas = abertos(cartoes);
  const vivos = naoCancelados(cartoes);
  if (papel === "sm")
    return [
      { id: "paradas", n: abertas.filter((c) => c.dias !== null && c.dias >= 3).length },
      { id: "esperando", n: abertas.filter((c) => c.esperaVoce).length },
      { id: "erro", n: abertas.filter((c) => c.coluna === "erro").length },
    ];
  if (papel === "po")
    return [
      { id: "semSeusPontos", n: abertas.filter((c) => c.seu === null).length },
      { id: "epicos", n: new Set(vivos.flatMap((c) => (c.epico === null ? [] : [c.epico]))).size },
    ];
  const sinais: Sinal[] = [];
  if (diasRestantes !== null) sinais.push({ id: "diasRestantes", n: diasRestantes });
  const pontosSemDado = abertas.filter((c) => c.pontos === null).length;
  sinais.push({ id: "pontosAbertos", n: soma(abertas.flatMap((c) => (c.pontos === null ? [] : [c.pontos]))), ...falta(pontosSemDado) });
  const custoSemDado = vivos.filter((c) => c.custo === null).length;
  sinais.push({ id: "custo", n: soma(vivos.flatMap((c) => (c.custo === null ? [] : [c.custo]))), ...falta(custoSemDado) });
  return sinais;
}
