import { badRequest, reply, runId } from "@/server/runtime";
import { spanDetail } from "@/server/spans";

/** Entrada e saída redigidas de um passo da árvore da execução; 400 para id inválido, 404 se o passo não está nela. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; passo: string }> }) {
  const { id: raw, passo } = await params;
  const id = runId(raw);
  if (id === null) return badRequest();
  return reply((db) => spanDetail(db, id, passo));
}
