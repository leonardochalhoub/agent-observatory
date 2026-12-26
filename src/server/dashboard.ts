// Os números do alto da página principal. Custo, execuções e tempo saem de resumoPorFactory (as contas do FinOps);
// o aceite sai do registro da Fábrica; a comparação usa o trecho do período anterior, e o que não dá para comparar diz por quê.
import { createHash } from "node:crypto";
import { trechoAnterior, type PeriodoDeCalendario } from "../lib/anterior";
import { orcaParadoDesde } from "../lib/fontes";
import { formatDateTime, periodRange } from "../lib/period";
import type { Db } from "./db";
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

/** Uma folha por nome e pasta (cwd): a primeira linha de gate do supervisor, com `accepted`. Linha sem hora não entra. */
export function primeiraTentativa(db: Db): Folha[] {
  // começa pelo run (filtro pequeno) e entra em event pelo índice de run_id; `event` é grande e não tem índice por tipo
  const linhas = db.raw
    .prepare(
      `SELECT r.id AS runId, r.task_id AS tarefa, r.cwd AS pasta, e.ts AS ts, json_extract(e.body, '$.accepted') AS aceita
       FROM run r CROSS JOIN event e ON e.run_id = r.id
       WHERE r.source = 'fabrica' AND r.role = 'supervisor' AND e.type = 'gate' AND e.name = 'run' AND e.ts IS NOT NULL`,
    )
    .all() as { runId: number; tarefa: string | null; pasta: string | null; ts: string; aceita: number | null }[];
  const primeira = new Map<string, Folha>();
  for (const l of linhas) {
    const at = Date.parse(l.ts);
    if (!l.tarefa || Number.isNaN(at)) continue;
    const nome = l.tarefa.replace(REPETICOES, "");
    const chave = `${l.pasta ?? ""}\n${nome}`;
    const visto = primeira.get(chave);
    if (!visto || at < visto.at) primeira.set(chave, { nome, runId: l.runId, at, aceita: l.aceita === 1 });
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

// `agora` aceita o texto da data (o teste de aviso passa assim); a conta usa sempre o instante.
// `custom` é o intervalo (aaaa-mm-dd, os dois incluídos) quando o período é "intervalo"; ele não tem período anterior para comparar.
export function dashboard(db: Db, periodo: Periodo | "intervalo", agoraEntrada: Date | string, declaracao: Declaracao = lerDeclaracao(), dona: Map<number, string> = donasDe(db).dona, custom?: { from: string; to: string }) {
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
  // os números do alto, no mesmo formato para o total e para cada factory; `horas` é o trabalho de agente (ms)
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
      numeros(resumo, antes ? (antes.porFactory[id] ?? vazio) : null, folhas.filter((f) => (dona.get(f.runId) ?? SEM_FACTORY) === id), trabalho[id] ?? 0),
    ]),
  );
  return {
    periodo: { chave: periodo, de: atual.from.toISOString(), ate: atual.to.toISOString(), rotulo: atual.label },
    anterior: trecho !== null && comparar ? { de: trecho.from.toISOString(), ate: trecho.to.toISOString(), rotulo: trecho.rotulo } : null,
    semComparacao,
    ...numeros(agoraSoma.total, antes?.total ?? null, folhas, Object.values(trabalho).reduce((s, v) => s + v, 0)),
    porFactory,
    leitura: leitura(db, agora),
  };
}
