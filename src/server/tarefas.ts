// F11: tarefas = itens do Orca. Cada despacho liga às execuções pelo `--dispatch-id` do preâmbulo do supervisor.
import type { EstadoAgente } from "../lib/estado";
import { papelDaPosicao, type Papel } from "../lib/papel";
import { tempoDoGrupo, type TempoDoGrupo } from "./contas-tarefas";
import type { OrcaItem, OrcaState } from "./adapters/orca";
import { agoraDasTarefas, lerPassos, type Agora } from "./agora";
import type { Db } from "./db";
import { descendentesPorSpawn, estadosDe } from "./estados";
import { alcance, clock, idDoDespacho, metricOfRuns, perguntasDasExecucoes, primeiroPedido, primeirosPedidos, tituloDoDespacho, trechosDasExecucoes, vidasDasExecucoes, type FiltroComparacaoTempo, type Metric } from "./metrics";
import { lePainel } from "./painel-arquivo";
import type { QuemEsta } from "./quem-esta";
import { FECHADOS, voltas } from "./volta";

export interface Despacho {
  ref: string;
  latest: string | null;
  titulo: string;
  estado: string | null;
  inicio: string | null;
  fim: string | null;
  /** o `reason` do Orca: por que o despacho falhou ou parou; sem ele, `null` */
  motivo: string | null;
  /** o supervisor despachado e o que ele alcança pelas arestas; sem sessão, vazio */
  execucoes: number[];
  semSessao: boolean;
  /** o despacho fechou, mas o SUPERVISOR respondeu depois do fim: segue trabalhando (F48); a falha continua em `estado` e `motivo` */
  voltou: boolean;
}
export interface Tarefa {
  numero: number;
  titulo: string;
  resumo: string | null;
  estado: string | null;
  bot: string;
  criadaEm: string | null;
  atualizadaEm: string | null;
  /** quando o Orca fechou a tarefa; `null` sem a hora (ainda aberta ou estado gravado antes) */
  terminadaEm: string | null;
  /** a pergunta ao dono, já redigida na ingestão; `null` quando não há */
  pergunta: { text: string | null; gist: string | null } | null;
  /** o que a tarefa espera; `null` quando não há */
  espera: { text: string | null; instante: string | null } | null;
  despachos: Despacho[];
  /** união das execuções dos despachos, cada uma uma vez */
  execucoes: number[];
  /** a hora (ISO) em que o dono a tirou do quadro para a Revisão; `null` se está no quadro */
  revisao: string | null;
  /** os sete marcos da tarefa (folha datas-dos-passos); `null` em cada passo que não aconteceu */
  marcos: Marcos;
}

/** Os marcos de uma tarefa: o instante ISO de cada passo; `null` quando o passo não aconteceu (a tela mostra o traço). */
export interface Marcos {
  /** a hora em que a tarefa foi pedida (`createdAt` do Orca) */
  pedida: string | null;
  /** a 1ª passagem para Em andamento ou o 1º despacho, o que vier antes */
  comecou: string | null;
  /** a última passagem para a espera do dono, enquanto ela dura */
  esperandoVoce: string | null;
  /** a última passagem para a espera de outro, enquanto ela dura */
  esperando: string | null;
  /** o último comentário de um agente; sem ele, o fim do último despacho */
  ultimoSinal: string | null;
  /** o fechamento de tarefa concluída */
  concluida: string | null;
  /** o fechamento de tarefa cancelada (a coluna Concluída fica sem ele) */
  cancelada: string | null;
}

/** O que `marcosDaTarefa` lê: cada campo já vem da fonte (`marcosDoItem` junta tudo). */
export interface FatosDosMarcos {
  criadaEm: string | null;
  /** o fechamento do item (`closedAt`), na situação concluída ou cancelada */
  concluidaEm: string | null;
  cancelada: boolean;
  /** a situação que a tela mostra é a do dono (`needs_you`) */
  esperaVoce: boolean;
  /** a situação que a tela mostra é a de outro (`waiting`) */
  esperando: boolean;
  /** a última passagem para a espera que vale (a do dono ou a de outro); sem passagem, a hora da espera do Orca */
  ultimaEspera: string | null;
  primeiroAndamento: string | null;
  primeiroDespacho: string | null;
  /** o último comentário de agente; sem ele, o fim do último despacho */
  ultimoAgente: string | null;
}

