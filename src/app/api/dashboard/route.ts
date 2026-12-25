import { PERIODOS, dashboard } from "@/server/dashboard";
import { donasDe, intervaloDoPedido, lerDeclaracao } from "@/server/factories";
import { badRequest, now, reply } from "@/server/runtime";

/** Sem `periodo`, a semana. `periodo=intervalo` pede `from` e `to` (as mesmas regras de /api/factories); outro valor é 400. */
export function GET(request: Request): Response {
  const q = new URL(request.url).searchParams;
  const raw = q.get("periodo") ?? "semana";
  if (raw === "intervalo") {
    const custom = intervaloDoPedido(q);
    if (custom === null) return badRequest();
    return reply((db) => dashboard(db, "intervalo", now(), lerDeclaracao(), donasDe(db).dona, custom), request) as Response;
  }
  const periodo = PERIODOS.find((p) => p === raw);
  if (!periodo) return badRequest();
  // o tipo declarado é mais estreito que o real: com respostas prontas, `reply` devolve uma promessa. Quem chama a rota
  // (o Next e `respostas-worker`) espera com `await`; o teste da folha lê o retorno como `Response`
  return reply((db) => dashboard(db, periodo, now(), lerDeclaracao(), donasDe(db).dona), request) as Response;
}
