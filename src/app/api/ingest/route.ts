import { resumoDasConversas } from "@/server/agile/conversas";
import { leitura } from "@/server/fontes";
import { clock } from "@/server/metrics";
import { reply, runtime } from "@/server/runtime";

export function GET(request?: Request) {
  const agora = new Date(clock());
  return reply((db) => ({ conversas: resumoDasConversas(db), leitura: leitura(db, runtime().config, agora) }), request);
}
