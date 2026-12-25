import { PERIODOS } from "@/server/dashboard";
import { intervaloDoPedido } from "@/server/factories";
import { desempenho } from "@/server/desempenho";
import { lerRecorte } from "@/server/recorte";
import { badRequest, now, reply } from "@/server/runtime";

/** Sem `periodo`, a semana; `periodo=intervalo` pede `from` e `to` (mesma regra de /api/factories); `factory` é opcional. Qualquer outro valor é 400. */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const raw = params.get("periodo") ?? "semana";
  const recorte = lerRecorte({ factory: params.get("factory") });
  if (recorte === null) return badRequest();
  const factory = recorte?.tipo === "factory" ? recorte.id : null;
  if (raw === "intervalo") {
    const intervalo = intervaloDoPedido(params);
    if (intervalo === null) return badRequest();
    return reply((db) => desempenho(db, { periodo: "intervalo", factory, intervalo }, now()), request);
  }
  const periodo = PERIODOS.find((p) => p === raw);
  if (!periodo) return badRequest();
  return reply((db) => desempenho(db, { periodo, factory }, now()), request);
}