/** A passagem do estado de `item_evento` e os comentários de cada tarefa, lidos numa consulta só (`GROUP BY item`). */
interface LeituraDosMarcos {
  andamento: string | null;
  esperaVoce: string | null;
  esperaOutra: string | null;
  agente: string | null;
}

/** O instante mais cedo entre os que existem; sem nenhum, `null`. */
function maisCedo(xs: (string | null)[]): string | null {
  return xs.reduce<string | null>((a, b) => (b === null ? a : a === null || ms(b) < ms(a) ? b : a), null);
}

/** Os marcos a partir dos fatos. Pura: quem chama decide de onde vem cada fato (ver `marcosDoItem`). */
export function marcosDaTarefa(f: FatosDosMarcos): Marcos {
  return {
    pedida: f.criadaEm,
    comecou: maisCedo([f.primeiroAndamento, f.primeiroDespacho]),
    esperandoVoce: f.esperaVoce ? f.ultimaEspera : null,
    esperando: !f.esperaVoce && f.esperando ? f.ultimaEspera : null,
    ultimoSinal: f.ultimoAgente,
    concluida: f.cancelada ? null : f.concluidaEm,
    cancelada: f.cancelada ? f.concluidaEm : null,
  };
}

/** Passagens e comentários de cada tarefa numa consulta só; com `uid`, só a dessa tarefa (a página dela). */
function leituraDosMarcos(db: Db, uid?: string): Map<string, LeituraDosMarcos> {
  const onde = uid === undefined ? "" : "WHERE item = ?";
  const linhas = db.raw
    .prepare(
      `SELECT item,
        MIN(CASE WHEN (tipo = 'status' AND json_extract(dados, '$.to') = 'in_progress') OR (tipo = 'made' AND json_extract(dados, '$.status') = 'in_progress') THEN em END) AS andamento,
        MAX(CASE WHEN tipo = 'status' AND json_extract(dados, '$.to') = 'needs_you' THEN em END) AS espera_voce,
        MAX(CASE WHEN tipo = 'status' AND json_extract(dados, '$.to') = 'waiting' THEN em END) AS espera_outra,
        MAX(CASE WHEN tipo = 'commented' AND quem NOT IN ('owner', 'orca') THEN em END) AS agente
       FROM item_evento ${onde} GROUP BY item`,
    )
    .all(...(uid === undefined ? [] : [uid]));
  const lidas = linhas as unknown as { item: string; andamento: string | null; espera_voce: string | null; espera_outra: string | null; agente: string | null }[];
  return new Map(lidas.map((l) => [l.item, { andamento: l.andamento, esperaVoce: l.espera_voce, esperaOutra: l.espera_outra, agente: l.agente }]));
}

/** Os marcos de um item do Orca: a situação que a tela mostra, os despachos e a leitura de `item_evento` (ou nada, sem conversa). */
function marcosDoItem(item: OrcaItem, estado: string | null, despachos: { inicio: string | null; fim: string | null }[], leitura: LeituraDosMarcos | undefined): Marcos {
  const esperaVoce = estado === "needs_you";
  const esperando = estado === "waiting";
  const ultimoDespacho = despachos.reduce<string | null>((a, d) => (d.fim === null ? a : a === null || ms(d.fim) > ms(a) ? d.fim : a), null);
  return marcosDaTarefa({
    criadaEm: item.createdAt ?? null,
    concluidaEm: estado === "done" || estado === "canceled" ? (item.closedAt ?? null) : null,
    cancelada: estado === "canceled",
    esperaVoce,
    esperando,
    ultimaEspera: (esperaVoce ? leitura?.esperaVoce : esperando ? leitura?.esperaOutra : null) ?? item.espera?.instante ?? null,
    primeiroAndamento: leitura?.andamento ?? null,
    primeiroDespacho: maisCedo(despachos.map((d) => d.inicio)),
    ultimoAgente: leitura?.agente ?? ultimoDespacho,
  });
}

