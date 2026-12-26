import { CHAVES_DE_PERIODO, periodRange, type PeriodKey } from "@/lib/period";
import { listaGuardada, MEDIDAS } from "@/server/metrics";
import { lerRecorte } from "@/server/recorte";
import { badRequest, now, reply } from "@/server/runtime";

const PERIODS: readonly string[] = CHAVES_DE_PERIODO;

/** A lista que um número do bloco `tarefas` abre. */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const period = q.get("period") || "semana";
  const [from, to] = [q.get("from") || undefined, q.get("to") || undefined];
  const medida = q.get("medida") ?? "";
  const recorte = lerRecorte({ factory: q.get("factory") });
  if (!PERIODS.includes(period) || !(MEDIDAS as readonly string[]).includes(medida) || recorte === null) return badRequest();
  const params = { period: period as PeriodKey, from, to, factory: recorte?.tipo === "factory" ? recorte.id : undefined, now: now() };
  try {
    // data fora do formato ou que não existe, também fora do intervalo
    for (const day of [from, to]) if (day !== undefined) periodRange("intervalo", params.now, { from: day, to: day });
    periodRange(params.period, params.now, from && to ? { from, to } : undefined);
  } catch (e) {
    if (e instanceof RangeError) return badRequest();
    throw e;
  }
  return reply((db) => listaGuardada(db, params, medida), request);
}
