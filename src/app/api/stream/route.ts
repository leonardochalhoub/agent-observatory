// SSE: só avisa o que mudou; o cliente busca de novo pelas rotas normais (um único caminho de redação).
import { leituraParada } from "@/server/fontes";
import { runtime } from "@/server/runtime";

export function GET(request: Request) {
  const { db, listeners } = runtime();
  const encoder = new TextEncoder();
  let stop = () => {};
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (text: string) => controller.enqueue(encoder.encode(text));
      // sem execução (mudança só do Orca) o evento sai sem `runIds`: o cliente avisa todas as telas
      const listener = (runIds: number[]) => {
        const ts = new Date().toISOString();
        send(`event: change\ndata: ${JSON.stringify(runIds.length ? { ts, runIds } : { ts })}\n\n`);
      };
      // comentário SSE não chega ao JavaScript do navegador: o heartbeat é um evento `vivo`, que diz também se a leitura parou
      const vivo = (parada: string | null) => send(`event: vivo\ndata: ${parada === null ? 1 : JSON.stringify({ parada })}\n\n`);
      const beat = setInterval(() => vivo(leituraParada(db, new Date())), 15_000);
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
    cancel: () => stop(),
  });
  // no-transform: sem compressão, que seguraria os eventos
  return new Response(body, { headers: { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform" } });
}
