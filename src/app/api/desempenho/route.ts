import { PERIODOS } from "@/server/dashboard";
import { desempenho } from "@/server/desempenho";
import { lerRecorte } from "@/server/recorte";
import { badRequest, now, reply } from "@/server/runtime";

/** Sem `periodo`, a semana; `factory` é opcional. Qualquer outro valor é 400. */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const raw = params.get("periodo") ?? "semana";
  const periodo = PERIODOS.find((p) => p === raw);
  const recorte = lerRecorte({ factory: params.get("factory") });
  if (!periodo || recorte === null) return badRequest();
  const factory = recorte?.tipo === "factory" ? recorte.id : null;
  return reply((db) => desempenho(db, { periodo, factory }, now()), request);
}
