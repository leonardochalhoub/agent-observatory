import { CHAVES_DE_PERIODO, type PeriodKey } from "@/lib/period";
import { contaDosAgentes, lerCatalogo } from "@/server/agentes";
import { donasDe } from "@/server/factories";
import { repositorios } from "@/server/metrics";
import { lerRecorte } from "@/server/recorte";
import { badRequest, now, reply } from "@/server/runtime";
import { tarefasDoOrca } from "@/server/tarefas";

const PERIODS: readonly string[] = CHAVES_DE_PERIODO;
/** Diz se a data é ausente ou tem a forma AAAA-MM-DD que `Date.parse` lê. */
const day = (d?: string) => d === undefined || (/^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)));

/** Conta por agente no período (`period`, padrão `mes`; `from` e `to` no intervalo) e na `factory` opcional. Devolve `rows` e `catalogoLido`; 400 para parâmetro inválido. */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const period = q.get("period") || "mes";
  const [from, to] = [q.get("from") || undefined, q.get("to") || undefined];
  if (!PERIODS.includes(period) || !day(from) || !day(to) || (period === "intervalo" && !(from && to))) return badRequest();
  const recorte = lerRecorte({ factory: q.get("factory") });
  if (recorte === null) return badRequest();
  const factory = recorte?.tipo === "factory" ? recorte.id : undefined;
  return reply((db) => {
    // o catálogo é lido uma vez: a conta e o aviso `catalogoLido` usam a mesma leitura
    const catalogo = lerCatalogo();
    const rows = contaDosAgentes(db, { period: period as PeriodKey, from, to, factory, now: now() }, {
      dona: donasDe(db).dona,
      tarefas: tarefasDoOrca(db),
      projetos: repositorios(db),
      catalogo,
    });
    return { rows, catalogoLido: catalogo !== null };
  }, request);
}
