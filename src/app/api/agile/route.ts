import { arvore, paraPaginaDaTarefa } from "@/server/agile/arvore";
import { badRequest, reply } from "@/server/runtime";

const DIGITOS = /^\d{1,15}$/;

/**
 * Sem parâmetro, a árvore inteira, com o nosso ponto. Com `?tarefa=<n>`, a página da tarefa: sem o valor do dono, sem o nosso (D8).
 * Outro valor na consulta é 400, antes de ler o banco.
 */
export function GET(request: Request) {
  const tarefa = new URL(request.url).searchParams.get("tarefa");
  if (tarefa === null) return reply((db) => arvore(db), request);
  if (!DIGITOS.test(tarefa)) return badRequest();
  return reply((db) => paraPaginaDaTarefa(arvore(db)), request);
}
