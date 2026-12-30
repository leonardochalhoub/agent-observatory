import { PERIODOS } from "@/server/dashboard";
import { intervaloDoPedido } from "@/server/factories";
import { comparacaoDaTarefa, comparacaoTempo, type ComparacoesDeTempo, type FiltroComparacaoTempo } from "@/server/metrics";
import { lerRecorte } from "@/server/recorte";
import { replyComparacao } from "@/server/contas-tarefas";
import { badRequest, replyDaComparacao, runId } from "@/server/runtime";

/**
 * Compara o tempo da tarefa pedida com o das outras no período (seis meses, se não vier). Sem factory=, compara com as tarefas da mesma factory dela (sem factory, com todas); com factory=, com as da factory pedida.
 * No recorte padrão sai da conta geral guardada, com a hora dela. Parâmetro inválido dá 400.
 */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const tarefa = runId(params.get("tarefa"));
  const recorte = lerRecorte({ factory: params.get("factory") });
  if (tarefa === null || recorte === null) return badRequest();

  const factory = recorte?.tipo === "factory" ? recorte.id : null;
  const raw = params.get("periodo") ?? "6meses";
  let filtro: FiltroComparacaoTempo;
  if (raw === "intervalo") {
    const intervalo = intervaloDoPedido(params);
    if (!intervalo) return badRequest();
    filtro = { periodo: raw, factory, intervalo };
  } else {
    const periodo = PERIODOS.find((p) => p === raw);
    if (!periodo) return badRequest();
    filtro = { periodo, factory };
  }
  /** A conta só desta tarefa e deste filtro. */
  const sob = () => replyComparacao((db) => ({ comparacao: comparacaoTempo(db, tarefa, filtro) }), request);
  if (filtro.factory !== null || filtro.periodo !== "6meses") return sob();
  return replyDaComparacao((corpo) => ({ comparacao: comparacaoDaTarefa(JSON.parse(corpo) as ComparacoesDeTempo, tarefa) }), sob);
}
