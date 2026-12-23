// F18a quadro-dados: as tarefas do Orca em cinco colunas, cada uma uma vez, com o motivo e os números da aba Tarefas.
// Só lê o banco; o relógio vem de fora (`agora`). Quem trabalha sai de uma leitura só para todas as tarefas.
import type { CodigoEstado } from "../lib/estado";
import { trechoAnterior } from "../lib/anterior";
import { periodRange } from "../lib/period";
import type { Periodo } from "./dashboard";
import type { Db } from "./db";
import { descendentesPorSpawn, estadosDe } from "./estados";
import { metricOfRuns, type Metric } from "./metrics";
import { tarefasDoOrca, type Despacho, type Tarefa } from "./tarefas";

export type IdColuna = "planejada" | "andamento" | "esperando" | "erro" | "concluida";
export interface Estado {
  codigo: CodigoEstado;
  texto: string;
}
export interface Cartao {
  numero: number;
  titulo: string;
  bot: string;
  estado: Estado;
  /** o Orca pede a resposta do dono */
  esperaVoce: boolean;
  /** execuções que trabalham agora: as que os despachos `working` alcançam, sem supervisor e sem juiz */
  workers: number;
  motivo: string | null;
  /** o `reason` do último despacho, só quando a tentativa falhou ou parou */
  relato: string | null;
  /** desde quando está assim (ISO), `null` sem a hora */
  desde: string | null;
  /** o mesmo total da aba Tarefas (`metricOfRuns` das execuções dela) */
  total: Metric;
}
export interface Coluna {
  id: IdColuna;
  nome: string;
  /** quantas tarefas caem nesta coluna no período; os cartões podem ser menos */
  total: number;
  cartoes: Cartao[];
}
export interface Quadro {
  periodo: { chave: Periodo; rotulo: string };
  /** todas as tarefas do Orca: canceladas + concluídas de fora + as das colunas */
  total: number;
  canceladas: number;
  concluidasFora: number;
  /** concluídas no trecho comparável do período anterior; `null` quando a primeira tarefa é mais nova que o trecho */
  concluidasAntes: number | null;
  colunas: Coluna[];
}

const COLUNAS: { id: IdColuna; nome: string }[] = [
  { id: "planejada", nome: "Planejada" },
  { id: "andamento", nome: "Em andamento" },
  { id: "esperando", nome: "Esperando" },
  { id: "erro", nome: "Com erro" },
  { id: "concluida", nome: "Concluída" },
];

/** Concluída mostra só os mais recentes; o `total` da coluna vem de todos. */
const CONCLUIDAS_NO_QUADRO = 13;

const ESTADO = {
  planejada: { codigo: "criado", texto: "Planejada" },
  andamento: { codigo: "andamento", texto: "Em andamento" },
  ocioso: { codigo: "ocioso", texto: "Sem ninguém agora" },
  esperaVoce: { codigo: "esperando", texto: "Esperando você" },
  esperando: { codigo: "esperando", texto: "Esperando" },
  erro: { codigo: "falhou", texto: "Com erro" },
  concluida: { codigo: "concluido", texto: "Concluída" },
} satisfies Record<string, Estado>;

/** Situações que o painel conhece; qualquer outra (inclusive ausente) vai para Planejada com o aviso. */
const CONHECIDAS: readonly (string | null)[] = ["planned", "in_progress", "needs_you", "waiting", "done", "canceled"];
const SEM_SITUACAO = "O Orca não informou a situação";

type Falha = "failed" | "stopped";
const MOTIVO_FALHA: Record<Falha, string> = {
  failed: "A última tentativa falhou",
  stopped: "A última tentativa foi parada antes de terminar",
};

/** Posição da tarefa numa coluna, com o motivo e o relato (B-2 e B-3). */
interface Posicao {
  coluna: IdColuna;
  estado: Estado;
  esperaVoce: boolean;
  /** há despacho `working` */
  trabalhando: boolean;
  motivo: string | null;
  relato: string | null;
}

/** Falha do último despacho, se ele falhou ou parou. */
function falhaDe(despacho: Despacho | undefined): Falha | null {
  if (despacho?.estado === "failed") return "failed";
  if (despacho?.estado === "stopped") return "stopped";
  return null;
}

