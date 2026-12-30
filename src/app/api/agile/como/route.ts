import { Worker } from "node:worker_threads";
import { periodRange } from "@/lib/period";
import { lerComo } from "@/server/agile/como";
import type { Indicadores, Recorte } from "@/server/agile/indicadores";
import { lerRecorte, lerTrecho } from "@/server/recorte";
import { badRequest, now, runtime } from "@/server/runtime";

export const dynamic = "force-dynamic";

/**
 * Sem `indicadores=1`, a consulta é ignorada: lê só o arquivo da medida; sempre 200, o motivo vai no corpo (`estado`, `motivo`).
 * Com `indicadores=1[&periodo=&from=&to=&factory=]`, o mesmo corpo mais `indicadores` (sem `periodo`, o mês), com a hora dos casos em `x-dados-de`.
 */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  if (params.get("indicadores") !== "1") return Response.json(lerComo(), { status: 200 });
  const trecho = lerTrecho(params, now());
  const alvo = lerRecorte({ factory: params.get("factory") });
  if (trecho === null || alvo === null) return badRequest();
  const recorte: Recorte = { trecho: trecho ?? periodRange("mes", now()), factory: alvo?.tipo === "factory" ? alvo.id : undefined };
  return pede(recorte).then(
    ({ indicadores, lidoEm }) => Response.json({ ...lerComo(), indicadores }, { headers: { "x-dados-de": new Date(lidoEm).toISOString() } }),
    // sem a mensagem do erro: pode citar caminho ou conteúdo
    () => Response.json({ erro: "falha interna" }, { status: 500 }),
  );
}

interface Feita {
  id: number;
  lidoEm: number;
  indicadores: Indicadores;
}

// A linha só desta rota: nasce no primeiro pedido com indicadores e guarda os casos; a linha principal não faz a conta.
const aguardam = new Map<number, { ok: (f: Feita) => void; falha: (e: Error) => void }>();
let linha: Worker | undefined;
let seq = 0;

/**
 * Abre a linha à parte com o banco de `OBS_DB` e a configuração em uso, e entrega cada resposta a quem a pediu, pelo `id`.
 * A linha não segura o processo aberto (`unref`).
 */
function criaLinha(): Worker {
  const workerData = { dbPath: process.env.OBS_DB || "data/obs.db", config: runtime().config };
  const worker = new Worker(new URL("../../../../server/indicadores-worker.ts", import.meta.url), { workerData });
  worker.unref();
  worker.on("message", (feita: Feita) => {
    aguardam.get(feita.id)?.ok(feita);
    aguardam.delete(feita.id);
  });
  let caiu = false;
  /**
   * A linha saiu: reprova todos os pedidos pendentes e deixa o próximo abrir outra.
   * Roda uma vez só, porque `error` e `exit` chegam para a mesma queda e a segunda chamada reprovaria pedidos da linha nova.
   */
  const cai = () => {
    if (caiu) return;
    caiu = true;
    console.error("linha dos indicadores saiu");
    if (linha === worker) linha = undefined;
    for (const quem of aguardam.values()) quem.falha(new Error("linha dos indicadores saiu"));
    aguardam.clear();
  };
  worker.on("error", cai);
  worker.on("exit", cai);
  return worker;
}

/** Manda o recorte à linha, abrindo-a se não houver. A promessa reprova se a linha sair antes de responder. */
function pede(recorte: Recorte): Promise<Feita> {
  return new Promise((ok, falha) => {
    const worker = (linha ??= criaLinha());
    const id = ++seq;
    aguardam.set(id, { ok, falha });
    worker.postMessage({ id, recorte });
  });
}
