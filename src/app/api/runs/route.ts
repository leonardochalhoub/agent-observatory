import { lePeriodo, periodRange } from "@/lib/period";
import { donasDe, intervaloDoPedido } from "@/server/factories";
import { listRuns, metricOfRuns, totalMetric } from "@/server/metrics";
import { lerRecorte, sessoesDe } from "@/server/recorte";
import { badRequest, now, reply, runId } from "@/server/runtime";

/** Lista as execuções, com filtro por projeto, tarefa ou factory. Sem `limit`, devolve a lista inteira e o total dela; com `limit` (1 a 500), uma página, com busca e período. Parâmetro inválido dá 400. */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const project = params.get("project") || undefined;
  // recorte: Tarefa (só dígitos) ou Factory (id válido); malformado é 400, com e sem limit (F26)
  const recorte = lerRecorte({ tarefa: params.get("tarefa"), factory: params.get("factory") });
  if (recorte === null) return badRequest();
  const limit = params.get("limit");
  // sem limit: a lista inteira, como antes (RunTabs, grafo, linha do tempo e FinOps procuram execuções por id)
  if (limit === null)
    return reply((db) => {
      const dentro = recorte === undefined ? undefined : sessoesDe(db, recorte);
      const runs = listRuns(db, { project, dentro });
      // com recorte, o total é o das execuções listadas (o alcance delas, cada uma uma vez); sem ele, o do projeto como antes
      return { runs, total: dentro === undefined ? totalMetric(db, project) : metricOfRuns(db, [...new Set(runs.flatMap((r) => r.runIds))]) };
    }, request);
  if (!/^\d{1,3}$/.test(limit) || Number(limit) < 1 || Number(limit) > 500) return badRequest();
  // período da lista (o atalho do cartão de factory leva `periodo=`): intervalo pede from e to; desconhecido é 400; sem ele, a lista inteira
  const pedido = params.get("periodo");
  let trecho: { from: Date; to: Date } | undefined;
  if (pedido === "intervalo") {
    const dias = intervaloDoPedido(params);
    if (dias === null) return badRequest();
    trecho = periodRange("intervalo", now(), dias);
  } else if (pedido !== null) {
    const periodo = lePeriodo(pedido);
    if (periodo === null) return badRequest();
    trecho = periodRange(periodo, now());
  }
  const q = params.get("q") ?? "";
  // id malformado vira -1: não casa nenhuma execução (a tela diz "não encontrada", como antes)
  const raw = params.get("id");
  const id = raw === null ? undefined : (runId(raw) ?? -1);
  return reply((db) => {
    // sem factory escolhida, a lista leva quantas linhas cada uma tem; a busca de uma execução (`id`) não é a lista e não lê a base
    const porFactory = params.get("factory") === null && raw === null ? donasDe(db) : undefined;
    return listRuns(db, { project, dentro: recorte === undefined ? undefined : sessoesDe(db, recorte), page: { limit: Number(limit), q: q.slice(0, 200), workers: params.get("workers") === "1", id, trecho, porFactory } });
  }, raw === null ? request : undefined);
}
