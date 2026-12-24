import { runtime, runId } from "@/server/runtime";
import { passosCompletos } from "@/server/trace-passos";
import { traceDetail } from "@/server/traces";

const naoEncontrado = () => Response.json({ error: "nao_encontrado" }, { status: 404 });

/** No arquivo, o marcador do painel vira texto para quem lê fora dele. */
const json = (valor: unknown) => JSON.stringify(valor, (_, v) => (typeof v === "string" ? v.replace(/\[REDIGIDO:[a-z]+\]/g, "[segredo removido]") : v));

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = runId((await params).id);
  if (id === null || id < 1) return naoEncontrado();
  try {
    const db = runtime().db;
    const trace = traceDetail(db, id);
    const completos = trace && passosCompletos(db, id);
    if (!completos) return naoEncontrado();

    function* partes() {
      yield `{"trace":${json(trace)},"contexto":${json(completos!.contexto)},"passos":[`;
      let virgula = "";
      for (const passo of completos!.passos) {
        yield virgula + json(passo);
        virgula = ",";
      }
      yield "]}";
    }
    const resto = partes();
    const texto = new TextEncoder();
    const corpo = new ReadableStream<Uint8Array>({
      pull(envio) {
        const { value, done } = resto.next();
        if (done) envio.close();
        else envio.enqueue(texto.encode(value));
      },
    });
    return new Response(corpo, { headers: { "content-type": "application/json", "content-disposition": `attachment; filename="trace-${id}.json"` } });
  } catch {
    // erro nunca leva mensagem, que pode citar caminho ou conteúdo
    return Response.json({ erro: "falha interna" }, { status: 500 });
  }
}
