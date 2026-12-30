import { factories, intervaloDoPedido, lerDeclaracao, PERIODOS, type Periodo } from "@/server/factories";
import { badRequest, now, reply } from "@/server/runtime";

/** Diz se o texto é um dos períodos que a lista de factories aceita. */
const ehPeriodo = (v: string): v is Periodo => (PERIODOS as readonly string[]).includes(v);

/** `periodo=intervalo` pede `from` e `to` (dias que existem, `from` não depois de `to`); sem eles, 400. */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  // sem período, a semana (Periodo factories-desempenho, B-2)
  const periodo = q.get("periodo") || "semana";
  if (periodo === "intervalo") {
    const custom = intervaloDoPedido(q);
    if (custom === null) return badRequest();
    return reply((db) => factories(db, "intervalo", now(), lerDeclaracao(), custom), request);
  }
  if (!ehPeriodo(periodo)) return badRequest();
  return reply((db) => factories(db, periodo, now(), lerDeclaracao()), request);
}
