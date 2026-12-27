import { caminho, lerRecorte, lerTrecho } from "@/server/recorte";
import { badRequest, now, reply } from "@/server/runtime";

/**
 * F26: o caminho até um trace, uma execução, uma tarefa ou uma factory. Alvo que o banco não conhece: caminho vazio, sem erro.
 * `periodo=` (o da lista de Execuções) conta a aba de Execuções no mesmo recorte; sem ele, a conta é a histórica.
 */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const alvo = lerRecorte({ trace: params.get("trace"), run: params.get("run"), tarefa: params.get("tarefa"), factory: params.get("factory") });
  if (alvo === undefined || alvo === null) return badRequest();
  const agora = now();
  const trecho = lerTrecho(params, agora);
  if (trecho === null) return badRequest();
  return reply((db) => caminho(db, alvo, agora, trecho) ?? { passos: [], abas: null }, request);
}
