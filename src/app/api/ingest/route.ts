import { resumoDasConversas } from "@/server/agile/conversas";
import { leitura } from "@/server/fontes";
import { clock, ingestStatus } from "@/server/metrics";
import { reply, runtime } from "@/server/runtime";

export function GET() {
  const agora = new Date(clock());
  return reply((db) => ({ ...ingestStatus(db, agora), conversas: resumoDasConversas(db), leitura: leitura(db, runtime().config, agora) }));
}
