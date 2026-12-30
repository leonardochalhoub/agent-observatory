import { CHAVES_DE_PERIODO, type PeriodKey } from "@/lib/period";
import { montaCamadas } from "@/server/camadas";
import { lerRecorte } from "@/server/recorte";
import { badRequest, now, reply } from "@/server/runtime";

const PERIODS: readonly string[] = CHAVES_DE_PERIODO;
/** `tudo`, `f<id>` (factory), `f<id>.fora`, `t<n>` (tarefa) e `a<n>` (agente). O id de factory segue a regra de `ID_DE_FACTORY` (`recorte.ts`), repetida aqui. */
const CAMADA = /^(tudo|f[a-z0-9]+(?:-[a-z0-9]+)*(?:\.fora)?|t\d+|a\d+)$/;
/** Página: inteiro maior que zero, e seguro como número (um valor maior é pedido inválido). */
const PAGINA = /^\d+$/;

/** Os níveis do bloco "O que entra e o que sai": a resposta pronta sai da linha à parte (`ROTAS`). */
export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const periodo = q.get("periodo") || "semana";
  const [de, ate] = [q.get("from") || undefined, q.get("to") || undefined];
  /** Diz se a data é ausente ou tem a forma AAAA-MM-DD que `Date.parse` lê. */
  const day = (d?: string) => d === undefined || (/^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)));
  if (!PERIODS.includes(periodo) || !day(de) || !day(ate) || (periodo === "intervalo" && !(de && ate))) return badRequest();
  const recorte = lerRecorte({ factory: q.get("factory") });
  if (recorte === null) return badRequest();
  const factory = recorte?.tipo === "factory" ? recorte.id : undefined;
  const camada = q.get("camada") ?? undefined;
  if (camada !== undefined && !CAMADA.test(camada)) return badRequest();
  const paginaTexto = q.get("pagina") ?? "1";
  const pagina = Number(paginaTexto);
  if (!PAGINA.test(paginaTexto) || !Number.isSafeInteger(pagina) || pagina < 1) return badRequest();
  return reply((db) => montaCamadas(db, { periodo: periodo as PeriodKey, de, ate, factory, camada, pagina, agora: now() }), request);
}
