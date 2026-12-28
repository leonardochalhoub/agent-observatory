import { CHAVES_DE_PERIODO } from "@/lib/period";
import { intervaloDoPedido } from "@/server/factories";
import { leHistorico } from "@/server/vigia-historico";
import { badRequest, now } from "@/server/runtime";

export const dynamic = "force-dynamic";

/** Sem período, a semana. Um intervalo personalizado exige `from` e `to` válidos. */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const pedido = q.get("periodo") ?? "semana";
  const periodo = CHAVES_DE_PERIODO.find((chave) => chave === pedido);
  if (!periodo) return badRequest();
  const intervalo = periodo === "intervalo" ? intervaloDoPedido(q) : undefined;
  if (periodo === "intervalo" && intervalo === null) return badRequest();
  try {
    return Response.json(leHistorico(undefined, { periodo, agora: now(), ...(intervalo ? { intervalo } : {}) }));
  } catch {
    return Response.json({ erro: "não foi possível ler o histórico" }, { status: 500 });
  }
}
