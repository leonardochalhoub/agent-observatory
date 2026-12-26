import { lerDeclaracao } from "@/server/factories";
import { lePedido, lista } from "@/server/lista";
import { badRequest, now, reply } from "@/server/runtime";

/**
 * A lista que um cartão do Dashboard abre. `tipo` é obrigatório; sem `periodo`, a semana. Tipo, parte, período ou factory
 * que não existem dão 400, na linha principal, sem conta. A `Request` vai para `reply`: a conta roda na linha à parte.
 */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const pedido = lePedido(q, lerDeclaracao().declaradas.map((d) => d.id));
  if (pedido === null) return badRequest();
  return reply((db) => lista(db, pedido, now()), request);
}
