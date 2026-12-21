import { badRequest, reply } from "@/server/runtime";
import { tarefaArquitetura } from "@/server/tarefas";

/** F11: a arquitetura de uma tarefa (um bloco por despacho e o total); 404 para tarefa desconhecida, 400 para `n` que não são dígitos. */
export async function GET(_: Request, { params }: { params: Promise<{ n: string }> }) {
  const n = (await params).n;
  if (!/^\d{1,15}$/.test(n)) return badRequest();
  const numero = Number(n);
  return reply((db) => tarefaArquitetura(db, numero) ?? undefined);
}
