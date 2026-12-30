// A linha do tempo da aba Agile: trechos, tempo e linhas. Funções puras (tela e teste); é a conta de tests/fixtures/agile-epico/contas.mjs, tipada.

/** Situação de uma passagem, como `/api/agile/trabalho` a manda. */
export type EstadoDaPassagem = "planejada" | "andamento" | "esperando" | "concluida" | "cancelada";
/** [início, fim (nulo: ainda está nela), situação], em milissegundos. */
export type Passagem = [de: number, ate: number | null, estado: EstadoDaPassagem];
/** Situação de um trecho. "nada" é o intervalo em que nenhuma passagem aberta cobre. */
export type EstadoDoTrecho = "andamento" | "esperando" | "planejada" | "nada";
/** [início, fim, situação], em milissegundos. */
export type Trecho = [de: number, ate: number, estado: EstadoDoTrecho];
/** A unidade de tempo que `tempo` pede: dia, hora ou minuto. */
export type Unidade = "d" | "h" | "min";

/** Da mais forte para a mais fraca: no mesmo instante vale a primeira que estiver aberta. */
const FORTES = ["andamento", "esperando", "planejada"] as const;
type Forte = (typeof FORTES)[number];
/** Verdadeiro para andamento, esperando e planejada, as situações que viram trecho. */
const ehForte = (e: EstadoDaPassagem): e is Forte => (FORTES as readonly string[]).includes(e);

/** Junta as passagens de várias histórias numa linha só: em cada instante vale a mais forte; sem nenhuma aberta, "nada". Trechos iguais emendados. */
export function trechos(listas: Passagem[][], agora: number): Trecho[] {
  const p: [number, number, Forte][] = [];
  for (const [a, b, e] of listas.flat()) {
    if (!ehForte(e)) continue;
    const fim = b ?? agora;
    if (fim > a) p.push([a, fim, e]);
  }
  const cortes = [...new Set(p.flatMap(([a, b]) => [a, b]))].sort((x, y) => x - y);
  const r: Trecho[] = [];
  for (let k = 0; k < cortes.length - 1; k++) {
    const a = cortes[k]!;
    const b = cortes[k + 1]!;
    const aqui = p.filter((x) => x[0] < b && x[1] > a).map((x) => x[2]);
    const s: EstadoDoTrecho = FORTES.find((f) => aqui.includes(f)) ?? "nada";
    const u = r[r.length - 1];
    if (u && u[2] === s) u[1] = b;
    else r.push([a, b, s]);
  }
  return r;
}

/** "47 min", "1 h 8 min", "2 d 11 h": até duas unidades, sem segundos; menos de um minuto é "1 min". `int` formata os dias; `unidade` dá o nome de cada unidade. */
export function tempo(ms: number, int: (n: number) => string = String, unidade: (u: Unidade) => string = (u) => u): string {
  const m = Math.max(1, Math.round(ms / 6e4));
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  return d
    ? `${int(d)} ${unidade("d")}${h % 24 ? ` ${h % 24} ${unidade("h")}` : ""}`
    : h
      ? `${h} ${unidade("h")}${m % 60 ? ` ${m % 60} ${unidade("min")}` : ""}`
      : `${m} ${unidade("min")}`;
}

/** O que `linhas` lê de `/api/agile`: só os campos da conta. */
export interface AgileDaLinha {
  factories: { id: string }[];
  epicos: { chave: string; factory: string }[];
  historias: { numero: number; factory: string; epico: string | null; coluna: string | null; terminadaEm: string | null }[];
}
export interface LinhaDoEpico {
  /** chave do épico; nulo é "Ainda sem épico" */
  epico: string | null;
  /** números das histórias vivas do épico */
  historias: number[];
  /** quantas delas estão concluídas */
  prontas: number;
  trechos: Trecho[];
  /** fim do trabalho quando todas estão prontas; nulo se não. Pode ser NaN se a data faltar. */
  acabou: number | null;
}
export interface FactoryDaLinha {
  factory: string;
  linhas: LinhaDoEpico[];
}

/** Uma linha por épico de cada factory, na ordem do primeiro trecho; "Ainda sem épico" por último. `desde` corta a janela: épico sem trabalho depois dele não aparece. */
export function linhas(agile: AgileDaLinha, passagens: Record<string, Passagem[]>, agora: number, desde = -Infinity): FactoryDaLinha[] {
  return agile.factories
    .map((f) => {
      const vivas = agile.historias.filter((h) => h.factory === f.id && h.coluna !== null);
      const epicos = agile.epicos.filter((e) => e.factory === f.id);
      const tem = new Set(epicos.map((e) => e.chave));
      const l = [...epicos.map((e) => e.chave), null]
        .map((epico): LinhaDoEpico => {
          const hs = vivas.filter((h) => (h.epico !== null && tem.has(h.epico) ? h.epico : null) === epico);
          const prontas = hs.filter((h) => h.coluna === "concluida");
          return {
            epico,
            historias: hs.map((h) => h.numero),
            prontas: prontas.length,
            trechos: trechos(
              hs.map((h) => passagens[String(h.numero)] ?? []),
              agora,
            ),
            acabou: hs.length > 0 && prontas.length === hs.length ? Math.max(...prontas.map((h) => Date.parse(h.terminadaEm ?? ""))) : null,
          };
        })
        .filter((y) => y.trechos.some(([, b, s]) => s !== "nada" && b > desde))
        .sort((a, b) => Number(a.epico === null) - Number(b.epico === null) || (a.trechos[0]?.[0] ?? 0) - (b.trechos[0]?.[0] ?? 0));
      return { factory: f.id, linhas: l };
    })
    .filter((f) => f.linhas.length > 0);
}
