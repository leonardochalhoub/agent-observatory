import { atendeGravacao, gravaRevisao, numeroDeTarefa } from "@/server/painel-arquivo";
import { avisaGravacao } from "@/server/runtime";

/** `{"tarefa": n, "posta": b}`: tira do quadro para a Revisão (`true`) ou devolve (`false`). */
export function POST(request: Request) {
  return atendeGravacao(
    request,
    ({ tarefa, posta }) => (numeroDeTarefa(tarefa) && typeof posta === "boolean" ? () => gravaRevisao(tarefa, posta) : null),
    avisaGravacao,
  );
}
