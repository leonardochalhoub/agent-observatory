import { PERIODOS } from "@/server/dashboard";
import { quadro } from "@/server/quadro";
import { badRequest, now, reply } from "@/server/runtime";

/** Sem `periodo`, a semana. Qualquer outro valor, inclusive `intervalo`, é 400. */
export function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("periodo") ?? "semana";
  const periodo = PERIODOS.find((p) => p === raw);
  if (!periodo) return badRequest();
  return reply((db) => quadro(db, periodo, now()), request);
}
