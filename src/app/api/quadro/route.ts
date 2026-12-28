import { intervaloDoPedido } from "@/server/factories";
import { PERIODOS } from "@/server/dashboard";
import { quadro } from "@/server/quadro";
import { badRequest, now, reply } from "@/server/runtime";

/** Sem `periodo`, a semana. `periodo=intervalo` pede `from` e `to` (as mesmas regras de /api/factories); outro valor é 400. */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const raw = q.get("periodo") ?? "semana";
  if (raw === "intervalo") {
    const custom = intervaloDoPedido(q);
    if (custom === null) return badRequest();
    return reply((db) => quadro(db, "intervalo", now(), custom), request);
  }
  const periodo = PERIODOS.find((p) => p === raw);
  if (!periodo) return badRequest();
  return reply((db) => quadro(db, periodo, now()), request);
}