/** Os marcos de uma tarefa do Orca só, com a conversa lida do banco (a página dela: `historia`). A situação é a do Orca. */
export function marcosDeUmItem(db: Db, item: OrcaItem): Marcos {
  const despachos = (item.dispatches ?? []).map((d) => ({ inicio: d.startedAt ?? null, fim: d.settledAt ?? null }));
  return marcosDoItem(item, item.status ?? null, despachos, leituraDosMarcos(db, item.uid).get(item.uid));
}

/** Itens do Orca lidos de `meta.orca`; sem Orca, sem estado ou sem itens, nada. */
function itensDoOrca(db: Db): OrcaItem[] {
  const estado = (db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value?: string } | undefined)?.value;
  return estado ? ((JSON.parse(estado) as OrcaState).items ?? []) : [];
}

/** Entre uma etapa e outra: a tarefa segue em andamento até 10 minutos depois do último sinal dela (F48). */
const FOLGA_MS = 10 * 60_000;
const ms = (iso: string | null | undefined): number => (iso ? Date.parse(iso) : NaN);
/** Situações em que a tarefa ainda pode voltar a trabalhar (F48). */
const ABERTAS: readonly (string | null)[] = ["planned", "waiting", "in_progress"];

/**
 * A situação que o painel mostra, em todas as telas (F48). Em andamento quer dizer que alguém trabalha na tarefa, ou que o
 * último sinal dela tem no máximo `FOLGA_MS`. Com `agora` de fora: quem chama decide a hora.
 */
function situacao(item: OrcaItem, agora: number, despachos: Despacho[], voltouEm: Map<Despacho, number>): string | null {
  const estado = item.status;
  if (estado !== "planned" && estado !== "waiting" && estado !== "in_progress") return estado;
  // trabalha quem tem despacho `working` ou um que voltou (F48); o instante dele é o início, ou a última resposta da volta
  const trabalhando = despachos.filter((d) => d.estado === "working" || d.voltou);
  if (trabalhando.length) {
    if (estado !== "waiting") return "in_progress";
    // posta em espera depois que o agente começou: só volta quando algum despacho aberto começou depois da espera
    const espera = ms(item.espera?.instante);
    const marca = Number.isFinite(espera) ? espera : ms(item.updatedAt);
    const alguemDepois = trabalhando.some((d) => (voltouEm.get(d) ?? ms(d.inicio)) > marca);
    return alguemDepois ? "in_progress" : "waiting";
  }
  if (estado !== "in_progress") return estado;
  // a última tentativa, pela ordem de início, falhou ou parou: a tarefa segue em Com erro
  const ultimo = [...despachos].sort((a, b) => ordem(a.inicio, b.inicio)).at(-1);
  if (ultimo?.estado === "failed" || ultimo?.estado === "stopped") return "in_progress";
  const sinais = [ms(item.updatedAt), ...despachos.map((d) => ms(d.fim))].filter(Number.isFinite);
  const ultimoSinal = sinais.length ? Math.max(...sinais) : -Infinity;
  return agora - ultimoSinal > FOLGA_MS ? "planned" : "in_progress";
}

/**
 * O que cada conexão já leu do pedido de cada execução: o `--dispatch-id` (ou `null`: sem pedido, ou pedido sem despacho), a fonte
 * (`run.src_path`) e a assinatura do cursor dela na leitura. Uma execução só volta a ser consultada quando a fonte dela muda.
 */
interface Lembrado { fonte: string; sig: string; despacho: string | null }
const lembradoPorConexao = new WeakMap<Db, Map<number, Lembrado>>();

/** Assinatura de cada fonte no cursor: muda quando o cursor volta, quando `size = -1` pede releitura, ou quando o arquivo muda ou é trocado. */
function assinaturasDasFontes(db: Db): Map<string, string> {
  const linhas = db.raw.prepare("SELECT path, inode, size, mtime, offset, line, removed, updated_at FROM cursor").all() as Record<string, unknown>[];
  return new Map(linhas.map((l) => [String(l.path), JSON.stringify(l)]));
}

