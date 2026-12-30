import { reply } from "./runtime";
import type { Db } from "./db";
// Contas puras do bloco "Quanto leva e quanto custa" do FinOps: medida, tempo de trabalho e papel. Sem banco, sem arquivo.
import { quantil } from "../lib/medidas";
import { papelDaPosicao, type Papel } from "../lib/papel";

/** Com `n` < 10 (`poucas`), `p90` e `media` são null: não se mostra o 9 em cada 10 de poucas tarefas. */
export interface Medida {
  tipico: number | null;
  p90: number | null;
  media: number | null;
  n: number;
  poucas: boolean;
}
const POUCAS = 10;
/** Pausa de até este tanto entre dois registros seguidos ainda é trabalho. */
const PAUSA_MS = 600_000;

/** Mediana, p90, média e quantidade dos valores; com poucos casos p90 e média são `null`, e sem casos a mediana também. */
export function resumoDaMedida(valores: number[]): Medida {
  const v = [...valores].sort((a, b) => a - b);
  const n = v.length;
  const poucas = n < POUCAS;
  return {
    tipico: n ? quantil(v, 0.5) : null,
    p90: poucas ? null : quantil(v, 0.9),
    media: poucas ? null : v.reduce((s, x) => s + x, 0) / n,
    n,
    poucas,
  };
}

export type Trecho = [inicio: number, fim: number];

/** Os trechos de trabalho dos registros de UMA execução (instantes em ms): do primeiro ao último de cada grupo sem pausa longa. */
export function trechosDe(instantes: number[]): Trecho[] {
  const trechos: Trecho[] = [];
  for (const t of [...instantes].sort((a, b) => a - b)) {
    const ultimo = trechos.at(-1);
    if (ultimo && t - ultimo[1] <= PAUSA_MS) ultimo[1] = t;
    else trechos.push([t, t]);
  }
  return trechos;
}

/** Duração em ms da união dos trechos: o que se sobrepõe conta uma vez. */
export function duracaoUnida(trechos: Trecho[]): number {
  let total = 0;
  let coberto = -Infinity;
  for (const [a, b] of [...trechos].sort((x, y) => x[0] - y[0])) {
    if (b <= coberto) continue;
    total += b - Math.max(a, coberto);
    coberto = b;
  }
  return total;
}

/** Hiato sem causa registrada: não se inventa causa. */
export const SEM_REGISTRO = "sem registro";

export interface Pausa {
  inicio: string;
  fim: string;
  duracaoMs: number;
  motivo: string;
}

/** Medidas de trabalho e espera, em ms. */
export interface ParDeTempo {
  trabalhoMs: number;
  esperaMs: number;
}

/** Caso e medidas da coorte, com ligação para o mesmo recorte no Desempenho. */
export interface Comparacao {
  casos: number;
  mediana: ParDeTempo;
  /** Opcional: comparações serializadas antes dele não o têm. */
  maior?: ParDeTempo;
  p90: ParDeTempo | null;
  p99: ParDeTempo | null;
  href: string;
}

/**
 * Tempo de um grupo (execução, árvore ou despacho). `pausas` e `reinicios` são null sem cobertura de trabalho.
 * `agenteHorasMs` soma o tempo de cada execução (do início ao fim) sem unir as que se sobrepõem: pode passar do decorrido.
 * Tradeoff: não é a conta de "horas de agente" da Tokenomics (trabalho com pausa de até 10 min, sem a espera do dono). A B-2 do
 * teste pede esta. Decisão a confirmar com o dono: manter as duas com nomes diferentes, ou unificar.
 */
export interface TempoDoGrupo {
  inicio: string | null;
  fim: string | null;
  decorridoMs: number | null;
  trabalhoMs: number | null;
  esperaMs: number | null;
  agenteHorasMs: number | null;
  pausas: Pausa[] | null;
  reinicios: string[] | null;
}

const SEM_TEMPO: TempoDoGrupo = { inicio: null, fim: null, decorridoMs: null, trabalhoMs: null, esperaMs: null, agenteHorasMs: null, pausas: null, reinicios: null };
/** Motivo de uma pausa em que o dono foi perguntado (a ferramenta `AskUserQuestion` cobre o hiato). */
export const PERGUNTA_DO_DONO = "pergunta aberta do dono";
/** Converte milissegundos desde 1970 em texto ISO. */
const iso = (ms: number) => new Date(ms).toISOString();

/** Junta trechos que se sobrepõem ou têm hiato de até PAUSA_MS entre eles: o mesmo critério de `trechosDe`, entre execuções. */
export function juntaTrechos(trechos: Trecho[]): Trecho[] {
  const juntos: Trecho[] = [];
  for (const [a, b] of [...trechos].sort((x, y) => x[0] - y[0])) {
    const ultimo = juntos.at(-1);
    if (ultimo && a - ultimo[1] <= PAUSA_MS) ultimo[1] = Math.max(ultimo[1], b);
    else juntos.push([a, b]);
  }
  return juntos;
}

/**
 * Tempo de um grupo pelos trechos de trabalho de todas as suas execuções (sobreposição conta uma vez).
 * Com `janela` completa (o despacho), início e fim são a janela, e trabalho, espera e pausas saem dos trechos dentro dela.
 * Sem janela completa (a árvore), o início é o 1º trabalho; sem trabalho, tudo é nulo.
 * `vidas`: início e fim de cada execução (uma ativa vai até agora); o agente-horas soma cada uma, sem unir.
 * `perguntas`: janelas em que o dono foi perguntado; a pausa que elas tocam sai como `PERGUNTA_DO_DONO`, as outras como `SEM_REGISTRO`.
 */
