import { factories, lerDeclaracao, PERIODOS, type Periodo } from "@/server/factories";
import { badRequest, now, reply } from "@/server/runtime";

const ehPeriodo = (v: string): v is Periodo => (PERIODOS as readonly string[]).includes(v);

export function GET(request: Request) {
  const periodo = new URL(request.url).searchParams.get("periodo") || "mes";
  if (!ehPeriodo(periodo)) return badRequest();
  return reply((db) => factories(db, periodo, now(), lerDeclaracao()), request);
}
