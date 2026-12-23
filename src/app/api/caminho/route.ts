import { caminho, lerRecorte } from "@/server/recorte";
import { badRequest, now, reply } from "@/server/runtime";

/** F26: o caminho até um trace, uma execução, uma tarefa ou uma factory. Alvo que o banco não conhece: caminho vazio, sem erro. */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const alvo = lerRecorte({ trace: params.get("trace"), run: params.get("run"), tarefa: params.get("tarefa"), factory: params.get("factory") });
  if (alvo === undefined || alvo === null) return badRequest();
  return reply((db) => caminho(db, alvo, now()) ?? { passos: [], abas: null }, request);
}
