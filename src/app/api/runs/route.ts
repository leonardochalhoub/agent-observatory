import { listRuns, totalMetric } from "@/server/metrics";
import { badRequest, reply } from "@/server/runtime";

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const project = params.get("project") || undefined;
  const limit = params.get("limit");
  // sem limit: a lista inteira, como antes (RunTabs, grafo, linha do tempo e FinOps procuram execuções por id)
  if (limit === null) return reply((db) => ({ runs: listRuns(db, { project }), total: totalMetric(db, project) }));
  if (!/^\d{1,3}$/.test(limit) || Number(limit) < 1 || Number(limit) > 500) return badRequest();
  const q = params.get("q") ?? "";
  return reply((db) => listRuns(db, { project, page: { limit: Number(limit), q: q.slice(0, 200), workers: params.get("workers") === "1" } }));
}
