import { reply } from "@/server/runtime";
import { siglas } from "@/server/sigla";

export const dynamic = "force-dynamic";

/** A chave (sigla e número) de cada tarefa. Sem a `Request` na chamada de `reply`: a conta roda aqui. */
export function GET(): Response {
  return reply((db) => siglas(db)) as Response;
}
