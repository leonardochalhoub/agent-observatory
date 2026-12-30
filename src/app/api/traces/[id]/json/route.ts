import { runtime, runId } from "@/server/runtime";
import { passosCompletos } from "@/server/trace-passos";
import { traceDetail } from "@/server/traces";

/** Resposta 404 `nao_encontrado`. */
const naoEncontrado = () => Response.json({ error: "nao_encontrado" }, { status: 404 });

/** No arquivo, o marcador do painel vira texto para quem lê fora dele. */
const json = (valor: unknown) => JSON.stringify(valor, (_, v) => (typeof v === "string" ? v.replace(/\[REDIGIDO:[a-z]+\]/g, "[segredo removido]") : v));

/** Baixa o trace em JSON (inteiro, ou só o `?passo=`), em partes; 404 se o trace ou o passo não existe, 500 em falha. */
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

    /** Gera os pedaços de texto que, juntos, formam o JSON do download. */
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
      /** Põe o próximo pedaço no corpo, ou o fecha quando acabam. */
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