/** Supervisor de cada `--dispatch-id`: a 1ª execução (menor id) que o traz no preâmbulo. `primeirosPedidos` só recebe as execuções que a conexão não resolveu ou cuja fonte mudou. */
function supervisorDeOrca(db: Db): Map<string, number> {
  const runs = db.raw.prepare("SELECT id, src_path FROM run ORDER BY id").all() as { id: number; src_path: string | null }[];
  const fontes = assinaturasDasFontes(db);
  const lembrado = lembradoPorConexao.get(db) ?? new Map<number, Lembrado>();
  lembradoPorConexao.set(db, lembrado);
  const sigDe = (fonte: string) => fontes.get(fonte) ?? "";
  // o que já foi resolvido e continua valendo: mesma fonte, mesma assinatura do cursor
  const resolvido = new Map<number, string | null>();
  for (const r of runs) {
    const l = lembrado.get(r.id);
    if (l !== undefined && r.src_path !== null && l.fonte === r.src_path && l.sig === sigDe(r.src_path)) resolvido.set(r.id, l.despacho);
  }
  const novos = runs.filter((r) => !resolvido.has(r.id));
  const pedidos = primeirosPedidos(db, novos.map((r) => r.id));
  for (const r of novos) {
    const pedido = pedidos.get(r.id);
    lembrado.delete(r.id);
    // sem pedido (ausente ou vazio) não há despacho, mas a execução também é lembrada: a fonte dela diz quando isso muda
    const despacho = !pedido || pedido.trim() === "" ? null : (idDoDespacho(pedido) ?? null);
    resolvido.set(r.id, despacho);
    // execução sem fonte não é lembrada: nada diz quando o pedido dela muda
    if (r.src_path !== null) lembrado.set(r.id, { fonte: r.src_path, sig: sigDe(r.src_path), despacho });
  }
  const vivos = new Set(runs.map((r) => r.id));
  for (const id of lembrado.keys()) if (!vivos.has(id)) lembrado.delete(id);
  const porDespacho = new Map<string, number>();
  // em ordem crescente de id: a primeira execução de cada despacho é a de menor id
  for (const r of runs) {
    const despacho = resolvido.get(r.id);
    if (despacho && !porDespacho.has(despacho)) porDespacho.set(despacho, r.id);
  }
  return porDespacho;
}

