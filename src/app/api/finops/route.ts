import type { PeriodKey } from "@/lib/period";
import { finops } from "@/server/metrics";
import { badRequest, now, reply } from "@/server/runtime";

const PERIODS = ["dia", "semana", "mes", "6meses", "intervalo"];

export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const period = q.get("period") || "mes";
  const [from, to] = [q.get("from") || undefined, q.get("to") || undefined];
  const day = (d?: string) => d === undefined || (/^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)));
  if (!PERIODS.includes(period) || !day(from) || !day(to) || (period === "intervalo" && !(from && to))) return badRequest();
  return reply((db) => finops(db, { period: period as PeriodKey, from, to, project: q.get("project") || undefined, now: now() }));
}
