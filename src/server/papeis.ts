// Papel de cada sessão pela posição no grafo (aba Traces e lista de operações do FinOps usam esta mesma regra).
import type { Db } from "./db";

export type Papel = "supervisor" | "worker" | "sub-worker" | "agente" | "juiz";

/**
 * Papel pela posição no grafo inteiro, não na raiz: juiz é quem avalia (role judge ou alvo de evaluation/participated);
 * supervisor é o que a ingestão gravou (`run.papel`) ou o que delega sem ser delegado; worker é delegado de um supervisor;
 * sub-worker é delegado de quem também foi delegado (e não é supervisor).
 */
export function papeisDoGrafo(db: Db, runs: { id: number; role: string | null; papel: string | null }[]): Map<number, Papel> {
  const arestas = db.raw.prepare("SELECT from_id, to_id, kind FROM edge").all() as { from_id: number; to_id: number; kind: string }[];
  const juizes = new Set(runs.filter((r) => r.role === "judge").map((r) => r.id));
  for (const e of arestas) if (e.kind === "evaluation" || e.kind === "participated") juizes.add(e.to_id);
  const delegantes = new Map<number, number[]>();
  const comFilhos = new Set<number>(); // delegou a alguém que não é juiz
  for (const e of arestas) {
    if (e.kind !== "spawn") continue;
    delegantes.set(e.to_id, [...(delegantes.get(e.to_id) ?? []), e.from_id]);
    if (!juizes.has(e.to_id)) comFilhos.add(e.from_id);
  }
  const supervisores = new Set(runs.filter((r) => r.papel === "supervisor").map((r) => r.id));
  for (const id of comFilhos) if (!delegantes.has(id)) supervisores.add(id);
  const papel = (id: number): Papel => {
    if (juizes.has(id)) return "juiz";
    if (supervisores.has(id)) return "supervisor";
    const pais = delegantes.get(id);
    if (!pais) return "agente";
    return pais.some((p) => delegantes.has(p) && !supervisores.has(p)) ? "sub-worker" : "worker";
  };
  return new Map(runs.map((r): [number, Papel] => [r.id, papel(r.id)]));
}
