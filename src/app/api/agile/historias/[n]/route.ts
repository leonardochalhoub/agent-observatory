import { historia } from "@/server/agile/conversas";
import { badRequest, reply } from "@/server/runtime";

/** A tarefa com a conversa inteira; 404 para número que o Orca nunca mostrou, 400 para `n` que não são dígitos. */
export async function GET(_: Request, { params }: { params: Promise<{ n: string }> }) {
  const n = (await params).n;
  if (!/^\d{1,15}$/.test(n)) return badRequest();
  const numero = Number(n);
  return reply((db) => historia(db, numero) ?? undefined);
}
