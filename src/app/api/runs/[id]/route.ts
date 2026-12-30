import { runDetail } from "@/server/metrics";
import { badRequest, reply, runId } from "@/server/runtime";

/** Detalhe de uma execução: resumo, eventos, decisões e consumo por modelo; 400 para id inválido, 404 se não existe. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = runId((await params).id);
  if (id === null) return badRequest();
  return reply((db) => (db.raw.prepare("SELECT 1 FROM run WHERE id = ?").get(id) ? runDetail(db, id) : undefined));
}
