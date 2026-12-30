// Os números do alto da página principal. Custo, execuções e tempo saem de resumoPorFactory (as contas do FinOps);
// o aceite sai do registro da Fábrica; a comparação usa o trecho do período anterior, e o que não dá para comparar diz por quê.
import { createHash } from "node:crypto";
import { trechoAnterior, type PeriodoDeCalendario } from "../lib/anterior";
import { orcaParadoDesde } from "../lib/fontes";
import { formatDateTime, periodRange } from "../lib/period";
import { fechaNoTotal, HORA } from "../lib/tempos";
import { aplicaCorrecoes, camposDoGate } from "./correcao";
import { numaLeitura, type Db } from "./db";
import { donasDe, lerDeclaracao, SEM_FACTORY, type Declaracao } from "./factories";
import { entradasDasFactories, ingestStatus, resumoPorFactory, type ResumoDoPeriodo } from "./metrics";
import { trabalhoDeAgente } from "./tokenomics";

export const PERIODOS = ["24h", "dia", "ontem", "semana", "mes", "6meses", "12meses", "geral"] as const satisfies readonly PeriodoDeCalendario[];
export type Periodo = (typeof PERIODOS)[number];

/** Uma folha (com as repetições reunidas), na hora da primeira linha dela no registro. */
export interface Folha {
  /** o nome da folha no registro, sem as repetições (T-1, por exemplo) */
  nome: string;
  /** execução da primeira linha de gate: a factory dela é a da folha */
  runId: number;
  at: number;
  aceita: boolean;
}

// repetições da mesma folha: -c2, -v2, -d e -r no fim do nome, juntos ou não
const REPETICOES = /(-(c2|v2|d|r))+$/;

/** Uma folha por nome e pasta (cwd): a primeira linha de gate do supervisor, com `accepted`, já com as correções. Linha sem hora não entra. */
export function primeiraTentativa(db: Db): Folha[] {
  // começa pelo run (filtro pequeno) e entra em event pelo índice de run_id; `event` é grande e não tem índice por tipo
  const linhas = db.raw
    .prepare(
      `SELECT e.id AS ordem, e.ts AS ts, e.body AS corpo, r.id AS runId, r.task_id AS tarefa, r.cwd AS pasta
       FROM run r CROSS JOIN event e ON e.run_id = r.id
       WHERE r.source = 'fabrica' AND r.role = 'supervisor' AND e.type = 'gate' AND e.name = 'run' AND e.ts IS NOT NULL`,
    )
    .all() as { ordem: number; ts: string; corpo: string | null; runId: number; tarefa: string | null; pasta: string | null }[];
  // a correção sai da lista e troca o `accepted` do alvo: mesma execução (run) e mesma hora de fim
  const contam = aplicaCorrecoes(
    linhas.map((l) => ({ ...camposDoGate(l.corpo), ordem: l.ordem, execucao: String(l.runId), fim: l.ts, at: Date.parse(l.ts), runId: l.runId, tarefa: l.tarefa, pasta: l.pasta })),
  );
  const primeira = new Map<string, Folha>();
  for (const l of contam) {
    if (!l.tarefa || Number.isNaN(l.at)) continue;
    const nome = l.tarefa.replace(REPETICOES, "");
    const chave = `${l.pasta ?? ""}\n${nome}`;
    const visto = primeira.get(chave);
    if (!visto || l.at < visto.at) primeira.set(chave, { nome, runId: l.runId, at: l.at, aceita: l.aceita === true });
  }
  return [...primeira.values()];
}

/** Folhas cuja primeira tentativa cai no trecho (`to` exclusivo): quantas, e quantas foram aceitas de primeira. */
export function contaDe(folhas: Folha[], trecho: { from: Date; to: Date }): { aceitas: number; total: number } {
  let aceitas = 0;
  let total = 0;
  for (const f of folhas) {
    if (f.at < trecho.from.getTime() || f.at >= trecho.to.getTime()) continue;
    total++;
    if (f.aceita) aceitas++;
  }
  return { aceitas, total };
}

/** O dado mais antigo do banco (uso ou execução); null com o banco vazio. */
function primeiroDado(db: Db): Date | null {
  const row = db.raw
    .prepare("SELECT min(t) AS primeiro FROM (SELECT min(ts) AS t FROM usage UNION ALL SELECT min(started_at) AS t FROM run)")
    .get() as { primeiro: string | null } | undefined;
  return row?.primeiro ? new Date(row.primeiro) : null;
}

