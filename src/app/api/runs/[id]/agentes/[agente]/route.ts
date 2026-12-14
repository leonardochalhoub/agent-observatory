import { agentDetail } from "@/server/detail";
import { badRequest, reply, runId } from "@/server/runtime";

export async function GET(_: Request, { params }: { params: Promise<{ id: string; agente: string }> }) {
  const { id: rawId, agente: rawAgente } = await params;
  const id = runId(rawId);
  const agente = runId(rawAgente);
  if (id === null || agente === null) return badRequest();
  return reply((db) => agentDetail(db, id, agente));
}
