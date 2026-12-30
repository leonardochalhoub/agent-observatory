// Papel de cada sessão pela posição no grafo (aba Traces e lista de operações do FinOps usam esta mesma regra).
import type { Db } from "./db";

export type RunDoGrafo = { id: number; role: string | null; papel: string | null };
export type ArestaDoGrafo = { from_id: number; to_id: number; kind: string };

export type Papel = "supervisor" | "worker" | "sub-worker" | "agente" | "juiz";

/**
 * Papel pela posição no grafo inteiro, não na raiz: juiz é quem avalia (role judge ou alvo de evaluation/participated);
 * supervisor é o que a ingestão gravou (`run.papel`) ou o que delega sem ser delegado; worker é delegado de um supervisor;
 * sub-worker é delegado de quem também foi delegado (e não é supervisor).
 */
export function papeisDoGrafo(db: Db, runs: RunDoGrafo[]): Map<number, Papel> {
  const arestas = db.raw.prepare("SELECT from_id, to_id, kind FROM edge").all() as ArestaDoGrafo[];
  return calculaPapeis(runs, arestas);
}

/** O papel de cada execução pela posição no grafo: juiz, supervisor, worker, sub-worker ou agente. */
function calculaPapeis(runs: RunDoGrafo[], arestas: ArestaDoGrafo[]): Map<number, Papel> {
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
  /** O papel da execução dada. */
  const papel = (id: number): Papel => {
    if (juizes.has(id)) return "juiz";
    if (supervisores.has(id)) return "supervisor";
    const pais = delegantes.get(id);
    if (!pais) return "agente";
    return pais.some((p) => delegantes.has(p) && !supervisores.has(p)) ? "sub-worker" : "worker";
  };
  return new Map(runs.map((r): [number, Papel] => [r.id, papel(r.id)]));
}

type PapeisEmCache = { versao: string; arvores: Map<string, Map<number, Papel>> };
const cachePapeis = new WeakMap<Db["raw"], PapeisEmCache>();

/** Preserva o papel global usando as arestas da árvore e só os vínculos externos que o determinam. */
export function papeisDaArvore(
  db: Db, ids: number[], runs: RunDoGrafo[], saidas: { from: number; to: number; kind: string }[],
): Map<number, Papel> {
  const chave = JSON.stringify(ids);
  const versao = JSON.stringify([
    db.raw.prepare("PRAGMA data_version").get(),
    db.raw.prepare("SELECT total_changes()").get(),
  ]);
  const emTransacao = db.raw.isTransaction;
  let cache = emTransacao ? undefined : cachePapeis.get(db.raw);
  if (!cache || cache.versao !== versao) {
    cache = { versao, arvores: new Map() };
    if (!emTransacao) cachePapeis.set(db.raw, cache);
  }
  const memo = cache.arvores.get(chave);
  if (memo) return memo;

  // Um pai de fora é subalterno se ele também tem pai e não está marcado como supervisor.
  const vinculos = db.raw.prepare(`WITH alvo AS (SELECT value FROM json_each(?)),
    externos AS MATERIALIZED (
      SELECT from_id, to_id, kind FROM edge
      WHERE to_id IN alvo AND from_id NOT IN alvo AND kind IN ('spawn', 'evaluation', 'participated')
    )
    SELECT * FROM externos
    UNION ALL
    SELECT from_id, to_id, kind FROM edge
    WHERE kind = 'spawn' AND to_id IN (SELECT from_id FROM externos WHERE kind = 'spawn')`
  ).all(chave) as ArestaDoGrafo[];
  const pais = JSON.stringify([...new Set(vinculos.filter((e) => e.kind === "spawn").map((e) => e.from_id))]);
  const supervisores = db.raw.prepare(`SELECT id, role, papel FROM run
    WHERE id IN (SELECT value FROM json_each(?)) AND papel = 'supervisor'`
  ).all(pais) as RunDoGrafo[];
  const arestas = saidas.map((e) => ({ from_id: e.from, to_id: e.to, kind: e.kind }));
  const papeis = calculaPapeis([...runs, ...supervisores], [...arestas, ...vinculos]);
  cache.arvores.set(chave, papeis);
  if (cache.arvores.size > 64) cache.arvores.delete(cache.arvores.keys().next().value!);
  return papeis;
}
