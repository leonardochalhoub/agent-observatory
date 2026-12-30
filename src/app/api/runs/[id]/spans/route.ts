import { badRequest, reply, runId } from "@/server/runtime";
import { passos } from "@/server/spans";

/** Passos da execução e os totais deles; 400 para id inválido, 404 se a execução não existe. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = runId((await params).id);
  if (id === null) return badRequest();
  return reply((db) => {
    if (!db.raw.prepare("SELECT 1 FROM run WHERE id = ?").get(id)) return undefined;
    return passos(db, id);
  });
}
