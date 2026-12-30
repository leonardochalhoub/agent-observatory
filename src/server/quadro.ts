// F13a quadro-dados: as tarefas do Orca em cinco colunas, cada uma uma vez, com o motivo e os números da aba Tarefas.
// Só lê o banco; o relógio vem de fora (`agora`). Quem trabalha sai de uma leitura só para todas as tarefas.
import type { CodigoEstado } from "../lib/estado";
import { trechoAnterior } from "../lib/anterior";
import { periodRange } from "../lib/period";
import { agoraDasTarefas, lerPassos, type Agora } from "./agora";
import type { Periodo } from "./dashboard";
import type { Db } from "./db";
import { lerFatos, pontosPorTarefa } from "./desempenho";
import { esperasDoGithub } from "./espera-github";
import { fichaDaSpec } from "./spec";
import { descendentesPorSpawn, ehEmTeste, estadosDe, folhasEmTeste } from "./estados";
import { donasDe, factoryDaTarefa, SEM_FACTORY } from "./factories";
import { metricOfRuns, type Metric } from "./metrics";
import { autoriaDoPainel, lePainel, ordemDaColuna, type Autoria, type ColunaDaOrdem, type PainelDaOrdem } from "./painel-arquivo";
import { tarefasDoOrca, type Despacho, type Marcos, type Tarefa } from "./tarefas";
import { vagasDe, type Vagas } from "./vagas";

export type IdColuna = "planejada" | "andamento" | "esperando" | "erro" | "concluida";
/** O passo que o cartão mostra com a data (folha datas-dos-passos, B-9). */
export type PassoDoMarco = "pedida" | "comecou" | "esperandoVoce" | "esperando" | "ociosa" | "concluida";
export interface MarcoDoCartao {
  passo: PassoDoMarco;
  /** o instante ISO em UTC; a tela formata no horário de Brasília */
  em: string;
}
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
  /** nome declarado da factory da tarefa; em Planejada sem estimativa nem execução, o da ficha da spec; senão `null` */
  factory: string | null;
  /** `factoryDaTarefa`: id declarado ou `sem-factory`; é por ele que a tela filtra */
  factoryId: string;
  /** pontos da estimativa que vale, ou os da ficha da spec na mesma condição; senão `null` */
  pontos: number | null;
  /** os passos em que a folha está (F62), do mais antigo ao mais novo; sem passo, `null` */
  agora: Agora[] | null;
  /** o passo e a hora que o cartão mostra (B-9): o da coluna e do estado; sem hora, `null` */
  marco: MarcoDoCartao | null;
}
export interface Coluna {
  id: IdColuna;
  nome: string;
  /** quantas tarefas caem nesta coluna no período; os cartões podem ser menos */
  total: number;
  cartoes: Cartao[];
  /** quantas cairiam nesta coluna e estão em Revisão: fora de `total` e de `cartoes` */
  revisao: number;
  /** `revisao` dividido pelo id da factory */
  revisaoDe: Record<string, number>;
}
export interface Quadro {
  periodo: { chave: Periodo | "intervalo"; rotulo: string };
  /** todas as tarefas do Orca: canceladas + concluídas de fora + as das colunas + as em Revisão */
  total: number;
  canceladas: number;
  concluidasFora: number;
  /** concluídas no trecho comparável do período anterior; `null` quando a primeira tarefa é mais nova que o trecho */
  concluidasAntes: number | null;
  /** as contas de cada factory declarada e de `sem-factory` (a factory de cada tarefa é `factoryDaTarefa`); somam o quadro */
  porFactory: Record<string, ContasDaFactory>;
  /** id → nome declarado, também da factory que não tem tarefa */
  nomes: Record<string, string>;
  colunas: Coluna[];
  /** a ordem guardada pelo dono; sem arquivo, versão 0 e lista vazia */
  ordem: { versao: number; lista: number[] };
  /** a autoria da ordem (última ação de cada coluna e IDs de linha antiga): a tela decide o selo com os cartões que recebe */
  autoria?: Autoria;
  /** as vagas da fila de agora, sem filtro de período nem de factory; `null` sem itens do Orca */
  vagas: Vagas | null;
}
export interface ContasDaFactory {
  total: number;
  canceladas: number;
  concluidasFora: number;
  /** `null` quando o quadro também não tem o trecho anterior */
  concluidasAntes: number | null;
}

