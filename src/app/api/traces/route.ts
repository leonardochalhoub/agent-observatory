import { badRequest, now, reply } from "@/server/runtime";
import { listTraces, SORT_KEYS } from "@/server/traces";

// intervalo fica de fora: exige from e to, que esta rota não lê
const PERIODOS = ["dia", "semana", "mes", "6meses"] as const;

/** Valor da lista; undefined se ausente, null se fora dela (vira 400). */
function escolha<T extends string>(raw: string | null, valores: readonly T[]): T | undefined | null {
  if (raw === null) return undefined;
  return valores.find((v) => v === raw) ?? null;
}

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const sort = escolha(params.get("sort"), SORT_KEYS);
  const dir = escolha(params.get("dir"), ["asc", "desc"] as const);
  const periodo = escolha(params.get("periodo"), PERIODOS);
  if (sort === null || dir === null || periodo === null) return badRequest();
  const limitRaw = params.get("limit");
  if (limitRaw !== null && !(/^\d{1,3}$/.test(limitRaw) && Number(limitRaw) >= 1 && Number(limitRaw) <= 200)) return badRequest();
  const offsetRaw = params.get("offset") ?? "0";
  if (!/^\d{1,6}$/.test(offsetRaw)) return badRequest();
  return reply((db) =>
    listTraces(
      db,
      {
        papel: params.get("papel") || undefined,
        tarefa: (params.get("tarefa") ?? "").slice(0, 200) || undefined,
        projeto: params.get("projeto") || undefined,
        modelo: params.get("modelo") || undefined,
        estado: params.get("estado") || undefined,
        periodo,
        erro: params.get("erro") === "1",
        q: (params.get("q") ?? "").slice(0, 200),
        sort,
        dir,
        limit: Number(limitRaw ?? 30),
        offset: Number(offsetRaw),
      },
      now(),
    ),
  );
}
