import { composicaoDaTarefa } from "@/server/composicao";
import { clock } from "@/server/metrics";
import { badRequest, reply } from "@/server/runtime";

/** Tarefa 413: a composição do tempo e do custo de uma tarefa; 404 para tarefa desconhecida, 400 para `n` que não são dígitos. */
export async function GET(request: Request, { params }: { params: Promise<{ n: string }> }) {
  const n = (await params).n;
  if (!/^\d{1,15}$/.test(n)) return badRequest();
  // a `Request` vai junto: a conta roda na linha à parte e a resposta é guardada
  return reply((db) => composicaoDaTarefa(db, Number(n), clock()) ?? undefined, request);
}
