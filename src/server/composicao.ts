// Tarefa 413: a composição do tempo e do custo de uma tarefa, numa conta só. Parte da conta da 359 (`tempoDoGrupo`) e
// acrescenta as conversas com bots, o relógio do pedido ao fim e o tempo parado. Só lê; não devolve texto, caminho nem sessão.
import type { OrcaItem, OrcaState } from "./adapters/orca";
import { duracaoUnida, juntaTrechos, tempoDoGrupo, type Trecho } from "./contas-tarefas";
import type { Db } from "./db";
import { calls, metric, perguntasDasExecucoes, trechosDasExecucoes, vidasDasExecucoes, type Call } from "./metrics";
import { tarefasDoOrca } from "./tarefas";

/** Na ordem em que o relógio é repartido: o trecho que duas categorias cobrem fica na primeira. */
export const CATEGORIAS = ["agentes", "comBots", "entreBots", "avisos", "ambiguos"] as const;
export type Categoria = (typeof CATEGORIAS)[number];
type Conversa = Exclude<Categoria, "agentes" | "ambiguos">;

export interface Parte {
  /** tempo de trabalho, o que se sobrepõe contado uma vez; `null` sem evidência */
  ms: number | null;
  /** quanto do relógio é desta categoria, sem o que uma anterior já cobre; estes e `parado.ms` somam `relogio.totalMs` */
  noRelogioMs: number | null;
  /** a soma sessão a sessão: acima de `ms`, houve sessões em paralelo */
  somaMs: number | null;
  sessoes: number;
  /** turnos de conversa contados; em `agentes`, `null` */
  turnos: number | null;
  /** `null` sem chamada ou sem nenhuma com preço */
  nanoUsd: number | null;
  chamadas: number;
  /** chamadas sem preço: acima de zero, o custo é parcial */
  semPreco: number;
  motivo: "sem-execucao" | "sem-trabalho" | "sem-conversa" | null;
}
export interface Composicao {
  tarefa: number;
  relogio: { inicio: string | null; fim: string | null; aberta: boolean; totalMs: number | null; motivo: "sem-data-do-pedido" | "sem-hora-de-fim" | null };
  agentes: Parte;
  /** turnos abertos por pessoa numa conversa com bot */
  comBots: Parte;
  /** turnos abertos por outro agente */
  entreBots: Parte;
  /** turnos abertos pelo Orca sozinho (automação ou aviso), sem pessoa nem outro agente */
  avisos: Parte;
  /** turnos que citam esta tarefa junto com outra: tempo e custo não repartidos, inteiros em cada tarefa citada */
  ambiguos: Parte;
  /** sem custo: ninguém trabalhava */
  parado: {
    ms: number | null;
    esperandoVoceMs: number | null;
    esperandoOutroMs: number | null;
    semRegistroMs: number | null;
    motivo: "sem-data-do-pedido" | "sem-trabalho" | null;
    motivoEspera: "sem-historico" | null;
  };
  sobreposicoes: { partes: [Categoria, Categoria]; ms: number }[];
  /** quantos turnos citam esta tarefa junto com outra, os de depois do fim inclusive */
  turnosAmbiguos: number;
  /** trabalho depois da conclusão, fora do relógio; `null` sem trabalho ou sem relógio */
  depoisDoFimMs: number | null;
}

/** O que a conta já repartiu, em trechos `[início, fim]` em ms. */
export interface Trechos {
  /** o que cada categoria cobre, recortado no relógio (sem relógio, como lido) */
  intervalos: Record<Categoria, Trecho[]>;
  /** as perguntas de `parado.esperandoVoceMs` (agentes e turnos de bot não ambíguos), sem o recorte do relógio */
  perguntas: Trecho[];
}

interface Abertura {
  de: Conversa;
  /** o que sobra sem os avisos entre colchetes: é onde se procura a tarefa citada */
  texto: string;
  /** a tarefa de um aviso "[Orca: Item #N …" */
  aviso: number | null;
}

/** Tira os blocos `[...]` do começo (colchetes aninhados contam); bloco cortado leva o resto. */
function semBlocos(corpo: string): { avisos: string[]; resto: string } {
  const avisos: string[] = [];
  let resto = corpo.trimStart();
  while (resto.startsWith("[")) {
    let fundo = 0;
    let fim = 0;
    do {
      if (resto[fim] === "[") fundo++;
      else if (resto[fim] === "]") fundo--;
      fim++;
    } while (fundo > 0 && fim < resto.length);
    avisos.push(resto.slice(0, fim));
    resto = resto.slice(fim).trimStart();
  }
  return { avisos, resto };
}