/** Só a marca de cada caminho com falha (12 hex do sha256): o caminho cru nunca sai do servidor. */
function leitura(db: Db, agora: Date) {
  const orca = db.raw.prepare("SELECT value FROM meta WHERE key = 'orca_error_since'").get() as { value: string } | undefined;
  const caminhos = db.raw.prepare("SELECT DISTINCT path FROM ingest_issue WHERE ignored = 0").all() as { path: string }[];
  const arquivos = caminhos.map((c) => createHash("sha256").update(c.path).digest("hex").slice(0, 12)).sort();
  return { em: ingestStatus(db).lastAt, orcaForaDesde: orcaParadoDesde(orca?.value ?? null, agora), arquivosComErro: caminhos.length, arquivos };
}

// Origens do tempo e do custo. Cada execução entra numa só; a chave de contagem junta origem e factory (`origem|factory`).
/** agentes: a pasta (factory pelo projeto) é de uma factory, mesmo com despacho para outra. conversasVinculadas: sem pasta de factory, mas ligada por despacho registrado a tarefa da factory. semVinculo: sem factory comprovada; nunca vai para uma factory. */
export type Origem = "agentes" | "conversasVinculadas" | "semVinculo";
/** Estado da parcela sem vínculo: sem dado no recorte, zero real, sem vínculo (conversa sem despacho) ou parcial (há as duas). */
export type Cobertura = "sem-dados" | "zero" | "parcial" | "sem-vinculo";
/** Nenhum id de factory tem barra vertical (é um slug): a chave `origem|factory` não tem ambiguidade. */
const SEP = "|";
const NANO_POR_CENTAVO = 10_000_000;

/** A origem sai da base (`pasta`, a factory pelo projeto); o despacho (`dona`) só diz a factory do recorte. */
export function origemDe(dona: string, pasta: string): Origem {
  if (dona === SEM_FACTORY) return "semVinculo";
  return pasta === SEM_FACTORY ? "conversasVinculadas" : "agentes";
}

/** Uma chave `origem|factory` crua: tempo (ms das janelas tool_use → tool_result), custo em nano-dólar (`null` sem chamada com preço), modelos sem preço e execuções. */
interface Parcela {
  ms: number;
  nanoUsd: number | null;
  semPreco: string[];
  execucoes: number;
}

export interface Bloco {
  ms: number;
  /** horas inteiras do rateio global, somadas: as parcelas fecham com o total */
  horas: number;
  /** centavos inteiros do rateio global, somados; `null` com modelo sem preço no bloco, ou tempo sem chamada com preço */
  custoCentavos: number | null;
  /** modelos sem preço no recorte (o motivo do custo `null`) */
  semPreco: string[];
  execucoes: number;
}

/** Um bloco sem chave nenhuma: zero de verdade. */
const BLOCO_VAZIO: Bloco = { ms: 0, horas: 0, custoCentavos: 0, semPreco: [], execucoes: 0 };

/** Horas e centavos de uma chave, do rateio global. `centavos` é `null` quando a chave não tem custo que se soma (sem chamada com preço). */
interface Rateio {
  horas: number;
  centavos: number | null;
}

/**
 * Um único rateio, sobre todas as chaves `origem|factory`: horas inteiras e centavos inteiros pelo maior resto (frações incluídas).
 * Depois dele nenhuma parcela nem total é arredondado de novo: cada um é a soma das chaves dele, então fecha exato.
 * Só entra nos centavos a chave com chamada com preço e sem modelo sem preço.
 */
function rateie(chaves: string[], porChave: (chave: string) => Parcela): Map<string, Rateio> {
  const partes = chaves.map((k) => porChave(k));
  const horas = fechaNoTotal(Math.round(partes.reduce((s, p) => s + p.ms, 0) / HORA), partes.map((p) => p.ms / HORA));
  if (horas === null) throw new Error("as horas das origens não fecham com o total");
  const comPreco = chaves.flatMap((chave, i): { chave: string; nano: number }[] => {
    const p = partes[i]!;
    return p.nanoUsd !== null && p.semPreco.length === 0 ? [{ chave, nano: p.nanoUsd }] : [];
  });
  const centavos = fechaNoTotal(
    Math.round(comPreco.reduce((s, c) => s + c.nano, 0) / NANO_POR_CENTAVO),
    comPreco.map((c) => c.nano / NANO_POR_CENTAVO),
  );
  if (centavos === null) throw new Error("os centavos das origens não fecham com o total");
  const porCentavo = new Map(comPreco.map((c, i): [string, number] => [c.chave, centavos[i]!]));
  return new Map(chaves.map((chave, i): [string, Rateio] => [chave, { horas: horas[i]!, centavos: porCentavo.get(chave) ?? null }]));
}

/**
 * Um bloco: a soma das chaves dele, com as horas e os centavos do rateio. O custo sai `null` quando alguma chave tem modelo sem
 * preço (a parcela e o total que a incluem ficam ausentes) ou quando há tempo sem chamada com preço. Sem execução, zero de verdade.
 */
