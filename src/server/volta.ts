// F48 SUPERVISOR que volta: um despacho que o Orca fechou (completed, failed ou stopped) segue trabalhando quando o
// SUPERVISOR respondeu depois do fim. Só lê o banco; o relógio vem de fora (`agora`, em ms).
import type { Db } from "./db";

/** Despacho fechado: o SUPERVISOR, o que ele alcança (ele primeiro) e o fim que o Orca registrou (ausente ou inválido não conta). */
export interface Fechado {
  supervisor: number;
  execucoes: number[];
  settledAt: string | null | undefined;
}

/** A resposta do SUPERVISOR precisa passar do fim por mais disto: o relatório final chega segundos depois do fim. */
const CARENCIA_MS = 2 * 60_000;
/** Última resposta, dele ou dos descendentes: no máximo 10 min com o turno dele encerrado, 30 min com o turno aberto. */
const RECENTE_MS = 10 * 60_000;
const RECENTE_ABERTO_MS = 30 * 60_000;

/** Despachos que o Orca fechou: só esses podem voltar (F48). */
export const FECHADOS: readonly string[] = ["completed", "failed", "stopped"];

/** Os `?` de uma lista SQL, na quantidade pedida. */
const marcas = (n: number): string => Array.from({ length: n }, () => "?").join(",");

/** Instante em ms; ausente, não-texto ou inválido, `NaN`. */
const instante = (iso: unknown): number => (typeof iso === "string" ? Date.parse(iso) : NaN);

/**
 * Despachos fechados que voltaram: o mapa de cada SUPERVISOR à última resposta dele ou dos descendentes (ms). Uma consulta
 * em `usage` para todos e uma em `run` para o turno; lista vazia não consulta nada.
 */
export function voltas(db: Db, fechados: Fechado[], agora: number): Map<number, number> {
  const saida = new Map<number, number>();
  const validos = fechados.flatMap((f) => {
    const fim = instante(f.settledAt);
    return Number.isNaN(fim) ? [] : [{ ...f, fim }];
  });
  if (validos.length === 0) return saida;

  const todas = [...new Set(validos.flatMap((f) => f.execucoes))];
  const respostas = db.raw.prepare(`SELECT run_id, ts FROM usage WHERE run_id IN (${marcas(todas.length)})`).all(...todas) as { run_id: number; ts: string | null }[];
  const ultima = new Map<number, number>();
  for (const r of respostas) {
    const t = instante(r.ts);
    if (!Number.isNaN(t) && t > (ultima.get(r.run_id) ?? -Infinity)) ultima.set(r.run_id, t);
  }

  // a resposta do próprio SUPERVISOR tem que passar da carência; a recência vale para ele e os descendentes
  const candidatos = validos.flatMap((f) => {
    const propria = ultima.get(f.supervisor);
    if (propria === undefined || propria <= f.fim + CARENCIA_MS) return [];
    const recente = Math.max(propria, ...f.execucoes.map((id) => ultima.get(id) ?? -Infinity));
    return [{ supervisor: f.supervisor, recente }];
  });
  if (candidatos.length === 0) return saida;

  const sups = [...new Set(candidatos.map((c) => c.supervisor))];
  const abertos = new Set(
    (db.raw.prepare(`SELECT id FROM run WHERE outcome IS NULL AND id IN (${marcas(sups.length)})`).all(...sups) as { id: number }[]).map((r) => r.id),
  );
  for (const c of candidatos) {
    const limite = abertos.has(c.supervisor) ? RECENTE_ABERTO_MS : RECENTE_MS;
    if (agora - c.recente <= limite) saida.set(c.supervisor, c.recente);
  }
  return saida;
}
