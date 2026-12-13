import { listRuns, totalMetric } from "@/server/metrics";
import { reply } from "@/server/runtime";

export function GET(request: Request) {
  const project = new URL(request.url).searchParams.get("project") || undefined;
  return reply((db) => ({ runs: listRuns(db, { project }), total: totalMetric(db, project) }));
}