function bloco(chaves: string[], porChave: (chave: string) => Parcela, rat: Map<string, Rateio>): Bloco {
  const partes = chaves.map((k) => porChave(k));
  const semPreco = [...new Set(partes.flatMap((p) => p.semPreco))].sort();
  const execucoes = partes.reduce((s, p) => s + p.execucoes, 0);
  let custoCentavos: number | null = null;
  if (semPreco.length === 0) {
    if (partes.some((p) => p.nanoUsd !== null)) custoCentavos = chaves.reduce((s, k) => s + (rat.get(k)?.centavos ?? 0), 0);
    else if (execucoes === 0) custoCentavos = 0;
  }
  return {
    ms: partes.reduce((s, p) => s + p.ms, 0),
    horas: chaves.reduce((s, k) => s + (rat.get(k)?.horas ?? 0), 0),
    custoCentavos,
    semPreco,
    execucoes,
  };
}

/** Sem vínculo: "sem-dados" sem nenhuma atividade no recorte; "zero" sem parcela sem vínculo; "parcial" com vínculo também; senão "sem-vinculo". */
function coberturaDo(agentes: Bloco, vinculadas: Bloco, semVinculo: Bloco): Cobertura {
  /** Diz se o bloco tem tempo ou execuções. */
  const tem = (p: Bloco) => p.ms > 0 || p.execucoes > 0;
  if (!tem(agentes) && !tem(vinculadas) && !tem(semVinculo)) return "sem-dados";
  if (!tem(semVinculo)) return "zero";
  return tem(vinculadas) ? "parcial" : "sem-vinculo";
}

export interface Origens {
  agentes: Bloco;
  conversasVinculadas: Bloco;
  /** Sem vínculo é uma origem própria: `agentes` e `conversasVinculadas` dela são zero por definição; existem para a soma por origem fechar com as factories. */
  semVinculo: Bloco & { cobertura: { estado: Cobertura }; agentes: Bloco; conversasVinculadas: Bloco };
  total: Bloco;
}

// `agora` aceita o texto da data (o teste de aviso passa assim); a conta usa sempre o instante.
// `custom` é o intervalo (aaaa-mm-dd, os dois incluídos) quando o período é "intervalo"; ele não tem período anterior para comparar.
// Uma leitura só para a resposta inteira: "Equivalente em API" (`custo`) e o custo das `origens` somam as mesmas chamadas.
// Sem `dona`, ela sai de dentro dessa leitura.
/** Números da página inicial no período, no total e por factory, numa leitura só do banco. */
export function dashboard(db: Db, periodo: Periodo | "intervalo", agoraEntrada: Date | string, declaracao: Declaracao = lerDeclaracao(), dona?: Map<number, string>, custom?: { from: string; to: string }) {
  return numaLeitura(db, () => monta(db, periodo, agoraEntrada, declaracao, dona ?? donasDe(db).dona, custom));
}

