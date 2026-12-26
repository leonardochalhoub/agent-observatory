import { lerDeclaracao } from "@/server/factories";
import { lePedido, lista } from "@/server/lista";
import { badRequest, now, reply } from "@/server/runtime";

/**
 * A lista que um cartão do Dashboard abre. `tipo` é obrigatório; sem `periodo`, a semana. Tipo, parte, período ou factory
 * que não existem dão 400. Sem a `Request` na chamada de `reply`: a linha à parte não conhece esta rota, e a conta roda aqui.
 */
export function GET(request: Request): Response {
  const q = new URL(request.url).searchParams;
  const pedido = lePedido(q, lerDeclaracao().declaradas.map((d) => d.id));
  if (pedido === null) return badRequest();
  return reply((db) => lista(db, pedido, now())) as Response;
}