/** Tarefas do Orca, da mais nova para a mais antiga; despachos em ordem de início. Sem Orca ou sem itens, `[]`. */
export function tarefasDoOrca(db: Db, agora = clock()): Tarefa[] {
  const itens = itensDoOrca(db);
  if (!itens.length) return [];
  const supervisorDe = supervisorDeOrca(db);
  // os despachos de cada item, em ordem de início; o SUPERVISOR de cada um é a 1ª execução do alcance
  const lidos = itens.map((item) => {
    const base = item.dispatches.map((d): Omit<Despacho, "voltou"> => {
      const supervisor = supervisorDe.get(d.ref) ?? (d.latest === null ? undefined : supervisorDe.get(d.latest));
      return {
        ref: d.ref,
        latest: d.latest,
        titulo: tituloDoDespacho(item, d),
        estado: d.state,
        inicio: d.startedAt,
        fim: d.settledAt,
        motivo: d.motivo ?? null,
        execucoes: supervisor === undefined ? [] : alcance(db, supervisor),
        semSessao: supervisor === undefined,
      };
    });
    base.sort((a, b) => ordem(a.inicio, b.inicio));
    return { item, base };
  });
  // quem voltou (F48): só tarefa em andamento, planejada ou em espera, e só despacho fechado; uma consulta para todas
  const fechados = lidos
    .filter(({ item }) => ABERTAS.includes(item.status))
    .flatMap(({ base }) =>
      base.flatMap((d) => {
        const supervisor = d.execucoes[0];
        return supervisor !== undefined && FECHADOS.includes(d.estado ?? "") ? [{ supervisor, execucoes: d.execucoes, settledAt: d.fim }] : [];
      }),
    );
  const voltaram = voltas(db, fechados, agora);
  const { revisao } = lePainel();
  // os marcos: uma consulta para todas as tarefas (não uma por tarefa)
  const leitura = leituraDosMarcos(db);

  return lidos
    .map(({ item, base }) => {
      // a volta vale só em tarefa aberta; o instante dela guarda a espera e a situação (`voltouEm`)
      const voltouEm = new Map<Despacho, number>();
      const despachos = base.map((d): Despacho => {
        const supervisor = d.execucoes[0];
        const quando = ABERTAS.includes(item.status) && supervisor !== undefined && FECHADOS.includes(d.estado ?? "") ? voltaram.get(supervisor) : undefined;
        const despacho: Despacho = { ...d, voltou: quando !== undefined };
        if (quando !== undefined) voltouEm.set(despacho, quando);
        return despacho;
      });
      const estado = situacao(item, agora, despachos, voltouEm);
      return {
        numero: item.number,
        titulo: item.title,
        resumo: item.description,
        estado,
        bot: item.bot,
        criadaEm: item.createdAt,
        atualizadaEm: item.updatedAt,
        terminadaEm: item.closedAt ?? null,
        pergunta: item.pergunta ?? null,
        espera: item.espera ?? null,
        despachos,
        execucoes: [...new Set(despachos.flatMap((d) => d.execucoes))],
        revisao: revisao.get(item.number) ?? null,
        marcos: marcosDoItem(item, estado, despachos, leitura.get(item.uid)),
      };
    })
    .sort((a, b) => b.numero - a.numero);
}

export type TarefaComTotais = Tarefa & { total: Metric };
/** A tarefa da lista: com o total e com o passo em que a folha está (`agora`, F62); sem passo, `null`. */
export type TarefaComAgora = TarefaComTotais & { agora: Agora[] | null };

/** Cada tarefa com o total das suas execuções (`metricOfRuns`: cada execução uma vez); sem execução, `calls: 0`. A pasta do registro é lida uma vez. */
export function tarefasComTotais(db: Db): TarefaComAgora[] {
  const agora = agoraDasTarefas(db, lerPassos().passos);
  return tarefasDoOrca(db).map((t) => ({ ...t, total: metricOfRuns(db, t.execucoes), agora: agora.get(t.numero) ?? null }));
}

// metrics.ts importa esta função e este módulo importa metrics.ts: ciclo só de funções, sem uso na carga.
/** Execuções de uma tarefa, cada uma uma vez; tarefa desconhecida ou sem execução, `[]`. */
export function execucoesDaTarefa(db: Db, numero: number): number[] {
  return tarefasDoOrca(db).find((t) => t.numero === numero)?.execucoes ?? [];
}

/** Dono de uma sessão: a execução que a cai (o supervisor despachado mais próximo, subindo por quem a chamou) e a tarefa dele. */
export interface DonoDaSessao {
  /** o supervisor despachado mais próximo, subindo por quem chamou; sem ele, o topo da cadeia (a 1ª que ninguém chamou) */
  execucao: number;
  /** a tarefa do despacho mais novo desse supervisor (título sem redigir); sem supervisor despachado, `null` */
  tarefa: { numero: number; titulo: string } | null;
}

/** Um despacho do Orca pelo id (ref ou latest): o número do item, o título dele e o início (NaN sem horário). */
interface DespachoPorId {
  numero: number;
  titulo: string;
  inicio: number;
}

/** Despachos do Orca por id, lidos de `meta.orca`: nenhuma leitura de mensagem. */
function despachosPorId(db: Db): Map<string, DespachoPorId[]> {
  const porId = new Map<string, DespachoPorId[]>();
  for (const item of itensDoOrca(db))
    for (const d of item.dispatches) {
      const inicio = d.startedAt === null ? NaN : Date.parse(d.startedAt);
      for (const id of new Set([d.ref, d.latest])) {
        if (!id) continue;
        const despacho = { numero: item.number, titulo: item.title, inicio };
        const lista = porId.get(id);
        if (lista) lista.push(despacho);
        else porId.set(id, [despacho]);
      }
    }
  return porId;
}