/** Coluna pela primeira regra que servir (B-2). `null` = cancelada, fora do quadro. */
function colunaDe(t: Tarefa): Posicao | null {
  if (t.estado === "canceled") return null;
  const trabalhando = t.despachos.some((d) => d.estado === "working");
  const ultimo = t.despachos.at(-1);
  const base = { trabalhando, relato: null };
  if (t.estado === "done") return { ...base, coluna: "concluida", estado: ESTADO.concluida, esperaVoce: false, motivo: null };
  if (t.estado === "needs_you") return { ...base, coluna: "esperando", estado: ESTADO.esperaVoce, esperaVoce: true, motivo: t.pergunta?.gist || t.pergunta?.text || null };
  const desconhecida = !CONHECIDAS.includes(t.estado);
  const espera = t.estado === "waiting" ? (t.espera?.text ?? null) : null;
  if (trabalhando) return { ...base, coluna: "andamento", estado: ESTADO.andamento, esperaVoce: false, motivo: desconhecida ? SEM_SITUACAO : espera };
  const falha = falhaDe(ultimo);
  if (t.estado === "in_progress") {
    if (falha) return { ...base, coluna: "erro", estado: ESTADO.erro, esperaVoce: false, motivo: MOTIVO_FALHA[falha], relato: ultimo?.motivo ?? null };
    return { ...base, coluna: "andamento", estado: ESTADO.ocioso, esperaVoce: false, motivo: null };
  }
  if (t.estado === "waiting") return { ...base, coluna: "esperando", estado: ESTADO.esperando, esperaVoce: false, motivo: espera };
  // planejada e qualquer situação que o painel não conhece
  if (desconhecida) return { ...base, coluna: "planejada", estado: ESTADO.planejada, esperaVoce: false, motivo: SEM_SITUACAO };
  if (falha) return { ...base, coluna: "planejada", estado: ESTADO.planejada, esperaVoce: false, motivo: MOTIVO_FALHA[falha], relato: ultimo?.motivo ?? null };
  return { ...base, coluna: "planejada", estado: ESTADO.planejada, esperaVoce: false, motivo: null };
}

/** Quando está assim (B-4): concluída, a hora em que terminou; alguém trabalhando, o início do primeiro `working`; com erro, o fim do último despacho; as demais, a última mudança. */
function desdeDe(t: Tarefa, pos: Posicao): string | null {
  if (pos.coluna === "concluida") return t.terminadaEm ?? t.atualizadaEm;
  if (pos.trabalhando) {
    const inicios = t.despachos.flatMap((d) => (d.estado === "working" && d.inicio !== null ? [d.inicio] : []));
    if (inicios.length) return inicios.reduce((a, b) => (b < a ? b : a));
  }
  if (pos.coluna === "erro") return t.despachos.at(-1)?.fim ?? t.atualizadaEm;
  return t.atualizadaEm;
}

/** Instante ISO mais novo primeiro; sem instante, por último. */
function maisRecente(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? 1 : -1;
}

interface Entrada {
  tarefa: Tarefa;
  pos: Posicao;
  desde: string | null;
  /** espera o dono ou alguém trabalha: vem antes na coluna (B-6) */
  primeiro: boolean;
}

/** B-6: quem espera o dono ou tem alguém trabalhando vem antes; dentro do grupo, o mais recente; no empate, o número maior. */
function ordem(a: Entrada, b: Entrada): number {
  return Number(b.primeiro) - Number(a.primeiro) || maisRecente(a.desde, b.desde) || b.tarefa.numero - a.tarefa.numero;
}

const fimDe = (t: Tarefa): number | null => {
  const instante = t.terminadaEm ?? t.atualizadaEm;
  return instante === null ? null : Date.parse(instante);
};

/** Quem está presa a uma tarefa: o que o despacho `working` alcança, sem o supervisor de cada um. */
function trabalhoDe(t: Tarefa): number[] {
  const working = t.despachos.filter((d) => d.estado === "working");
  const supervisores = new Set(working.flatMap((d) => d.execucoes.slice(0, 1)));
  return [...new Set(working.flatMap((d) => d.execucoes.filter((id) => !supervisores.has(id))))];
}

