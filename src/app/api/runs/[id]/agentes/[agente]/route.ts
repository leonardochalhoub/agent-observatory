import { agentDetail, decisoesDoAgente, tokensDoAgente } from "@/server/detail";
import { badRequest, reply, runId } from "@/server/runtime";

/** Detalhe, decisões e tokens de um agente. Recebe o número da execução e o do agente; 400 se algum não serve, 404 se o agente não está na árvore dela. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; agente: string }> }) {
  const { id: rawId, agente: rawAgente } = await params;
  const id = runId(rawId);
  const agente = runId(rawAgente);
  if (id === null || agente === null) return badRequest();
  // as três leituras usam a mesma árvore: fora dela, a primeira já devolve undefined (404)
  return reply((db) => {
    const detalhe = agentDetail(db, id, agente);
    if (!detalhe) return undefined;
    return { ...detalhe, ...decisoesDoAgente(db, id, agente), ...tokensDoAgente(db, id, agente) };
  });
}
