// Faixa: as listas por factory e quem trabalha agora. Sem parâmetros; só lê o banco.
import { faixa } from "@/server/faixa";
import { now, reply } from "@/server/runtime";

/** Devolve as listas por factory e quem trabalha agora; a resposta pode ser a última conta pronta. */
export function GET(request: Request) {
  return reply((db) => faixa(db, now()), request);
}
