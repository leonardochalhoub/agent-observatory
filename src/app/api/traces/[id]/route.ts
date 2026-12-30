import { runtime, runId } from "@/server/runtime";
import { traceDetail } from "@/server/traces";

// 404 com a forma da tela de trace (`nao_encontrado`); `reply` daria `erro` e não serve aqui
/** Resposta 404 `nao_encontrado`. */
const naoEncontrado = () => Response.json({ error: "nao_encontrado" }, { status: 404 });

/** Devolve o detalhe de um trace; 404 se o id não serve ou não existe, 500 em falha. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = runId((await params).id);
  if (id === null || id < 1) return naoEncontrado();
  try {
    const detalhe = traceDetail(runtime().db, id);
    return detalhe ? Response.json(detalhe) : naoEncontrado();
  } catch {
    // mesmo texto de `reply`: erro nunca leva mensagem, que pode citar caminho ou conteúdo
    return Response.json({ erro: "falha interna" }, { status: 500 });
  }
}
