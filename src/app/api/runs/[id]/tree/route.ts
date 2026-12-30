import { runTree } from "@/server/metrics";
import { badRequest, reply, runId } from "@/server/runtime";

/** Árvore da execução, calculada na linha das leves da página: nós, ligações, grupos e totais; 400 para id inválido, 404 se não existe. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = runId((await params).id);
  if (id === null) return badRequest();
  return reply((db) => (db.raw.prepare("SELECT 1 FROM run WHERE id = ?").get(id) ? runTree(db, id) : undefined), request);
}
