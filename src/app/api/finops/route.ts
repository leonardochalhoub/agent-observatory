import { CHAVES_DE_PERIODO, type PeriodKey } from "@/lib/period";
import type { Db } from "@/server/db";
import { donasDe, lerDeclaracao } from "@/server/factories";
import { A_VISTA, blocoDasTarefas, daFoto, finops, paginaFinops } from "@/server/metrics";
import { lerRecorte } from "@/server/recorte";
import { badRequest, now, reply } from "@/server/runtime";

const PERIODS: readonly string[] = CHAVES_DE_PERIODO;
/** o resto de cada tabela longa, e a lista de operações, depois da primeira carga */
const MAIS = ["agent", "costState", "operacoes"];
/** identificador da foto que a primeira carga devolveu (um UUID); só caracteres seguros */
const FOTO = /^[\w-]{1,64}$/;

/** Toda a resposta lê uma só foto do banco: uma gravação da ingestão no meio não entra pela metade. Só leitura; erro desfaz. */
function numaLeitura<T>(db: Db, fn: () => T): T {
  db.raw.exec("BEGIN");
  try {
    const r = fn();
    db.raw.exec("COMMIT");
    return r;
  } catch (e) {
    db.raw.exec("ROLLBACK");
    throw e;
  }
}

/** Custo estimado do período: sem `more`, a página inicial com o bloco das tarefas; com `more`, o resto de uma das listas longas. Parâmetro inválido dá 400. */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const period = q.get("period") || "semana";
  const [from, to] = [q.get("from") || undefined, q.get("to") || undefined];
  /** Aceita dia ausente ou no formato AAAA-MM-DD que o relógio consiga ler. */
  const day = (d?: string) => d === undefined || (/^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)));
  if (!PERIODS.includes(period) || !day(from) || !day(to) || (period === "intervalo" && !(from && to))) return badRequest();
  const more = q.get("more");
  if (more !== null && !MAIS.includes(more)) return badRequest();
  const foto = q.get("foto") || undefined;
  if (foto !== undefined && !FOTO.test(foto)) return badRequest();
  const recorte = lerRecorte({ factory: q.get("factory") });
  if (recorte === null) return badRequest();
  const factory = recorte?.tipo === "factory" ? recorte.id : undefined;
  return reply((db) => numaLeitura(db, () => {
    const params = { period: period as PeriodKey, from, to, project: q.get("project") || undefined, factory, now: now() };
    // a declaração do factories.yaml: a factory de cada execução e o nome que a tela mostra (sem o prefixo "Factory ")
    const declaradas = lerDeclaracao().declaradas;
    /** Factory dona de cada execução; só é calculada se a conta pedir. */
    const porFactory = () => donasDe(db).dona;
    const nomes = new Map(declaradas.map((d): [string, string] => [d.id, d.nome.replace(/^Factory /, "")]));
    // com a foto na memória, a lista sai dela; sem ela (ou se já saiu), a conta é refeita
    if (more === "operacoes") return { rows: (foto && daFoto(foto)) || finops(db, params, porFactory, nomes).operacoes };
    const r = finops(db, params, porFactory, nomes);
    if (more === "agent") return { rows: r.byAgent.slice(A_VISTA) };
    if (more === "costState") return { rows: r.quality.costState.rows.slice(A_VISTA) };
    return { ...paginaFinops(r), tarefas: blocoDasTarefas(db, params) };
  }), request);
}
