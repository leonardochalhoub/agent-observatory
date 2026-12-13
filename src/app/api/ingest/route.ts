import { ingestStatus } from "@/server/metrics";
import { reply } from "@/server/runtime";

export function GET() {
  return reply(ingestStatus);
}
