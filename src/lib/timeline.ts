import type { Node } from "@/server/metrics";

type Input = Pick<Node, "id" | "externalId" | "name" | "role" | "status" | "judgment"> & { own: Pick<Node["own"], "startedAt" | "endedAt"> };
const ms = (iso: string | null) => (iso ? Date.parse(iso) : null);

/** Uma faixa por nó, sem corte (o corte de 30 é da tela), com posição em % da janela. */
export function lanesOf(nodes: Input[]) {
  const base = nodes.map((n) => {
    const startMs = ms(n.own.startedAt);
    const endMs = ms(n.own.endedAt);
    return {
      id: n.id,
      externalId: n.externalId,
      name: n.name,
      judge: n.role === "judge",
      tipo: n.judgment?.judgeType ?? null,
      startMs,
      endMs,
      bar: startMs !== null && endMs !== null && n.status !== "running",
    };
  });
  base.sort((a, b) => (a.startMs ?? Infinity) - (b.startMs ?? Infinity) || a.id - b.id);
  const bars = base.filter((l) => l.bar);
  const fromMs = bars.length ? Math.min(...bars.map((l) => l.startMs!)) : null;
  const toMs = bars.length ? Math.max(...bars.map((l) => l.endMs!)) : null;
  const lanes = base.map((l) => {
    if (!l.bar) return { ...l, left: 0, width: 0 };
    const span = toMs! - fromMs!;
    if (!span) return { ...l, left: 0, width: 100 };
    return { ...l, left: ((l.startMs! - fromMs!) / span) * 100, width: (Math.max(0, l.endMs! - l.startMs!) / span) * 100 };
  });
  return { lanes, fromMs, toMs };
}
