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

/**
 * Os turnos das sessões de bot que citam a tarefa `numero`; o que a cita junto com outra sai como `ambiguos`. O que grava (comando,
 * despacho, mensagem) vale sobre o que só lê (`show`). `fora` são as sessões que já contam como agentes.
 */
function turnosDaTarefa(db: Db, numero: number, despachos: Map<string, number>, fora: Set<number>): Turno[] {
  const meus = [...despachos].filter(([, n]) => n === numero).map(([id]) => `%${id}%`);
  /** Condição SQL com um `LIKE` por forma, ligados por `OR`. */
  const ou = (formas: string[]) => formas.map(() => "e.body LIKE ?").join(" OR ");
  const comando = [`%bot item%${numero}%`, `%--item%${numero}%`, ...meus];
  const mensagem = [`%Item #${numero}%`, `%item:${numero})%`, ...meus];
  // CROSS JOIN fixa a ordem (sessões de bot, depois os eventos delas): sem ele o SQLite varre a tabela inteira de eventos
  const candidatas = (db.raw.prepare(`SELECT DISTINCT e.run_id AS id FROM run r CROSS JOIN event e ON e.run_id = r.id WHERE r.kind = 'bot'
      AND ((e.type = 'tool_call' AND (${ou(comando)})) OR (e.type = 'message' AND e.name = 'user' AND (${ou(mensagem)})))`).all(...comando, ...mensagem) as { id: number }[])
    .map((r) => r.id)
    .filter((id) => !fora.has(id));

  const eventos = db.raw.prepare(`SELECT ts, type, name, CASE WHEN type = 'tool_call' OR (type = 'message' AND name = 'user') THEN body END AS corpo
    FROM event WHERE run_id = ? AND type <> 'context' ORDER BY ts, id`);
  const usos = db.raw.prepare("SELECT ts FROM usage WHERE run_id = ?");
  const turnos: Turno[] = [];
  for (const run of candidatas) {
    const linhas = eventos.all(run) as { ts: string | null; type: string; name: string | null; corpo: string | null }[];
    const abertos: (Turno & { grava: Set<number>; le: Set<number> })[] = [];
    for (const l of linhas) {
      const t = Date.parse(l.ts ?? "");
      if (!Number.isFinite(t)) continue;
      const abertura = l.type === "message" && l.name === "user" ? abreTurno(l.corpo ?? "") : null;
      if (abertura) abertos.push({ run, de: abertura.de, inicio: t, fim: t, grava: new Set(abertura.aviso === null ? [] : [abertura.aviso]), le: new Set() });
      const turno = abertos.at(-1);
      if (!turno) continue;
      const texto = abertura ? abertura.texto : l.type === "tool_call" && SHELL.has(l.name ?? "") ? (l.corpo ?? "") : "";
      if (!texto) continue;
      for (const [id] of texto.matchAll(DESPACHO)) {
        const dono = despachos.get(id.toLowerCase());
        if (dono !== undefined) turno.grava.add(dono);
      }
      for (const n of numeros(texto, abertura ? CITA : GRAVA)) turno.grava.add(n);
      if (!abertura) for (const n of numeros(texto, LE)) turno.le.add(n);
    }
    // o turno vai até o último registro antes da abertura seguinte: a pausa entre um e outro não é dele
    const instantes = [...linhas, ...(usos.all(run) as { ts: string | null }[])].map((l) => Date.parse(l.ts ?? "")).filter(Number.isFinite).sort((a, b) => a - b);
    let i = 0;
    abertos.forEach((turno, n) => {
      const proxima = abertos[n + 1]?.inicio ?? Infinity;
      for (; i < instantes.length && instantes[i]! < proxima; i++) if (instantes[i]! >= turno.inicio) turno.fim = instantes[i]!;
      const tocadas = turno.grava.size ? turno.grava : turno.le;
      if (!tocadas.has(numero)) return;
      turnos.push({ run, de: tocadas.size > 1 ? "ambiguos" : turno.de, inicio: turno.inicio, fim: turno.fim });
    });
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

/** A composição de uma tarefa; número desconhecido, `null`. */
export function composicaoDaTarefa(db: Db, numero: number, agora: number): Composicao | null {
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

  const conversas = turnosDaTarefa(db, numero, donosDosDespachos(itens), new Set(ids));
  const trechosDoRun = new Map([...new Set(conversas.map((t) => t.run))].map((run): [number, Trecho[]] => [run, trechosDasExecucoes(db, [run])]));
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

  const parado: Composicao["parado"] = { ms: null, esperandoVoceMs: null, esperandoOutroMs: null, semRegistroMs: null, motivo: null, motivoEspera: null };
  if (!relogio) parado.motivo = inicio === null ? "sem-data-do-pedido" : "sem-trabalho";
  else if (!tudo.length) parado.motivo = "sem-trabalho";
  else {
    const total = relogio.ate - relogio.de;
    parado.ms = total - duracaoUnida(coberto);
    if (!historico) parado.motivoEspera = "sem-historico";
    else {
      const dosBots = new Map([...trechosDoRun.keys()].map((run): [number, Trecho[]] => [run, perguntasDasExecucoes(db, [run])]));
      // pergunta em turno ambíguo não prova que a espera era desta tarefa
      const perguntas = [...perguntasDosAgentes, ...turnos.flatMap((t) => (t.de === "ambiguos" ? [] : recorta(dosBots.get(t.run)!, t.inicio, t.fim)))];
      const comVoce = [...coberto, ...noRelogio([...noEstado(historico, "needs_you", relogio.ate), ...perguntas])];
      const comOutro = [...comVoce, ...noRelogio(noEstado(historico, "waiting", relogio.ate))];
      parado.esperandoVoceMs = duracaoUnida(comVoce) - duracaoUnida(coberto);
      parado.esperandoOutroMs = duracaoUnida(comOutro) - duracaoUnida(comVoce);
      parado.semRegistroMs = total - duracaoUnida(comOutro);
    }
  }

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