const COLUNAS: { id: IdColuna; nome: string }[] = [
  { id: "planejada", nome: "Planejada" },
  { id: "andamento", nome: "Em andamento" },
  { id: "esperando", nome: "Esperando" },
  { id: "erro", nome: "Com erro" },
  { id: "concluida", nome: "Concluída" },
];

export const ESTADO = {
  planejada: { codigo: "criado", texto: "Planejada" },
  andamento: { codigo: "andamento", texto: "Em andamento" },
  ocioso: { codigo: "ocioso", texto: "Entre uma etapa e outra" },
  semNinguem: { codigo: "sem-sinal", texto: "Sem ninguém agora" },
  esperaVoce: { codigo: "esperando", texto: "Esperando você" },
  esperando: { codigo: "esperando", texto: "Esperando" },
  github: { codigo: "andamento", texto: "Esperando o teste do GitHub" },
  erro: { codigo: "falhou", texto: "Com erro" },
  concluida: { codigo: "concluido", texto: "Concluída" },
} satisfies Record<string, Estado>;

/** Situações que o painel conhece; qualquer outra (inclusive ausente) vai para Planejada com o aviso. */
const CONHECIDAS: readonly (string | null)[] = ["planned", "in_progress", "needs_you", "waiting", "done", "canceled"];
const SEM_SITUACAO = "O Orca não informou a situação";
const ETAPA = "Uma etapa terminou. A próxima está na fila.";
const SEM_AVISO = "O agente parou sem avisar.";

type Falha = "failed" | "stopped";
const MOTIVO_FALHA: Record<Falha, string> = {
  failed: "A última tentativa falhou",
  stopped: "A última tentativa foi parada antes de terminar",
};

