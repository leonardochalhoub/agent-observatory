import { lerComo } from "@/server/agile/como";

export const dynamic = "force-dynamic";

/** Sem parâmetro: a consulta é ignorada. Lê só o arquivo da medida; sempre 200, o motivo vai no corpo (`estado`, `motivo`). */
export function GET(_request: Request) {
  return Response.json(lerComo(), { status: 200 });
}
