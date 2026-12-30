// SSE: só avisa o que mudou; o cliente busca de novo pelas rotas normais (um único caminho de redação).
import { leituraParada } from "@/server/fontes";
import { runtime } from "@/server/runtime";

/** Abre o canal SSE: evento `change` quando os dados mudam e `vivo` a cada 15 s. Termina quando o cliente aborta ou cancela. */
export function GET(request: Request) {
  const { db, listeners } = runtime();
  const encoder = new TextEncoder();
  /** Desliga o batimento e tira o ouvinte; não faz nada antes de o canal começar. */
  let stop = () => {};
  const body = new ReadableStream<Uint8Array>({
    /** Liga o ouvinte de mudanças e o batimento, e manda logo o aviso se a leitura está parada. */
    start(controller) {
      /** Põe o texto, já no formato SSE, na fila do canal. */
      const send = (text: string) => controller.enqueue(encoder.encode(text));
      // sem execução (mudança só do Orca) o evento sai sem `runIds`: o cliente avisa todas as telas
      /** Manda o evento `change` com a hora e, se houver, os números das execuções que mudaram. */
      const listener = (runIds: number[]) => {
        const ts = new Date().toISOString();
        send(`event: change\ndata: ${JSON.stringify(runIds.length ? { ts, runIds } : { ts })}\n\n`);
      };
      // comentário SSE não chega ao JavaScript do navegador: o heartbeat é um evento `vivo`, que diz também se a leitura parou
      /** Manda o evento `vivo`: 1 com a leitura em dia, ou `{parada}` com a hora da última volta terminada. */
      const vivo = (parada: string | null) => send(`event: vivo\ndata: ${parada === null ? 1 : JSON.stringify({ parada })}\n\n`);
      const beat = setInterval(() => vivo(leituraParada(db, new Date())), 15_000);
      /** Para o batimento de 15 s e remove o ouvinte. */
      stop = () => {
        clearInterval(beat);
        listeners.delete(listener);
      };
      send(": ok\n\n");
      const parada = leituraParada(db, new Date());
      if (parada !== null) vivo(parada);
      listeners.add(listener);
      request.signal.addEventListener("abort", stop);
    },
    /** Cancelamento pelo leitor do corpo: desliga como no abort. */
    cancel: () => stop(),
  });
  // no-transform: sem compressão, que seguraria os eventos
  return new Response(body, { headers: { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform" } });
}