/** Posição da tarefa numa coluna, com o motivo e o relato (B-2 e B-3). */
export interface Posicao {
  coluna: IdColuna;
  estado: Estado;
  esperaVoce: boolean;
  /** há despacho `working` (e a tarefa não está à espera) */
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

/** Despacho que trabalha agora: `working` do Orca, ou um que voltou depois do fim (F48). */
export const vivo = (d: Despacho): boolean => d.estado === "working" || d.voltou;

/** Sem despacho `working`, quem trabalha é a volta: o motivo é a falha que ela deixou no histórico, se houve (F48). */
function motivoDaVolta(t: Tarefa): string | null {
  if (t.despachos.some((d) => d.estado === "working")) return null;
  const falha = falhaDe(t.despachos.filter((d) => d.voltou).at(-1));
  return falha === null ? null : MOTIVO_FALHA[falha];
}

/** Coluna pela primeira regra que servir (B-2). `null` = cancelada, fora do quadro. */
export function colunaDe(t: Tarefa): Posicao | null {
  if (t.estado === "canceled") return null;
  // à espera, o despacho que ficou aberto não é trabalho: a coluna é Esperando, com o motivo escrito
  const trabalhando = t.estado !== "waiting" && t.despachos.some(vivo);
  const ultimo = t.despachos.at(-1);
  const base = { trabalhando, relato: null };
  if (t.estado === "done") return { ...base, coluna: "concluida", estado: ESTADO.concluida, esperaVoce: false, motivo: null };
  if (t.estado === "needs_you") return { ...base, coluna: "esperando", estado: ESTADO.esperaVoce, esperaVoce: true, motivo: t.pergunta?.gist || t.pergunta?.text || null };
  const desconhecida = !CONHECIDAS.includes(t.estado);
  // a tarefa à espera com alguém trabalhando agora chega como `in_progress`: o motivo vem da espera, qualquer que seja a situação
  const espera = t.espera?.text ?? null;
  if (trabalhando) return { ...base, coluna: "andamento", estado: ESTADO.andamento, esperaVoce: false, motivo: desconhecida ? SEM_SITUACAO : (espera ?? motivoDaVolta(t)) };
  const falha = falhaDe(ultimo);
  if (t.estado === "in_progress") {
    if (falha) return { ...base, coluna: "erro", estado: ESTADO.erro, esperaVoce: false, motivo: MOTIVO_FALHA[falha], relato: ultimo?.motivo ?? null };
    return { ...base, coluna: "andamento", estado: ESTADO.ocioso, esperaVoce: false, motivo: null };
  }
  if (t.estado === "waiting") return { ...base, coluna: "esperando", estado: ESTADO.esperando, esperaVoce: false, motivo: espera };
  // planejada e qualquer situação que o painel não conhece
  if (desconhecida) return { ...base, coluna: "planejada", estado: ESTADO.planejada, esperaVoce: false, motivo: SEM_SITUACAO };
  if (falha) return { ...base, coluna: "planejada", estado: ESTADO.planejada, esperaVoce: false, motivo: MOTIVO_FALHA[falha], relato: ultimo?.motivo ?? null };
  return { ...base, coluna: "planejada", estado: ESTADO.planejada, esperaVoce: false, motivo: t.despachos.length ? ETAPA : null };
}

/** O passo do cartão e a hora dele, pela coluna e pelo estado (B-9, B-10); sem a hora que o passo pede, `null`. */
function marcoDoCartao(coluna: IdColuna, pos: Posicao, sozinha: boolean, m: Marcos): MarcoDoCartao | null {
  const [passo, em]: [PassoDoMarco, string | null] =
    coluna === "concluida"
      ? ["concluida", m.concluida]
      : coluna === "esperando"
        ? pos.esperaVoce
          ? ["esperandoVoce", m.esperandoVoce]
          : ["esperando", m.esperando]
        : coluna === "andamento" && sozinha
          ? ["ociosa", m.ultimoSinal ?? m.comecou]
          : coluna === "planejada"
            ? ["pedida", m.pedida]
            : ["comecou", m.comecou];
  return em === null ? null : { passo, em };
}

/** Quando está assim (B-4): concluída, a hora em que terminou; alguém trabalhando, o início do primeiro `working`; com erro, o fim do último despacho; as demais, a última mudança. */
function desdeDe(t: Tarefa, pos: Posicao): string | null {
  if (pos.coluna === "concluida") return t.terminadaEm ?? t.atualizadaEm;
  if (pos.trabalhando) {
    const inicios = t.despachos.flatMap((d) => (vivo(d) && d.inicio !== null ? [d.inicio] : []));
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

export interface Entrada {
  tarefa: Tarefa;
  pos: Posicao;
  desde: string | null;
  /** espera o dono ou alguém trabalha: vem antes na coluna (B-6) */
  primeiro: boolean;
}

/** A chave que a ordem compara: na Concluída, a conclusão (`terminadaEm`; sem ela, vai para o fim, B-1); nas outras, o `desde`. */
const chaveDaOrdem = (e: Entrada): string | null => (e.pos.coluna === "concluida" ? e.tarefa.terminadaEm : e.desde);

/** B-6: quem espera o dono ou tem alguém trabalhando vem antes; dentro do grupo, o mais recente; no empate, o número maior. */
function ordem(a: Entrada, b: Entrada): number {
  return Number(b.primeiro) - Number(a.primeiro) || maisRecente(chaveDaOrdem(a), chaveDaOrdem(b)) || b.tarefa.numero - a.tarefa.numero;
}

/** A entrada da tarefa na coluna dela: a hora do cartão (`desde`) e se vem antes (`primeiro`). Quadro e árvore usam esta. */
export function entradaDe(t: Tarefa, pos: Posicao): Entrada {
  // concluída não está "trabalhando" no sentido da ordem: a tarefa já foi fechada
  const primeiro = pos.coluna !== "concluida" && (pos.esperaVoce || pos.trabalhando);
  return { tarefa: t, pos, desde: desdeDe(t, pos), primeiro };
}

/**
 * A ordem de uma coluna: o `sort` de hoje, quem está em Revisão sai, e a ordem da pessoa vale por cima quando a coluna está nela.
 * Concluída só sai da natural por ação nela (B-2, B-3): IDs de lista antiga não reordenam essa coluna.
 */
export function ordenaColunas(entradas: Entrada[], painel: PainelDaOrdem, coluna: ColunaDaOrdem): Entrada[] {
  const noQuadro = new Map([...entradas].sort(ordem).filter((e) => e.tarefa.revisao === null).map((e) => [e.tarefa.numero, e]));
  const natural = [...noQuadro.keys()];
  const semAcaoNaConcluida = coluna === "concluida" && painel.acoes?.get("concluida") === undefined;
  return (semAcaoNaConcluida ? natural : ordemDaColuna(painel, coluna, natural)).map((n) => noQuadro.get(n)!);
}

/** Fim da tarefa em ms (ou a última mexida); `null` sem data. */
const fimDe = (t: Tarefa): number | null => {
  const instante = t.terminadaEm ?? t.atualizadaEm;
  return instante === null ? null : Date.parse(instante);
};

/** As execuções com `role = 'judge'` entre as ids dadas (uma consulta). */
function juizesEntre(db: Db, ids: number[]): Set<number> {
  if (ids.length === 0) return new Set();
  const marcas = ids.map(() => "?").join(",");
  const linhas = db.raw.prepare(`SELECT id FROM run WHERE role = 'judge' AND id IN (${marcas})`).all(...ids) as unknown as { id: number }[];
  return new Set(linhas.map((l) => l.id));
}

/** Execução viva: ainda dá sinal (criada, em andamento, esperando ou entre etapas). */
const VIVAS = ["criado", "andamento", "esperando", "ocioso"];

/**
 * Quem trabalha em cada tarefa, numa leitura só (`estadosDe` uma vez para as duas contas):
 * `workers` = execuções que trabalham agora, sem supervisor e sem juiz; `semNinguem` = a falha deixou a tarefa sozinha:
 * há despacho `working`, todos têm execução conhecida e nenhuma delas está viva. Sem execução conhecida, não conta como sozinho.
 * `vivos` (F62): as folhas com passo em teste (vão para `estadosDe`) e as tarefas que têm um passo em teste (B-3: não é "sozinha").
 */
/** Quem está com cada tarefa, com as execuções de cada situação (`trabalham`, `dosWorkers`, `todas`) e as contas (F-quem). */
export interface Quem {
  /** WORKERs que trabalham agora: sem supervisor e sem juiz; o início do mais antigo é a hora de "trabalhando" */
  trabalham: number[];
  /** WORKERs dos despachos abertos (sem juiz): o fim do último que terminou é a hora de "sozinho" */
  dosWorkers: number[];
  /** o SUPERVISOR de um despacho aberto ainda dá sinal */
  supervisorVivo: boolean;
  /** a falha deixou a tarefa sozinha (`semNinguem` do quadro) */
  semNinguem: boolean;
  /** começo da espera do GitHub em ms; `null` sem espera (`github` do quadro) */
  github: number | null;
  /** quantos despachos estão abertos (`vivo`) */
  abertos: number;
  /** as execuções dos despachos abertos: o fim da última é a hora de "ninguém" */
  todas: number[];
}

/** Quem está em cada tarefa, com o detalhe de `Quem`. A conta é a do quadro: `quemTrabalha` é o mesmo resultado resumido. */
export function quemTrabalhaDetalhe(db: Db, tarefas: Tarefa[], agora: number, vivos: { folhas: ReadonlySet<string>; tarefas: ReadonlySet<number> }): Map<number, Quem> {
  const porTarefa = tarefas.map((t) => {
    const working = t.despachos.filter(vivo);
    const supervisores = new Set(working.flatMap((d) => d.execucoes.slice(0, 1)));
    return {
      numero: t.numero,
      working,
      supervisores: [...supervisores],
      trabalho: [...new Set(working.flatMap((d) => d.execucoes.filter((id) => !supervisores.has(id))))],
      todas: [...new Set(working.flatMap((d) => d.execucoes))],
    };
  });
  const todas = [...new Set(porTarefa.flatMap((p) => p.todas))];
  const juizes = juizesEntre(db, todas);
  const estados = estadosDe(db, todas, { agora, papel: new Map(), descendentes: descendentesPorSpawn(db, todas), folhasEmTeste: vivos.folhas });
  // a espera do GitHub só vale com o turno do SUPERVISOR encerrado (o mesmo critério de `estadosDe`)
  const supervisoresTodos = [...new Set(porTarefa.flatMap((p) => p.supervisores))];
  const fechados = supervisoresTodos.length === 0 ? [] : turnosEncerrados(db, supervisoresTodos);
  const esperas = esperasDoGithub(db, fechados, agora);
  /** Diz se a execução ainda dá sinal. */
  const viva = (id: number) => VIVAS.includes(estados.get(id)?.codigo ?? "");
  const contas = new Map<number, Quem>();
  for (const p of porTarefa) {
    const trabalham = p.trabalho.filter((id) => !juizes.has(id) && ["andamento", "esperando"].includes(estados.get(id)?.codigo ?? ""));
    const semNinguem = p.working.length > 0 && p.working.every((d) => d.execucoes.length > 0) && !p.todas.some(viva) && !vivos.tarefas.has(p.numero);
    const inicios = p.supervisores.flatMap((id) => (esperas.has(id) ? [esperas.get(id)!] : []));
    contas.set(p.numero, {
      trabalham,
      dosWorkers: p.trabalho.filter((id) => !juizes.has(id)),
      supervisorVivo: p.supervisores.some(viva),
      semNinguem,
      github: trabalham.length === 0 && inicios.length > 0 ? Math.min(...inicios) : null,
      abertos: p.working.length,
      todas: p.todas,
    });
  }
  return contas;
}

/** A forma de sempre: `workers`, `semNinguem` e `github` por tarefa (o detalhe fica em `quemTrabalhaDetalhe`). */
export function quemTrabalha(db: Db, tarefas: Tarefa[], agora: number, vivos: { folhas: ReadonlySet<string>; tarefas: ReadonlySet<number> }): Map<number, { workers: number; semNinguem: boolean; github: number | null }> {
  return new Map(
    [...quemTrabalhaDetalhe(db, tarefas, agora, vivos)].map(([numero, q]): [number, { workers: number; semNinguem: boolean; github: number | null }] => [numero, { workers: q.trabalham.length, semNinguem: q.semNinguem, github: q.github }]),
  );
}

export type Contas = ReturnType<typeof quemTrabalha>;

/** Os passos vivos (F62): as folhas com passo em teste e as tarefas que têm um passo em teste (B-3: não é "sozinha"). Lê a pasta do registro. */
function vivosDe(db: Db): { folhas: ReadonlySet<string>; tarefas: ReadonlySet<number> } {
  const { passos } = lerPassos();
  const agoraDaTarefa = agoraDasTarefas(db, passos);
  return {
    folhas: folhasEmTeste(passos),
    tarefas: new Set([...agoraDaTarefa].filter(([, lista]) => lista.some((p) => ehEmTeste(p.etapa))).map(([numero]) => numero)),
  };
}

/** Quem trabalha nestas tarefas, com os passos vivos: lê a pasta do registro de passos e as folhas em teste (F62). */
export function emAndamentoDe(db: Db, tarefas: Tarefa[], agora: Date): Contas {
  return quemTrabalha(db, tarefas, agora.getTime(), vivosDe(db));
}

/** O detalhe de `quemTrabalha` (quem está em cada tarefa, com as execuções), com os passos vivos. */
export function quemEstaDe(db: Db, tarefas: Tarefa[], agora: Date): Map<number, Quem> {
  return quemTrabalhaDetalhe(db, tarefas, agora.getTime(), vivosDe(db));
}

/** Quais destas execuções têm o turno encerrado (mesmo critério de `turnoAberto` em `estados.ts`); uma consulta. */
function turnosEncerrados(db: Db, ids: number[]): number[] {
  const marcas = ids.map(() => "?").join(",");
  const linhas = db.raw.prepare(`SELECT id FROM run WHERE id IN (${marcas}) AND NOT (outcome IS NULL AND source <> 'fabrica')`).all(...ids) as unknown as { id: number }[];
  return linhas.map((l) => l.id);
}

/** Guardado por tarefa: o total e a chave (as execuções e o último fim delas). Mudou a chave, soma de novo. */
const TOTAIS = new WeakMap<Db, Map<number, { chave: string; total: Metric }>>();

/** O total da tarefa (`metricOfRuns`); se nenhuma das suas execuções mudou de fim, devolve o que já foi somado. */
function totalDe(db: Db, t: Tarefa): Metric {
  if (t.execucoes.length === 0) return metricOfRuns(db, t.execucoes);
  const { fim } = db.raw.prepare("SELECT max(ended_at) AS fim FROM run WHERE id IN (SELECT value FROM json_each(?))").get(JSON.stringify(t.execucoes)) as { fim: string | null };
  const chave = `${t.execucoes.join(",")}|${fim ?? ""}`;
  const porNumero = TOTAIS.get(db) ?? new Map<number, { chave: string; total: Metric }>();
  TOTAIS.set(db, porNumero);
  const guardado = porNumero.get(t.numero);
  if (guardado?.chave === chave) return guardado.total;
  const total = metricOfRuns(db, t.execucoes);
  porNumero.set(t.numero, { chave, total });
  return total;
}

/** O quadro do período: cada tarefa uma vez, na coluna certa; relógio por `agora` (horário de São Paulo). Em `intervalo`, sem trecho anterior. */
export function quadro(db: Db, periodo: Periodo | "intervalo", agora: Date, custom?: { from: string; to: string }): Quadro {
  const atual = periodRange(periodo, agora, custom);
  const trecho = periodo === "intervalo" ? null : trechoAnterior(periodo, agora);
  const tarefas = tarefasDoOrca(db, agora.getTime());
  const { peloProjeto: dona, declaradas } = donasDe(db);

  // cada tarefa leva os seus passos (o cartão mostra o `agora`); quem trabalha sai de `emAndamentoDe`
  const { passos } = lerPassos();
  const agoraDaTarefa = agoraDasTarefas(db, passos);

  const porColuna = new Map<IdColuna, Entrada[]>(COLUNAS.map((c) => [c.id, []]));
  let canceladas = 0;
  let concluidasFora = 0;
  let noTrechoAnterior = 0;
  const porFactory = new Map<string, { total: number; canceladas: number; concluidasFora: number; noTrechoAnterior: number }>();
  for (const id of [...declaradas.map((d) => d.id), SEM_FACTORY]) porFactory.set(id, { total: 0, canceladas: 0, concluidasFora: 0, noTrechoAnterior: 0 });
  for (const t of tarefas) {
    const conta = porFactory.get(factoryDaTarefa(t, dona));
    const pos = colunaDe(t);
    if (conta) conta.total++;
    if (pos === null) {
      canceladas++;
      if (conta) conta.canceladas++;
      continue;
    }
    const fim = fimDe(t);
    if (pos.coluna === "concluida") {
      if (trecho && fim !== null && fim >= trecho.from.getTime() && fim < trecho.to.getTime()) {
        noTrechoAnterior++;
        if (conta) conta.noTrechoAnterior++;
      }
      if (fim === null || fim < atual.from.getTime() || fim >= atual.to.getTime()) {
        concluidasFora++;
        if (conta) conta.concluidasFora++;
        continue;
      }
    }
    porColuna.get(pos.coluna)?.push(entradaDe(t, pos));
  }

  // o trecho anterior só vale se alguma tarefa foi criada antes do início dele; sem essa prova, `null`
  const criadas = tarefas.flatMap((t) => (t.criadaEm === null ? [] : [Date.parse(t.criadaEm)]));
  const primeira = criadas.length ? criadas.reduce((a, b) => Math.min(a, b)) : null;
  const concluidasAntes = trecho === null || primeira === null || primeira > trecho.from.getTime() ? null : noTrechoAnterior;

  // Concluída mostra todas as que o total conta (um cartão para cada, na ordem do quadro)
  // a ordem guardada entra depois da regra de hoje; quem está em Revisão só é contado
  const painel = lePainel();
  const ordenadas = COLUNAS.map(({ id, nome }) => {
    const todas = porColuna.get(id) ?? [];
    const emRevisao = todas.filter((e) => e.tarefa.revisao !== null);
    const revisaoDe: Record<string, number> = {};
    for (const e of emRevisao) {
      const fabrica = factoryDaTarefa(e.tarefa, dona);
      revisaoDe[fabrica] = (revisaoDe[fabrica] ?? 0) + 1;
    }
    return { id, nome, entradas: ordenaColunas(todas, painel, id), revisao: emRevisao.length, revisaoDe };
  });
  const contas = emAndamentoDe(
    db,
    ordenadas.flatMap((c) => c.entradas.map((e) => e.tarefa)),
    agora,
  );

  // `sem-factory` não está entre as declaradas: vira `null`
  const nomes = new Map(declaradas.map((f) => [f.id, f.nome]));
  const pontos = pontosPorTarefa();
  // tarefas com estimativa que vale (previsto maior que 0): a ficha não aparece nelas
  const estimadas = new Set(lerFatos().fatos.flatMap((f) => (f.fato === "estimativa" && typeof f.previsto_min === "number" && f.previsto_min > 0 ? [f.tarefa] : [])));

  return {
    periodo: { chave: periodo, rotulo: atual.label },
    total: tarefas.length,
    canceladas,
    concluidasFora,
    concluidasAntes,
    porFactory: Object.fromEntries([...porFactory].map(([id, c]): [string, ContasDaFactory] => [id, { total: c.total, canceladas: c.canceladas, concluidasFora: c.concluidasFora, concluidasAntes: concluidasAntes === null ? null : c.noTrechoAnterior }])),
    nomes: Object.fromEntries(nomes),
    ordem: { versao: painel.versao, lista: painel.lista },
    autoria: autoriaDoPainel(painel),
    vagas: vagasDe(db, agora),
    colunas: ordenadas.map(({ id, nome, entradas, revisao, revisaoDe }) => ({
      id,
      nome,
      revisao,
      revisaoDe,
      total: entradas.length,
      cartoes: entradas.map(({ tarefa: t, pos, desde }): Cartao => {
        // em andamento e sem ninguém: a falha deixou a tarefa sozinha, e o cartão diz isso
        const sozinha = id === "andamento" && contas.get(t.numero)?.semNinguem === true;
        // SUPERVISOR parado no teste do GitHub, sem WORKER: segue em andamento, com a hora em que a espera começou
        const github = id === "andamento" ? (contas.get(t.numero)?.github ?? null) : null;
        const ficha = id === "planejada" && t.execucoes.length === 0 && !estimadas.has(t.numero) ? fichaDaSpec(t.numero) : null;
        return {
          numero: t.numero,
          titulo: t.titulo,
          bot: t.bot,
          estado: sozinha ? { ...ESTADO.semNinguem } : github !== null ? { ...ESTADO.github } : { ...pos.estado },
          esperaVoce: pos.esperaVoce,
          workers: contas.get(t.numero)?.workers ?? 0,
          motivo: sozinha ? SEM_AVISO : pos.motivo,
          relato: pos.relato,
          desde: github !== null ? new Date(github).toISOString() : desde,
          total: totalDe(db, t),
          factory: ficha?.factory ?? nomes.get(factoryDaTarefa(t, dona)) ?? null,
          factoryId: factoryDaTarefa(t, dona),
          pontos: ficha?.pontos ?? pontos.get(t.numero) ?? null,
          agora: agoraDaTarefa.get(t.numero) ?? null,
          marco: marcoDoCartao(id, pos, sozinha, t.marcos),
        };
      }),
    })),
  };
}
