import { listRuns, metricOfRuns, totalMetric } from "@/server/metrics";
import { badRequest, reply, runId } from "@/server/runtime";

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const project = params.get("project") || undefined;
  // filtro Tarefa: só dígitos, senão 400 (vale com e sem limit)
  const tarefaRaw = params.get("tarefa");
  if (tarefaRaw !== null && !/^\d{1,15}$/.test(tarefaRaw)) return badRequest();
  const tarefa = tarefaRaw === null ? undefined : Number(tarefaRaw);
  const limit = params.get("limit");
  // sem limit: a lista inteira, como antes (RunTabs, grafo, linha do tempo e FinOps procuram execuções por id)
  if (limit === null)
    return reply((db) => {
      const runs = listRuns(db, { project, tarefa });
      // com Tarefa, o total é o das execuções listadas (o alcance delas, cada uma uma vez); sem ela, o do projeto como antes
      return { runs, total: tarefa === undefined ? totalMetric(db, project) : metricOfRuns(db, [...new Set(runs.flatMap((r) => r.runIds))]) };
    });
  if (!/^\d{1,3}$/.test(limit) || Number(limit) < 1 || Number(limit) > 500) return badRequest();
  const q = params.get("q") ?? "";
  // id malformado vira -1: não casa nenhuma execução (a tela diz "não encontrada", como antes)
  const raw = params.get("id");
  const id = raw === null ? undefined : (runId(raw) ?? -1);
  return reply((db) => listRuns(db, { project, tarefa, page: { limit: Number(limit), q: q.slice(0, 200), workers: params.get("workers") === "1", id } }));
}
