import { badRequest, reply, runId } from "@/server/runtime";
import { runSpans } from "@/server/spans";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = runId((await params).id);
  if (id === null) return badRequest();
  return reply((db) => (db.raw.prepare("SELECT 1 FROM run WHERE id = ?").get(id) ? { spans: runSpans(db, id) } : undefined));
}