/** Faz a conta do painel inicial: números, comparação com o trecho anterior e origens. */
function monta(db: Db, periodo: Periodo | "intervalo", agoraEntrada: Date | string, declaracao: Declaracao, dona: Map<number, string>, custom?: { from: string; to: string }) {
  const agora = new Date(agoraEntrada);
  const atual = periodRange(periodo, agora, custom);
  // "geral" começa no começo: não há período anterior
  const trecho = periodo === "intervalo" || periodo === "geral" ? null : trechoAnterior(periodo, agora);
  // sem o dado desde o início do trecho, a comparação seria com um período incompleto: não há comparação
  const primeiro = primeiroDado(db);
  const semComparacao =
    trecho === null
      ? null
      : primeiro === null
        ? "ainda não há dados"
        : primeiro.getTime() > trecho.from.getTime()
          ? `os dados começam em ${formatDateTime(primeiro).slice(0, 10)}`
          : null;
  const comparar = trecho !== null && semComparacao === null;
  const agoraSoma = resumoPorFactory(db, atual, dona, declaracao.declaradas);
  const antes = trecho !== null && comparar ? resumoPorFactory(db, trecho, dona, declaracao.declaradas) : null;
  const folhas = primeiraTentativa(db);
  // horas de agente de cada factory no período ("Sem factory" são os bots); o total é a soma de todas
  const trabalho = trabalhoDeAgente(db, atual, dona);
  // origens: cada execução numa só (pasta de factory = agente, mesmo com despacho para outra; sem pasta e com despacho = conversa vinculada; o resto = sem vínculo);
  // custo e tempo saem das mesmas contas do período, por chave `origem|factory`, e o rateio de horas e centavos é um só para o recorte inteiro
  const pasta = donasDe(db).peloProjeto;
  // todas as execuções do banco (`pasta`): uma que `dona` não traga é "sem factory", como em `resumoPorFactory`, e não some das origens
  const porOrigem = new Map(
    [...pasta].map(([id, daPasta]): [number, string] => {
      const f = dona.get(id) ?? SEM_FACTORY;
      return [id, `${origemDe(f, daPasta)}${SEP}${f}`];
    }),
  );
  const custoDas = resumoPorFactory(db, atual, porOrigem, declaracao.declaradas).porFactory;
  const tempoDas = trabalhoDeAgente(db, atual, porOrigem);
  const chaves = [...new Set([...Object.keys(custoDas), ...Object.keys(tempoDas)])].filter((k) => k.includes(SEP));
  /** Tempo (ms), custo (nano dólar, `null` sem preço) e execuções de uma chave origem e factory. */
  const porChave = (chave: string): Parcela => ({
    ms: tempoDas[chave] ?? 0,
    nanoUsd: custoDas[chave]?.metric.nanoUsd ?? null,
    semPreco: custoDas[chave]?.modelosSemPreco ?? [],
    execucoes: custoDas[chave]?.metric.agents ?? 0,
  });
  const rat = rateie(chaves, porChave);
  /** Chaves de uma origem. */
  const daOrigem = (o: Origem): string[] => chaves.filter((k) => k.startsWith(`${o}${SEP}`));
  const agentes = bloco(daOrigem("agentes"), porChave, rat);
  const conversasVinculadas = bloco(daOrigem("conversasVinculadas"), porChave, rat);
  const semVinculo = bloco(daOrigem("semVinculo"), porChave, rat);
  const origens: Origens = {
    agentes,
    conversasVinculadas,
    semVinculo: { ...semVinculo, cobertura: { estado: coberturaDo(agentes, conversasVinculadas, semVinculo) }, agentes: BLOCO_VAZIO, conversasVinculadas: BLOCO_VAZIO },
    total: bloco(chaves, porChave, rat),
  };
  // por factory: agente e conversa vinculada da própria factory, do mesmo rateio; o sem vínculo nunca é atribuído a uma factory (custo `null`: não se aplica)
  /** Origens de uma factory; o que não tem vínculo não é atribuído a ela. */
  const origensDaFactory = (id: string): Origens => {
    const doAgente = [`agentes${SEP}${id}`];
    const daConversa = [`conversasVinculadas${SEP}${id}`];
    return {
      agentes: bloco(doAgente, porChave, rat),
      conversasVinculadas: bloco(daConversa, porChave, rat),
      semVinculo: { ...BLOCO_VAZIO, custoCentavos: null, cobertura: { estado: "zero" }, agentes: BLOCO_VAZIO, conversasVinculadas: BLOCO_VAZIO },
      total: bloco([...doAgente, ...daConversa], porChave, rat),
    };
  };
  // os números do alto, no mesmo formato para o total e para cada factory; `horas` é o trabalho de agente (ms)
  /** Números do alto no mesmo formato para o total e para cada factory; `antes` é `null` sem comparação. */
  const numeros = (resumo: ResumoDoPeriodo, anterior: ResumoDoPeriodo | null, dasFolhas: Folha[], horas: number) => ({
    custo: {
      nanoUsd: resumo.metric.nanoUsd,
      antes: anterior?.metric.nanoUsd ?? null,
      semPreco: resumo.metric.missing,
      modelosSemPreco: resumo.modelosSemPreco,
    },
    execucoes: { total: resumo.metric.agents, antes: anterior?.metric.agents ?? null },
    tempo: { ms: resumo.metric.durationMs, antes: anterior?.metric.durationMs ?? null },
    aceite: { ...contaDe(dasFolhas, atual), antes: anterior && trecho ? contaDe(dasFolhas, trecho) : null },
    trabalho: { ms: horas },
  });
  // factory sem chamada no trecho anterior (mas com ele comparável): zero execuções, custo e tempo null
  const vazio: ResumoDoPeriodo = entradasDasFactories([])[SEM_FACTORY]!;
  const porFactory = Object.fromEntries(
    Object.entries(agoraSoma.porFactory).map(([id, resumo]) => [
      id,
      { ...numeros(resumo, antes ? (antes.porFactory[id] ?? vazio) : null, folhas.filter((f) => (dona.get(f.runId) ?? SEM_FACTORY) === id), trabalho[id] ?? 0), origens: origensDaFactory(id) },
    ]),
  );
  return {
    periodo: { chave: periodo, de: atual.from.toISOString(), ate: atual.to.toISOString(), rotulo: atual.label },
    anterior: trecho !== null && comparar ? { de: trecho.from.toISOString(), ate: trecho.to.toISOString(), rotulo: trecho.rotulo } : null,
    semComparacao,
    ...numeros(agoraSoma.total, antes?.total ?? null, folhas, Object.values(trabalho).reduce((s, v) => s + v, 0)),
    origens,
    porFactory,
    leitura: leitura(db, agora),
  };
}
