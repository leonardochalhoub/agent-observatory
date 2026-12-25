import { leHistorico } from "@/server/vigia-historico";

export const dynamic = "force-dynamic";

/** O que o Vigia fez. A falha não leva o caminho da pasta. */
export function GET(_request: Request) {
  try {
    return Response.json(leHistorico());
  } catch {
    return Response.json({ erro: "não foi possível ler o histórico" }, { status: 500 });
  }
}
