import { resumoDasConversas } from "@/server/agile/conversas";
import { ingestStatus } from "@/server/metrics";
import { reply } from "@/server/runtime";

export function GET() {
  return reply((db) => ({ ...ingestStatus(db), conversas: resumoDasConversas(db) }));
}