/** O despacho que vale: o de horário mais novo (sem horário perde para o que tem); no empate de horário, o de número maior. */
function maisNovo(a: DespachoPorId, b: DespachoPorId): DespachoPorId {
  const ia = Number.isNaN(a.inicio) ? -Infinity : a.inicio;
  const ib = Number.isNaN(b.inicio) ? -Infinity : b.inicio;
  if (ia !== ib) return ia > ib ? a : b;
  return a.numero >= b.numero ? a : b;
}

/** Quem chamou a sessão (spawn ou participated que chega nela), na ordem da tabela: lê só as arestas dela. */
export function chamadoresDe(db: Db, id: number): number[] {
  return (db.raw.prepare("SELECT from_id FROM edge WHERE to_id = ? AND from_id != to_id AND kind IN ('participated', 'spawn') ORDER BY rowid").all(id) as { from_id: number }[]).map((e) => e.from_id);
}

/** Quem chamou cada sessão, de todas as arestas numa leitura só (a lista). */
function chamadoresDeTodas(db: Db): (id: number) => number[] {
  const mapa = new Map<number, number[]>();
  for (const e of db.raw.prepare("SELECT from_id, to_id FROM edge WHERE kind IN ('participated', 'spawn') AND from_id != to_id ORDER BY rowid").all() as { from_id: number; to_id: number }[]) {
    const lista = mapa.get(e.to_id);
    if (lista) lista.push(e.from_id);
    else mapa.set(e.to_id, [e.from_id]);
  }
  return (id) => mapa.get(id) ?? [];
}

/** Execução de uma sessão: o supervisor despachado mais próximo, subindo por quem a chamou (em largura). Sem nenhum, o topo da cadeia. */
function execucaoDe(id: number, chamadores: (x: number) => number[], supervisor: (x: number) => boolean): number {
  const vistos = new Set<number>([id]);
  const fila: number[] = [id];
  for (const atual of fila) {
    if (supervisor(atual)) return atual;
    for (const quem of chamadores(atual))
      if (!vistos.has(quem)) {
        vistos.add(quem);
        fila.push(quem);
      }
  }
  // sem supervisor na cadeia: sobe pelo 1º que a chamou, sem voltar a uma sessão já vista (ciclo não trava)
  const primeiro = (x: number): number | undefined => chamadores(x)[0];
  let topo = id;
  const subiu = new Set<number>([id]);
  for (let quem = primeiro(topo); quem !== undefined && !subiu.has(quem); quem = primeiro(topo)) {
    subiu.add(quem);
    topo = quem;
  }
  return topo;
}

/**
 * Dono de cada sessão: a mesma regra para a lista, a página, o pai, os filhos e o caminho. `todas` lê os pedidos e as arestas
 * uma vez (a lista); sem ele, só a cadeia da sessão pedida (a página). A tarefa do supervisor é a do despacho mais novo
 * cujo id é o do 1º pedido dele (ref ou latest).
 */
export function donoDasSessoes(db: Db, todas = false): (id: number) => DonoDaSessao {
  const porId = despachosPorId(db);
  const pedidos = todas && porId.size ? primeiroPedido(db) : undefined;
  const chamadores = todas ? chamadoresDeTodas(db) : (x: number) => chamadoresDe(db, x);
  const cache = new Map<number, DespachoPorId | null>();
  // o despacho de um supervisor; sessão sem pedido que traga um id do Orca, null
  const despachoDe = (sessao: number): DespachoPorId | null => {
    const lido = cache.get(sessao);
    if (lido !== undefined) return lido;
    const pedido = !porId.size ? undefined : todas ? pedidos?.get(sessao) : primeiroPedido(db, sessao).get(sessao);
    const id = pedido === undefined ? undefined : idDoDespacho(pedido);
    const achado = (id === undefined ? undefined : porId.get(id))?.reduce(maisNovo) ?? null;
    cache.set(sessao, achado);
    return achado;
  };
  return (id) => {
    const execucao = execucaoDe(id, chamadores, (x) => despachoDe(x) !== null);
    const despacho = despachoDe(execucao);
    return { execucao, tarefa: despacho === null ? null : { numero: despacho.numero, titulo: despacho.titulo } };
  };
}

