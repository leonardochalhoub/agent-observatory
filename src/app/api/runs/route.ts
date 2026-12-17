import { listRuns, totalMetric } from "@/server/metrics";
import { badRequest, reply, runId } from "@/server/runtime";

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const project = params.get("project") || undefined;
  const limit = params.get("limit");
  // sem limit: a lista inteira, como antes (RunTabs, grafo, linha do tempo e FinOps procuram execuções por id)
  if (limit === null) return reply((db) => ({ runs: listRuns(db, { project }), total: totalMetric(db, project) }));
  if (!/^\d{1,3}$/.test(limit) || Number(limit) < 1 || Number(limit) > 500) return badRequest();
  const q = params.get("q") ?? "";
  // id malformado vira -1: não casa nenhuma execução (a tela diz "não encontrada", como antes)
  const raw = params.get("id");
  const id = raw === null ? undefined : (runId(raw) ?? -1);
  return reply((db) => listRuns(db, { project, page: { limit: Number(limit), q: q.slice(0, 200), workers: params.get("workers") === "1", id } }));
}
