import { provenance } from "@/server/metrics";
import { badRequest, reply, runId } from "@/server/runtime";

export function GET(request: Request) {
  const id = runId(new URL(request.url).searchParams.get("runId"));
  if (id === null) return badRequest();
  return reply((db) => ({ items: provenance(db, { runId: id }) }));
}
