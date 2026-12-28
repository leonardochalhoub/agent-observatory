import { chamadasRecentes, lerFiltro } from "@/server/gastos";
import { badRequest, now, reply } from "@/server/runtime";

/** As últimas chamadas de uma fatia, até o corte. Parâmetro fora da regra: 400, sem tocar no banco. */
export function GET(request: Request) {
  const filtro = lerFiltro(new URL(request.url));
  if (filtro === null) return badRequest();
  return reply((db) => chamadasRecentes(db, now(), filtro));
}