/** As execuções com `role = 'judge'` entre as ids dadas (uma consulta). */
function juizesEntre(db: Db, ids: number[]): Set<number> {
  if (ids.length === 0) return new Set();
  const marcas = ids.map(() => "?").join(",");
  const linhas = db.raw.prepare(`SELECT id FROM run WHERE role = 'judge' AND id IN (${marcas})`).all(...ids) as unknown as { id: number }[];
  return new Set(linhas.map((l) => l.id));
}

/** Quantas execuções trabalham agora, por tarefa: as de `trabalhoDe`, sem juiz, com estado `andamento` ou `esperando`. Uma leitura para todas. */
function trabalhandoAgora(db: Db, tarefas: Tarefa[], agora: number): Map<number, number> {
  const porTarefa = new Map(tarefas.map((t): [number, number[]] => [t.numero, trabalhoDe(t)]));
  const todas = [...new Set([...porTarefa.values()].flat())];
  const juizes = juizesEntre(db, todas);
  const alvo = todas.filter((id) => !juizes.has(id));
  const estados = estadosDe(db, alvo, { agora, papel: new Map(), descendentes: descendentesPorSpawn(db, alvo) });
  const contagem = new Map<number, number>();
  for (const [numero, ids] of porTarefa) {
    contagem.set(numero, ids.filter((id) => !juizes.has(id) && ["andamento", "esperando"].includes(estados.get(id)?.codigo ?? "")).length);
  }
  return contagem;
}

/** O quadro do período: cada tarefa uma vez, na coluna certa; relógio por `agora` (horário de São Paulo). */
export function quadro(db: Db, periodo: Periodo, agora: Date): Quadro {
  const atual = periodRange(periodo, agora);
  const trecho = trechoAnterior(periodo, agora);
  const tarefas = tarefasDoOrca(db);

  const porColuna = new Map<IdColuna, Entrada[]>(COLUNAS.map((c) => [c.id, []]));
  let canceladas = 0;
  let concluidasFora = 0;
  let noTrechoAnterior = 0;
  for (const t of tarefas) {
    const pos = colunaDe(t);
    if (pos === null) {
      canceladas++;
      continue;
    }
    const fim = fimDe(t);
    if (pos.coluna === "concluida") {
      if (fim !== null && fim >= trecho.from.getTime() && fim < trecho.to.getTime()) noTrechoAnterior++;
      if (fim === null || fim < atual.from.getTime() || fim >= atual.to.getTime()) {
        concluidasFora++;
        continue;
      }
    }
    const desde = desdeDe(t, pos);
    // concluída não está "trabalhando" no sentido da ordem: a tarefa já foi fechada
    const primeiro = pos.coluna !== "concluida" && (pos.esperaVoce || pos.trabalhando);
    porColuna.get(pos.coluna)?.push({ tarefa: t, pos, desde, primeiro });
  }

  // o trecho anterior só vale se alguma tarefa foi criada antes do início dele; sem essa prova, `null`
  const criadas = tarefas.flatMap((t) => (t.criadaEm === null ? [] : [Date.parse(t.criadaEm)]));
  const primeira = criadas.length ? criadas.reduce((a, b) => Math.min(a, b)) : null;
  const concluidasAntes = primeira === null || primeira > trecho.from.getTime() ? null : noTrechoAnterior;

  const ordenadas = COLUNAS.map(({ id, nome }) => {
    const entradas = (porColuna.get(id) ?? []).sort(ordem);
    return { id, nome, total: entradas.length, mostradas: id === "concluida" ? entradas.slice(0, CONCLUIDAS_NO_QUADRO) : entradas };
  });
  const trabalham = trabalhandoAgora(
    db,
    ordenadas.flatMap((c) => c.mostradas.map((e) => e.tarefa)),
    agora.getTime(),
  );

  return {
    periodo: { chave: periodo, rotulo: atual.label },
    total: tarefas.length,
    canceladas,
    concluidasFora,
    concluidasAntes,
    colunas: ordenadas.map(({ id, nome, total, mostradas }) => ({
      id,
      nome,
      total,
      cartoes: mostradas.map(({ tarefa: t, pos, desde }): Cartao => ({
        numero: t.numero,
        titulo: t.titulo,
        bot: t.bot,
        estado: { ...pos.estado },
        esperaVoce: pos.esperaVoce,
        workers: trabalham.get(t.numero) ?? 0,
        motivo: pos.motivo,
        relato: pos.relato,
        desde,
        total: metricOfRuns(db, t.execucoes),
      })),
    })),
  };
}
