import { resumoDasConversas } from "@/server/agile/conversas";
import { leitura } from "@/server/fontes";
import { clock } from "@/server/metrics";
import { reply, runtime } from "@/server/runtime";

/** Estado da leitura das fontes e resumo das conversas guardadas; com o pedido, pode responder com a última conta pronta. */
export function GET(request?: Request) {
  const agora = new Date(clock());
  return reply((db) => ({ conversas: resumoDasConversas(db), leitura: leitura(db, runtime().config, agora) }), request);
}
