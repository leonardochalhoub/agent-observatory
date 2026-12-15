import { runTree } from "@/server/metrics";
import { badRequest, reply, runId } from "@/server/runtime";
import { runSpans } from "@/server/spans";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = runId((await params).id);
  if (id === null) return badRequest();
  return reply((db) => {
    if (!db.raw.prepare("SELECT 1 FROM run WHERE id = ?").get(id)) return undefined;
    const tree = runTree(db, id);
    return { spans: runSpans(db, id, tree), total: tree.total, runs: tree.totalRuns };
  });
}
