import { now, reply } from "@/server/runtime";
import { montaContas } from "@/server/tokenomics";

/** Aba Tokenomics: os números de 12/12/2026 até hoje, sem parâmetro (a aba filtra). */
export function GET(request: Request) {
  // relógio de `runtime.ts` (respeita `OBS_NOW`): a janela vai até hoje
  return reply((db) => montaContas(db, now()), request);
}
