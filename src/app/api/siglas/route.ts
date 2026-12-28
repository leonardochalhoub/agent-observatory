import { reply } from "@/server/runtime";
import { siglas } from "@/server/sigla";

export const dynamic = "force-dynamic";

/** A chave (sigla e número) de cada tarefa. A `Request` vai para `reply`: a conta roda na linha à parte. */
export function GET(request: Request) {
  return reply((db) => siglas(db), request);
}
