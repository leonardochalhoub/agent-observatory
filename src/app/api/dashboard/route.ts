import { PERIODOS, dashboard } from "@/server/dashboard";
import { donasDe, lerDeclaracao } from "@/server/factories";
import { badRequest, now, reply } from "@/server/runtime";

/** Sem `periodo`, a semana. Qualquer outro valor, inclusive `intervalo`, é 400. */
export function GET(request: Request): Response {
  const raw = new URL(request.url).searchParams.get("periodo") ?? "semana";
  const periodo = PERIODOS.find((p) => p === raw);
  if (!periodo) return badRequest();
  // o tipo declarado é mais estreito que o real: com respostas prontas, `reply` devolve uma promessa. Quem chama a rota
  // (o Next e `respostas-worker`) espera com `await`; o teste da folha lê o retorno como `Response`
  return reply((db) => dashboard(db, periodo, now(), lerDeclaracao(), donasDe(db).dona), request) as Response;
}