export function tempoDoGrupo(trechos: Trecho[], janela: { inicio: number | null; fim: number | null }, vidas: Trecho[] = [], perguntas: Trecho[] = []): TempoDoGrupo {
  const completa = janela.inicio !== null && janela.fim !== null;
  const dentro: Trecho[] = completa
    ? trechos.flatMap(([a, b]): Trecho[] => {
        const x = Math.max(a, janela.inicio!);
        const y = Math.min(b, janela.fim!);
        return x <= y ? [[x, y]] : [];
      })
    : trechos;
  const cobertos = juntaTrechos(dentro);
  if (!cobertos.length && !completa) return SEM_TEMPO;
  const ultimo = cobertos.at(-1)?.[1];
  const inicio = completa ? janela.inicio! : cobertos[0]![0];
  const fim = completa ? janela.fim! : Math.max(janela.fim ?? -Infinity, ultimo!);
  const decorridoMs = fim - inicio;
  if (!cobertos.length) return { ...SEM_TEMPO, inicio: iso(inicio), fim: iso(fim), decorridoMs };
  /** Monta uma pausa de `a` a `b` (ms), com o motivo: pergunta aberta ou sem registro. */
  const pausa = (a: number, b: number): Pausa => ({
    inicio: iso(a),
    fim: iso(b),
    duracaoMs: b - a,
    motivo: perguntas.some(([x, y]) => x < b && y > a) ? PERGUNTA_DO_DONO : SEM_REGISTRO,
  });
  const pausas: Pausa[] = [];
  for (let i = 1; i < cobertos.length; i++) pausas.push(pausa(cobertos[i - 1]![1], cobertos[i]![0]));
  if (fim - ultimo! > PAUSA_MS) pausas.push(pausa(ultimo!, fim));
  const trabalhoMs = duracaoUnida(cobertos);
  return {
    inicio: iso(inicio),
    fim: iso(fim),
    decorridoMs,
    trabalhoMs,
    esperaMs: decorridoMs - trabalhoMs,
    agenteHorasMs: vidas.reduce((soma, [a, b]) => soma + (b - a), 0),
    pausas,
    reinicios: cobertos.slice(1).map(([a]) => iso(a)),
  };
}

export interface SessaoDoPapel {
  kind: string;
  role: string | null;
  papel: string | null;
}

/**
 * Papel de cada execução de `querem`, na ordem da conta de referência: as árvores (a de `runTree`) dos supervisores
 * despachados, depois as das raízes que nenhum spawn chama, depois as do resto. Vale o primeiro papel dado.
 */
export function papeisDasArvores(
  supervisores: number[],
  sessoes: Map<number, SessaoDoPapel>,
  arestas: { de: number; para: number; kind: string }[],
  querem: Set<number>,
): Map<number, Papel> {
  const saem = new Map<number, { de: number; para: number; kind: string }[]>();
  const chamadas = new Set<number>();
  for (const a of arestas) {
    const lista = saem.get(a.de);
    if (lista) lista.push(a);
    else saem.set(a.de, [a]);
    if (a.kind === "spawn") chamadas.add(a.para);
  }
  const ids = [...sessoes.keys()].sort((a, b) => a - b);
  const papeis = new Map<number, Papel>();
  let faltam = querem.size;
  /** Diz se a sessão é de um juiz. */
  const juiz = (id: number) => sessoes.get(id)?.role === "judge";
  for (const raiz of [...supervisores, ...ids.filter((id) => !chamadas.has(id)), ...ids]) {
    if (!faltam) break;
    // a árvore de uma raiz que já tem papel só interessa se alguém dela ainda não tem; a do resto, só a própria
    if (papeis.has(raiz) && chamadas.has(raiz)) continue;
    const nos = new Set([raiz]);
    const daArvore: { de: number; para: number; kind: string }[] = [];
    for (const id of nos)
      for (const a of saem.get(id) ?? []) {
        daArvore.push(a);
        nos.add(a.para);
      }
    const comFilhos = new Set<number>();
    const pais = new Map<number, number[]>();
    const avaliadas = new Set<number>();
    for (const a of daArvore) {
      if (a.kind === "evaluation") avaliadas.add(a.para);
      if (a.kind !== "spawn" || juiz(a.para)) continue;
      comFilhos.add(a.de);
      pais.set(a.para, [...(pais.get(a.para) ?? []), a.de]);
    }
    for (const id of nos) {
      const s = sessoes.get(id);
      if (!s || papeis.has(id)) continue;
      const de = pais.get(id);
      papeis.set(
        id,
        papelDaPosicao({
          juiz: juiz(id) || s.role === "juiz" || avaliadas.has(id),
          executor: s.kind === "fabrica_role" && s.role === "executor",
          raiz: id === raiz,
          comFilhos: comFilhos.has(id) || s.papel === "supervisor",
          pai: de ? (de.includes(raiz) ? "raiz" : "outro") : null,
          entregue: s.papel === "worker",
        }),
      );
      if (querem.has(id)) faltam--;
    }
  }
  return papeis;
}

/** Usa a fila de respostas existente para calcular a comparação sob demanda. */
export function replyComparacao(make: (db: Db) => unknown, request: Request): Response | Promise<Response> {
  return reply(make, request);
}
