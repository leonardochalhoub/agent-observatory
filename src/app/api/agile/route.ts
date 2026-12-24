import { arvore } from "@/server/agile/arvore";
import { reply } from "@/server/runtime";

/** Sem parâmetro. Qualquer valor na consulta é ignorado. */
export function GET(request: Request) {
  return reply((db) => arvore(db), request);
}