export type DespachoArquitetura = Despacho & {
  supervisor: number | null;
  parado: boolean;
  total: Metric;
  ultimoEvento: string | null;
  /** o mesmo estado da caixa do supervisor (`runTree`); sem sessão, `null` */
  estadoAgente: EstadoAgente | null;
  /** tempo de sessão do grupo; a duração do despacho permanece em `inicio`/`fim` */
  tempo: TempoDoGrupo;
};
export interface Arquitetura {
  tarefa: TarefaComTotais;
  despachos: DespachoArquitetura[];
  /** os passos em que a folha está (F62), do mais antigo ao mais novo; sem passo, `null` */
  agora: Agora[] | null;
  /** quem está com a tarefa e desde quando, sem passo gravado (F-quem); preenchido por `paginaDaTarefa`, `null` aqui */
  quem: QuemEsta | null;
}

/** Um bloco por despacho (ordem de início), o total da tarefa e o passo em que a folha está; número desconhecido, `null`. */
export function tarefaArquitetura(db: Db, numero: number, _filtroTempo?: FiltroComparacaoTempo): Arquitetura | null {
  const base = tarefasDoOrca(db).find((t) => t.numero === numero);
  if (!base) return null;
  const agora = agoraDasTarefas(db, lerPassos().passos).get(numero) ?? null;
  // a 1ª execução do alcance é o próprio supervisor; sem sessão o alcance é vazio e não há supervisor
  const supervisores = [...new Set(base.despachos.flatMap((d) => d.execucoes.slice(0, 1)))];
  // o contexto que `runTree` daria a cada supervisor como raiz: papel pela posição e descendentes por spawn
  const descendentes = descendentesPorSpawn(db, supervisores);
  const papel = new Map(supervisores.map((s): [number, Papel] => [s, papelDaPosicao({ juiz: false, executor: false, raiz: true, comFilhos: (descendentes.get(s) ?? []).length > 1, pai: null })]));
  const estados = estadosDe(db, supervisores, { agora: clock(), papel, descendentes });
  const despachos = base.despachos.map((d): DespachoArquitetura => {
    const total = metricOfRuns(db, d.execucoes);
    const supervisor = d.execucoes[0] ?? null;
    return {
      ...d,
      supervisor,
      parado: d.estado === "stopped",
      total,
      ultimoEvento: total.endedAt,
      estadoAgente: supervisor === null ? null : (estados.get(supervisor) ?? null),
      // A janela do despacho mede o recado do Orca; as sessões podem ter começado antes.
      // O resumo temporal deve ter o mesmo escopo da árvore, sem cortar trabalho prévio.
      tempo: tempoDoGrupo(trechosDasExecucoes(db, d.execucoes), { inicio: null, fim: null }, vidasDasExecucoes(db, d.execucoes, clock()), perguntasDasExecucoes(db, d.execucoes)),
    };
  });
  // a mesma soma de `tarefasComTotais`: cada sessão uma vez, mesmo que dois despachos a alcancem
  return { tarefa: { ...base, total: metricOfRuns(db, base.execucoes) }, despachos, agora, quem: null };
}

/** A janela do despacho em ms: início e fim do Orca; sem fim e ainda trabalhando, até agora. Sem a hora, `null`. */
function janelaDoDespacho(d: Despacho): { inicio: number | null; fim: number | null } {
  const inicio = d.inicio === null ? NaN : Date.parse(d.inicio);
  const fim = d.fim !== null ? Date.parse(d.fim) : d.estado === "working" ? clock() : NaN;
  return { inicio: Number.isFinite(inicio) ? inicio : null, fim: Number.isFinite(fim) ? fim : null };
}

/** Instantes ISO em ordem crescente; sem instante vai para o fim. */
function ordem(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : 1;
}
