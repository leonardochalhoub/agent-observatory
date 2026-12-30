import { runtime, runId } from "@/server/runtime";
import { passosDoTrace } from "@/server/trace-passos";

/** Resposta 404 `nao_encontrado`. */
const naoEncontrado = () => Response.json({ error: "nao_encontrado" }, { status: 404 });

/** Devolve o trace contado em passos; 404 se o id não serve ou não existe, 500 em falha. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = runId((await params).id);
  if (id === null || id < 1) return naoEncontrado();
  try {
    const passos = passosDoTrace(runtime().db, id);
    return passos ? Response.json(passos) : naoEncontrado();
  } catch {
    // erro nunca leva mensagem, que pode citar caminho ou conteúdo
    return Response.json({ erro: "falha interna" }, { status: 500 });
  }
}
