import { PERIODOS } from "@/server/dashboard";
import { intervaloDoPedido } from "@/server/factories";
import { fluxo } from "@/server/fluxo";
import { lerRecorte } from "@/server/recorte";
import { badRequest, now, reply } from "@/server/runtime";

/** Sem `periodo`, a semana; `intervalo` pede `from` e `to`. `factory` é o id de uma factory (ou `sem-factory`). */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const recorte = lerRecorte({ factory: q.get("factory") });
  if (recorte === null) return badRequest();
  const factory = recorte?.tipo === "factory" ? recorte.id : null;
  const raw = q.get("periodo") ?? "semana";
  if (raw === "intervalo") {
    const custom = intervaloDoPedido(q);
    if (custom === null) return badRequest();
    return reply((db) => fluxo(db, "intervalo", now(), { factory, custom }), request);
  }
  const periodo = PERIODOS.find((p) => p === raw);
  if (!periodo) return badRequest();
  return reply((db) => fluxo(db, periodo, now(), { factory }), request);
}
