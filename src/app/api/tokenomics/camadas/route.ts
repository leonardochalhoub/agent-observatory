import type { PeriodKey } from "@/lib/period";
import { montaCamadas } from "@/server/camadas";
import { lerRecorte } from "@/server/recorte";
import { badRequest, now, reply } from "@/server/runtime";

const PERIODS = ["dia", "semana", "mes", "6meses", "intervalo"];
/** `tudo`, ou `f` seguido do id da factory (a mesma regra de `ID_DE_FACTORY`, em `recorte.ts`). */
const CAMADA = /^(tudo|f[a-z0-9]+(?:-[a-z0-9]+)*)$/;

/** Os dois primeiros níveis do bloco "O que entra e o que sai": a resposta pronta sai da linha à parte (`ROTAS`). */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const periodo = q.get("periodo") || "mes";
  const [de, ate] = [q.get("from") || undefined, q.get("to") || undefined];
  const day = (d?: string) => d === undefined || (/^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)));
  if (!PERIODS.includes(periodo) || !day(de) || !day(ate) || (periodo === "intervalo" && !(de && ate))) return badRequest();
  const recorte = lerRecorte({ factory: q.get("factory") });
  if (recorte === null) return badRequest();
  const factory = recorte?.tipo === "factory" ? recorte.id : undefined;
  const camada = q.get("camada") ?? undefined;
  if (camada !== undefined && !CAMADA.test(camada)) return badRequest();
  return reply((db) => montaCamadas(db, { periodo: periodo as PeriodKey, de, ate, factory, camada, agora: now() }), request);
}
