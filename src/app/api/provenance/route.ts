import { metadadosDaLista, metadadosDoCusto } from "@/lib/provenance-metadados";
import { CHAVES_DE_PERIODO, type PeriodKey } from "@/lib/period";
import { donasDe } from "@/server/factories";
import { provenance, sources, type SourceQuery } from "@/server/metrics";
import { badRequest, now, reply, runId } from "@/server/runtime";

const PERIODS: readonly string[] = CHAVES_DE_PERIODO;

/** De onde vem um número da tela. Sem `field`, lista a procedência de uma execução; com ele, as fontes da chamada, passo, evento, decisão, execuções ou recorte do FinOps pedidos. Parâmetro inválido dá 400. */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const field = q.get("field");
  if (field === null) {
    const id = runId(q.get("runId"));
    return id === null ? badRequest() : reply((db) => ({ items: provenance(db, { runId: id }) }));
  }
  const query: SourceQuery = { field };
  const [event, decision, runs, period] = [q.get("event"), q.get("decision"), q.get("runs"), q.get("period")];
  const [call, step] = [q.get("call"), q.get("step")];
  if (call !== null) {
    const id = runId(call);
    if (id === null || (field !== "total" && field !== "usd")) return badRequest();
    query.call = id;
  } else if (step !== null) {
    if (!/^[mf][1-9]\d{0,14}$/.test(step) || field !== "duracao") return badRequest();
    query.step = step;
  } else if (event !== null || decision !== null) {
    const id = runId(event ?? decision);
    if (id === null) return badRequest();
    query[event !== null ? "event" : "decision"] = id;
  } else if (runs !== null) {
    if (!/^\d{1,15}(,\d{1,15}){0,999}$/.test(runs)) return badRequest();
    query.runs = runs.split(",").map(Number);
  } else {
    /** Parâmetro do endereço, com `undefined` quando ausente. */
    const get = (k: string) => q.get(k) ?? undefined;
    const [from, to] = [get("from"), get("to")];
    /** Aceita dia ausente ou no formato AAAA-MM-DD que o relógio consiga ler. */
    const day = (d?: string) => d === undefined || (/^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)));
    const factory = get("factory");
    if (!period || !PERIODS.includes(period) || !day(from) || !day(to) || (period === "intervalo" && !(from && to))) return badRequest();
    if (factory !== undefined && !/^[\w-]{1,64}$/.test(factory)) return badRequest();
    query.finops = { period: period as PeriodKey, from, to, now: now(), project: get("project"), bucket: get("bucket"), model: get("model"), agent: get("agent"), billing: get("billing"), factory };
  }
  if (field === "tarefas" || field === "aceite") {
    return Response.json({ ...metadadosDaLista[field], items: [] });
  }
  if (q.get("amostra") === "1" && field === "usd" && query.finops) {
    return Response.json({ ...metadadosDoCusto, items: [] });
  }
  return reply((db) => sources(db, query, () => donasDe(db).dona));
}
