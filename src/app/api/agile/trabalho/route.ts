import { trabalho } from "@/server/agile/trabalho";
import { reply } from "@/server/runtime";

/** Sem parâmetro. Qualquer valor na consulta é ignorado. */
export function GET(request: Request) {
  return reply((db) => trabalho(db), request);
}
