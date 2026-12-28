import { runtime, runId } from "@/server/runtime";
import { passosCompletos } from "@/server/trace-passos";
import { traceDetail } from "@/server/traces";

const naoEncontrado = () => Response.json({ error: "nao_encontrado" }, { status: 404 });

/** No arquivo, o marcador do painel vira texto para quem lê fora dele. */
const json = (valor: unknown) => JSON.stringify(valor, (_, v) => (typeof v === "string" ? v.replace(/\[REDIGIDO:[a-z]+\]/g, "[segredo removido]") : v));

export async function GET(pedido: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = runId((await params).id);
  if (id === null || id < 1) return naoEncontrado();
  try {
    const db = runtime().db;
    const trace = traceDetail(db, id);
    const completos = trace && passosCompletos(db, id);
    if (!completos) return naoEncontrado();
    // `?passo=<id>`: o mesmo formato, só com aquele passo
    const passo = new URL(pedido.url).searchParams.get("passo");
    let passos: Iterable<unknown> = completos.passos;
    if (passo !== null) {
      let achado: unknown;
      for (const p of completos.passos)
        if (p.id === passo) {
          achado = p;
          break;
        }
      if (achado === undefined) return naoEncontrado();
      passos = [achado];
    }

    // o download integral leva o pedido e a entrega, como a tela; o de um passo sai como antes
    const cabeca = passo === null ? `"recebeu":${json(completos!.recebeu)},"entregou":${json(completos!.entregou)},` : "";

    function* partes() {
      yield `{"trace":${json(trace)},"contexto":${json(completos!.contexto)},${cabeca}"passos":[`;
      let virgula = "";
      for (const passo of passos) {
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
