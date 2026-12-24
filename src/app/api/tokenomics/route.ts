import { reply } from "@/server/runtime";
import { montaContas } from "@/server/tokenomics";

/** Aba Tokenomics: os números de 12/12/2026 até hoje, sem parâmetro (a aba filtra). */
export function GET(request: Request) {
  // relógio real, como o contrato manda: a janela vai até hoje
  return reply((db) => montaContas(db, new Date()), request);
}