/** Quem abre o turno; `null` quando a mensagem só continua o anterior (imagem, resumo, aviso do próprio programa). */
export function abreTurno(corpo: string): Abertura | null {
  if (/^\s*(\[Image|\[Request interrupted|This session is being continued|Base directory for this skill|Caveat:|<(?!command-))/.test(corpo)) return null;
  const { avisos, resto } = semBlocos(corpo);
  const item = avisos.map((a) => /^\[Orca: Item #(\d+)/.exec(a)?.[1]).find(Boolean);
  /** Abertura da conversa de origem dada, com o número do item avisado ou `null`. */
  const abre = (de: Conversa): Abertura => ({ de, texto: resto, aviso: item ? Number(item) : null });
  if (resto.startsWith("──── From:")) return abre(resto.startsWith("──── From: ORCA:ITEMS") ? "avisos" : "entreBots");
  if (/^(You are working inside Orca|Please carry out this task from my Orca coordinator)/.test(resto)) return abre("entreBots");
  if (avisos.some((a) => a.startsWith("[Orca sent this automation run"))) return abre("avisos");
  if (resto) return resto.startsWith("<") && !resto.startsWith("<command-") ? null : abre("comBots");
  return avisos.some((a) => a.startsWith("[Orca")) ? abre("avisos") : null;
}

const SHELL = new Set(["Bash", "exec", "exec_command", "shell"]);
const GRAVA = /\bbot item (?:comment|set|done|cancel|link|edit|wait)\s+["']?#?(\d+)|--item[ =]+["']?#?(\d+)/g;
const LE = /\bbot item show\s+["']?#?(\d+)/g;
const CITA = /\bItem #(\d+)|\(item:(\d+)\)/g;
const DESPACHO = /ctx_[0-9a-f]+/gi;

/** Os números que o padrão captura no texto. */
const numeros = (texto: string, forma: RegExp): number[] => [...texto.matchAll(forma)].map((m) => Number(m[1] ?? m[2]));

interface Turno {
  run: number;
  de: Conversa | "ambiguos";
  inicio: number;
  fim: number;
}

/** Um turno como a leitura o viu. Os despachos ficam como ids: quem é a tarefa de cada um vem do Orca de cada pedido. */
interface TurnoLido {
  de: Conversa;
  inicio: number;
  fim: number;
  /** números que o turno grava (comando, mensagem, o aviso "[Orca: Item #N" que o abre) */
  grava: Set<number>;
  /** ids de despacho (`ctx_…`) que o turno cita, em minúsculas */
  despachos: Set<string>;
  /** números que o turno só lê (`bot item show`): valem quando ele não grava nada */
  le: Set<number>;
}

/** Uma sessão de bot lida. `sig` é a assinatura do cursor da fonte na leitura; `null` (sem cursor) = lida a cada pedido, sem guardar. */
interface Sessao {
  externo: string;
  fonte: string | null;
  sig: string | null;
  turnos: TurnoLido[];
  /** trabalho e perguntas da sessão: lidos na 1ª conta que precisa e guardados junto com a leitura */
  trechos?: Trecho[];
  perguntas?: Trecho[];
}

/** Uma sessão de bot com a linha do cursor da fonte (`cursor` é null sem linha de cursor). */
type LinhaDeBot = {
  id: number;
  external_id: string;
  src_path: string | null;
  cursor: string | null;
  inode: number | null;
  size: number | null;
  mtime: number | null;
  offset: number | null;
  line: number | null;
  state: string | null;
  removed: number | null;
  updated_at: string | null;
  tail: string | null;
  side: string | null;
};

/** As sessões de bot lidas, por conexão: cada leitura vale enquanto a fonte e a assinatura do cursor dela não mudam. */
const sessoesGuardadas = new WeakMap<Db, Map<number, Sessao>>();

/** Lê uma sessão de bot inteira: cada turno com o que grava e lê, e o instante em que termina. */
function lerTurnos(db: Db, run: number): TurnoLido[] {
  const linhas = db.raw.prepare(`SELECT ts, type, name, CASE WHEN type = 'tool_call' OR (type = 'message' AND name = 'user') THEN body END AS corpo
    FROM event WHERE run_id = ? AND type <> 'context' ORDER BY ts, id`).all(run) as { ts: string | null; type: string; name: string | null; corpo: string | null }[];
  const usos = db.raw.prepare("SELECT ts FROM usage WHERE run_id = ?").all(run) as { ts: string | null }[];
  const abertos: TurnoLido[] = [];
  for (const l of linhas) {
    const t = Date.parse(l.ts ?? "");
    if (!Number.isFinite(t)) continue;
    const abertura = l.type === "message" && l.name === "user" ? abreTurno(l.corpo ?? "") : null;
    if (abertura) abertos.push({ de: abertura.de, inicio: t, fim: t, grava: new Set(abertura.aviso === null ? [] : [abertura.aviso]), despachos: new Set(), le: new Set() });
    const turno = abertos.at(-1);
    if (!turno) continue;
    const texto = abertura ? abertura.texto : l.type === "tool_call" && SHELL.has(l.name ?? "") ? (l.corpo ?? "") : "";
    if (!texto) continue;
    for (const [id] of texto.matchAll(DESPACHO)) turno.despachos.add(id.toLowerCase());
    for (const n of numeros(texto, abertura ? CITA : GRAVA)) turno.grava.add(n);
    if (!abertura) for (const n of numeros(texto, LE)) turno.le.add(n);
  }
  // o turno vai até o último registro antes da abertura seguinte: a pausa entre um e outro não é dele
  const instantes = [...linhas, ...usos].map((l) => Date.parse(l.ts ?? "")).filter(Number.isFinite).sort((a, b) => a - b);
  let i = 0;
  abertos.forEach((turno, n) => {
    const proxima = abertos[n + 1]?.inicio ?? Infinity;
    for (; i < instantes.length && instantes[i]! < proxima; i++) if (instantes[i]! >= turno.inicio) turno.fim = instantes[i]!;
  });
  return abertos;
}

/**
 * As sessões de bot com a leitura que vale. A conexão guarda cada leitura com a fonte e a assinatura do cursor: enquanto as
 * duas forem as mesmas, a sessão não é lida outra vez. Sem cursor, a sessão é lida a cada pedido. O guardado é refeito a cada
 * pedido, então a sessão que saiu do banco também sai dele. Premissa: a sessão vem de um arquivo só (`run.src_path`).
 */
function sessoesDeBot(db: Db): Map<number, Sessao> {
  const linhas = db.raw.prepare(`SELECT r.id, r.external_id, r.src_path, c.path AS cursor, c.inode, c.size, c.mtime, c.offset, c.line, c.state, c.removed, c.updated_at, c.tail, c.side
    FROM run r LEFT JOIN cursor c ON c.path = r.src_path WHERE r.kind = 'bot' ORDER BY r.id`).all() as LinhaDeBot[];
  const guardadas = sessoesGuardadas.get(db) ?? new Map<number, Sessao>();
  const sessoes = new Map<number, Sessao>();
  const novas = new Map<number, Sessao>();
  for (const l of linhas) {
    const sig = l.cursor === null ? null : JSON.stringify([l.inode, l.size, l.mtime, l.offset, l.line, l.state, l.removed, l.updated_at, l.tail, l.side]);
    const guardada = guardadas.get(l.id);
    const sessao: Sessao = guardada !== undefined && sig !== null && guardada.fonte === l.src_path && guardada.externo === l.external_id && guardada.sig === sig
      ? guardada
      : { externo: l.external_id, fonte: l.src_path, sig, turnos: lerTurnos(db, l.id) };
    sessoes.set(l.id, sessao);
    if (sig !== null) novas.set(l.id, sessao);
  }
  sessoesGuardadas.set(db, novas);
  return sessoes;
}

/** O trabalho de uma sessão de bot, lido na 1ª conta que precisa e guardado com a leitura. */
const trechosDaSessao = (db: Db, sessao: Sessao, run: number): Trecho[] => (sessao.trechos ??= trechosDasExecucoes(db, [run]));
/** As perguntas feitas numa sessão de bot, lidas na 1ª conta que precisa e guardadas com a leitura. */
const perguntasDaSessao = (db: Db, sessao: Sessao, run: number): Trecho[] => (sessao.perguntas ??= perguntasDasExecucoes(db, [run]));

/**
 * Os turnos das sessões de bot que citam a tarefa `numero`; o que a cita junto com outra sai como `ambiguos`. O que grava (comando,
 * despacho, mensagem) vale sobre o que só lê (`show`). `fora` são as sessões que já contam como agentes. Os despachos são
 * traduzidos aqui, a cada pedido: a ligação que o Orca faz pode mudar sem que a fonte mude.
 */
function turnosDaTarefa(numero: number, despachos: Map<string, number>, fora: Set<number>, sessoes: Map<number, Sessao>): Turno[] {
  const turnos: Turno[] = [];
  for (const [run, sessao] of sessoes) {
    if (fora.has(run)) continue;
    for (const t of sessao.turnos) {
      const donos: number[] = [];
      for (const id of t.despachos) {
        const dono = despachos.get(id);
        if (dono !== undefined) donos.push(dono);
      }
      const grava = donos.length ? new Set([...t.grava, ...donos]) : t.grava;
      const tocadas = grava.size ? grava : t.le;
      if (tocadas.has(numero)) turnos.push({ run, de: tocadas.size > 1 ? "ambiguos" : t.de, inicio: t.inicio, fim: t.fim });
    }
  }
  return turnos;
}

/** Corta os trechos (ms) no intervalo e descarta os que ficam fora. */
const recorta = (trechos: Trecho[], de: number, ate: number): Trecho[] =>
  trechos.flatMap(([a, b]): Trecho[] => (Math.max(a, de) <= Math.min(b, ate) ? [[Math.max(a, de), Math.min(b, ate)]] : []));

/** Os itens do Orca guardados no banco; sem registro, lista vazia. */
function itensDoOrca(db: Db): OrcaItem[] {
  const meta = db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string } | undefined;
  return meta ? ((JSON.parse(meta.value) as OrcaState).items ?? []) : [];
}

/** As mudanças de situação gravadas em `item_evento`: a cópia do Orca só traz `historico` de item com despacho. */
function historicoDosEventos(db: Db, uid: string): { em: string; para: string }[] {
  const linhas = db.raw
    .prepare("SELECT em, COALESCE(json_extract(dados, '$.to'), json_extract(dados, '$.status')) AS para FROM item_evento WHERE item = ? AND tipo IN ('status', 'made') AND json_valid(dados) ORDER BY ordem")
    .all(uid) as { em: string; para: unknown }[];
  return linhas.filter((l): l is { em: string; para: string } => typeof l.para === "string");
}

/** Os trechos em que o item esteve no estado `para`; cada estado vale até o seguinte. */
function noEstado(historico: { em: string; para: string }[], para: string, limite: number): Trecho[] {
  return historico.flatMap((h, i): Trecho[] => (h.para === para ? [[Date.parse(h.em), i + 1 < historico.length ? Date.parse(historico[i + 1]!.em) : limite]] : []));
}

/** Id de despacho (ref ou latest) → número da tarefa, para saber de quem é o id que um turno cita. */
const donosDosDespachos = (itens: OrcaItem[]): Map<string, number> =>
  new Map(itens.flatMap((i) => i.dispatches.flatMap((d) => [d.ref, d.latest].flatMap((id): [string, number][] => (id ? [[id.toLowerCase(), i.number]] : [])))));

/** O custo das chamadas, com a mesma conta do resto do painel. */
function custo(chamadas: Call[]): { nanoUsd: number | null; chamadas: number; semPreco: number } {
  const m = metric(chamadas);
  return { nanoUsd: m.nanoUsd, chamadas: m.calls, semPreco: m.missing };
}

/** Os `?` de uma lista SQL, um por id. */
const marcas = (ids: number[]) => ids.map(() => "?").join(",");
/** As chamadas das execuções; sem id, lista vazia. */
const chamadasDe = (db: Db, ids: number[]): Call[] => (ids.length ? calls(db, `run_id IN (${marcas(ids)})`, ...ids) : []);

/** A composição de uma tarefa; número desconhecido, `null`. `aoRepartir` recebe uma vez os trechos que a conta repartiu. */
export function composicaoDaTarefa(db: Db, numero: number, agora: number, aoRepartir?: (t: Trechos) => void): Composicao | null {
  const tarefa = tarefasDoOrca(db, agora).find((t) => t.numero === numero);
  if (!tarefa) return null;
  const itens = itensDoOrca(db);
  const item = itens.find((i) => i.number === numero);
  const doEvento = item && !item.historico ? historicoDosEventos(db, item.uid) : [];
  const historico = item?.historico ?? (doEvento.length ? doEvento : undefined);

  // agentes: a conta da 359, com os mesmos parâmetros da arquitetura
  const ids = tarefa.execucoes;
  const trechos = trechosDasExecucoes(db, ids);
  const perguntasDosAgentes = perguntasDasExecucoes(db, ids);
  const doGrupo = tempoDoGrupo(trechos, { inicio: null, fim: null }, vidasDasExecucoes(db, ids, agora), perguntasDosAgentes);
  const trechosDosAgentes = juntaTrechos(trechos);

  const sessoes = sessoesDeBot(db);
  const conversas = turnosDaTarefa(numero, donosDosDespachos(itens), new Set(ids), sessoes);
  const trechosDoRun = new Map([...new Set(conversas.map((t) => t.run))].map((run): [number, Trecho[]] => [run, trechosDaSessao(db, sessoes.get(run)!, run)]));
  const turnos = conversas.map((t) => ({ ...t, trechos: recorta(trechosDoRun.get(t.run)!, t.inicio, t.fim) }));

  // o relógio: do pedido à conclusão; aberta, até agora; fechada sem a hora, até o último trabalho
  const pedido = Date.parse(tarefa.criadaEm ?? "");
  const inicio = Number.isFinite(pedido) ? pedido : null;
  const aberta = tarefa.estado !== "done" && tarefa.estado !== "canceled";
  const concluiu = Date.parse(historico?.findLast((h) => h.para === tarefa.estado)?.em ?? tarefa.terminadaEm ?? "");
  const tudo = [...trechosDosAgentes, ...turnos.flatMap((t) => t.trechos)];
  const ultimoTrabalho = tudo.length ? tudo.reduce((m, [, b]) => Math.max(m, b), -Infinity) : null;
  const fim = aberta ? agora : Number.isFinite(concluiu) ? concluiu : ultimoTrabalho;
  const relogio = inicio !== null && fim !== null && fim >= inicio ? { de: inicio, ate: fim } : null;
  /** Recorta os trechos ao relógio da tarefa; sem relógio, ficam como estão. */
  const noRelogio = (trechos: Trecho[]) => (relogio ? recorta(trechos, relogio.de, relogio.ate) : trechos);

  const intervalos: Record<Categoria, Trecho[]> = { agentes: noRelogio(trechosDosAgentes), comBots: [], entreBots: [], avisos: [], ambiguos: [] };

  /** Parte sem tempo nem custo (`null`), com o motivo. */
  const semParte = (motivo: Parte["motivo"]): Parte => ({ ms: null, noRelogioMs: null, somaMs: null, sessoes: 0, turnos: null, nanoUsd: null, chamadas: 0, semPreco: 0, motivo });
  const partes = {} as Record<Categoria, Parte>;
  const trabalho = doGrupo.trabalhoMs;
  partes.agentes = !ids.length
    ? semParte("sem-execucao")
    : {
        ms: trabalho,
        noRelogioMs: null,
        somaMs: trabalho === null ? null : ids.reduce((s, id) => s + duracaoUnida(juntaTrechos(trechosDasExecucoes(db, [id]))), 0),
        sessoes: ids.length,
        turnos: null,
        ...custo(chamadasDe(db, ids)),
        motivo: trabalho === null ? "sem-trabalho" : null,
      };

  // as linhas de uso das sessões citadas são lidas a cada pedido: o preço sai da tabela de preços na hora, então não fica guardado
  const chamadasDosBots = chamadasDe(db, [...trechosDoRun.keys()]);
  for (const categoria of ["comBots", "entreBots", "avisos", "ambiguos"] as const) {
    // turno que começa depois do fim fica fora da categoria (e entra em `depoisDoFimMs`)
    const dela = turnos.filter((t) => t.de === categoria && (!relogio || (t.inicio <= relogio.ate && t.fim >= relogio.de)));
    if (!dela.length) {
      partes[categoria] = semParte("sem-conversa");
      continue;
    }
    const runs = [...new Set(dela.map((t) => t.run))];
    const porRun = runs.map((run) => noRelogio(dela.filter((t) => t.run === run).flatMap((t) => t.trechos)));
    intervalos[categoria] = porRun.flat();
    const suas = chamadasDosBots.filter((c) => {
      const t = Date.parse(c.ts ?? "");
      return (!relogio || (t >= relogio.de && t <= relogio.ate)) && dela.some((d) => d.run === c.runId && t >= d.inicio && t <= d.fim);
    });
    partes[categoria] = { ms: duracaoUnida(intervalos[categoria]), noRelogioMs: null, somaMs: porRun.reduce((s, l) => s + duracaoUnida(l), 0), sessoes: runs.length, turnos: dela.length, ...custo(suas), motivo: null };
  }

  // o relógio repartido: cada categoria leva o que as anteriores não cobrem
  let coberto: Trecho[] = [];
  for (const categoria of CATEGORIAS) {
    const antes = duracaoUnida(coberto);
    coberto = [...coberto, ...intervalos[categoria]];
    if (relogio && partes[categoria].ms !== null) partes[categoria].noRelogioMs = duracaoUnida(coberto) - antes;
  }

  const sobreposicoes = CATEGORIAS.flatMap((a, i) =>
    CATEGORIAS.slice(i + 1).flatMap((b): Composicao["sobreposicoes"] => {
      const ms = duracaoUnida(intervalos[a]) + duracaoUnida(intervalos[b]) - duracaoUnida([...intervalos[a], ...intervalos[b]]);
      return ms > 0 ? [{ partes: [a, b], ms }] : [];
    }),
  );

  let lidas: Trecho[] | undefined;
  /** As perguntas dos agentes e dos turnos de bot, montadas só se o parado ou `aoRepartir` pedirem, e uma vez. */
  const perguntasDaTarefa = (): Trecho[] => {
    if (lidas) return lidas;
    const dosBots = new Map([...trechosDoRun.keys()].map((run): [number, Trecho[]] => [run, perguntasDaSessao(db, sessoes.get(run)!, run)]));
    // pergunta em turno ambíguo não prova que a espera era desta tarefa
    return (lidas = [...perguntasDosAgentes, ...turnos.flatMap((t) => (t.de === "ambiguos" ? [] : recorta(dosBots.get(t.run)!, t.inicio, t.fim)))]);
  };

  const parado: Composicao["parado"] = { ms: null, esperandoVoceMs: null, esperandoOutroMs: null, semRegistroMs: null, motivo: null, motivoEspera: null };
  if (!relogio) parado.motivo = inicio === null ? "sem-data-do-pedido" : "sem-trabalho";
  else if (!tudo.length) parado.motivo = "sem-trabalho";
  else {
    const total = relogio.ate - relogio.de;
    parado.ms = total - duracaoUnida(coberto);
    if (!historico) parado.motivoEspera = "sem-historico";
    else {
      const comVoce = [...coberto, ...noRelogio([...noEstado(historico, "needs_you", relogio.ate), ...perguntasDaTarefa()])];
      const comOutro = [...comVoce, ...noRelogio(noEstado(historico, "waiting", relogio.ate))];
      parado.esperandoVoceMs = duracaoUnida(comVoce) - duracaoUnida(coberto);
      parado.esperandoOutroMs = duracaoUnida(comOutro) - duracaoUnida(comVoce);
      parado.semRegistroMs = total - duracaoUnida(comOutro);
    }
  }

  aoRepartir?.({ intervalos, perguntas: perguntasDaTarefa() });

  return {
    tarefa: numero,
    relogio: {
      inicio: inicio === null ? null : new Date(inicio).toISOString(),
      fim: fim === null ? null : new Date(fim).toISOString(),
      aberta,
      totalMs: relogio ? relogio.ate - relogio.de : null,
      motivo: inicio === null ? "sem-data-do-pedido" : !aberta && !Number.isFinite(concluiu) ? "sem-hora-de-fim" : null,
    },
    ...partes,
    parado,
    sobreposicoes,
    turnosAmbiguos: conversas.filter((t) => t.de === "ambiguos").length,
    depoisDoFimMs: relogio && tudo.length ? duracaoUnida(recorta(tudo, relogio.ate, Infinity)) : null,
  };
}
