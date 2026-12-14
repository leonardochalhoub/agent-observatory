// SSE: só avisa o que mudou; o cliente busca de novo pelas rotas normais (um único caminho de redação).
import { runtime } from "@/server/runtime";

export function GET(request: Request) {
  const { listeners } = runtime();
  const encoder = new TextEncoder();
  let stop = () => {};
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (text: string) => controller.enqueue(encoder.encode(text));
      const listener = (runIds: number[]) => send(`event: change\ndata: ${JSON.stringify({ ts: new Date().toISOString(), runIds })}\n\n`);
      // comentário SSE não chega ao JavaScript do navegador: o heartbeat é um evento `vivo`
      const beat = setInterval(() => send("event: vivo\ndata: 1\n\n"), 15_000);
      stop = () => {
        clearInterval(beat);
        listeners.delete(listener);
      };
      send(": ok\n\n");
      listeners.add(listener);
      request.signal.addEventListener("abort", stop);
    },
    cancel: () => stop(),
  });
  // no-transform: sem compressão, que seguraria os eventos
  return new Response(body, { headers: { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform" } });
}
