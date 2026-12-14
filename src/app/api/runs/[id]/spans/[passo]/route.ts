import { badRequest, reply, runId } from "@/server/runtime";
import { spanDetail } from "@/server/spans";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; passo: string }> }) {
  const { id: raw, passo } = await params;
  const id = runId(raw);
  if (id === null) return badRequest();
  return reply((db) => spanDetail(db, id, passo));
}
