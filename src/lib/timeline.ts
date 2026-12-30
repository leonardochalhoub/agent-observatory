import type { Node } from "@/server/metrics";

type Input = Pick<Node, "id" | "externalId" | "name" | "role" | "status" | "statusInferred" | "judgment"> & { own: Pick<Node["own"], "startedAt" | "endedAt"> };
// data ausente ou ilegível é "sem dado", nunca NaN
/** Data ISO em milissegundos de época; ausente ou ilegível devolve `null`. */
const ms = (iso: string | null) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? null : t;
};

/**
 * Uma faixa por nó, sem corte (o corte de 30 é da tela), com posição em % da janela.
 * startMs/endMs são os horários gravados; rodando ignora o fim gravado e vai até `now`.
 */
export function lanesOf(nodes: Input[], now: number) {
  const base = nodes.map((n) => {
    const running = n.status === "running";
    const startMs = ms(n.own.startedAt);
    const endMs = running ? null : ms(n.own.endedAt);
    const untilMs = running ? Math.max(now, startMs ?? now) : endMs;
    // fim antes do início (relógios divergentes): não há intervalo a desenhar, nem entra no eixo
    const reversed = startMs !== null && endMs !== null && endMs < startMs;
    return {
      id: n.id,
      externalId: n.externalId,
      name: n.name,
      judge: n.role === "judge",
      tipo: n.judgment?.judgeType?.trim() || null,
      startMs,
      endMs,
      untilMs,
      running,
      inferred: n.statusInferred,
      noStart: startMs === null,
      reversed,
      bar: untilMs !== null && !reversed,
    };
  });
  base.sort((a, b) => (a.startMs ?? Infinity) - (b.startMs ?? Infinity) || a.id - b.id);
  const sane = base.filter((l) => !l.reversed);
  const recorded = sane.flatMap((l) => [l.startMs, l.endMs]).filter((t) => t !== null);
  const untils = sane.map((l) => l.untilMs).filter((t) => t !== null);
  const fromMs = recorded.length ? Math.min(...recorded) : null;
  const toMs = untils.length ? Math.max(...untils) : null;
  const span = fromMs === null || toMs === null ? 0 : toMs - fromMs;
  const lanes = base.map((l) => {
    if (!l.bar) return { ...l, left: 0, width: 0 };
    // janela de um ponto só (ou sem começo): sem início ocupa a faixa, com início fica só o traço
    if (!span) return { ...l, left: 0, width: l.noStart ? 100 : 0 };
    const from = l.startMs ?? fromMs!;
    return { ...l, left: ((from - fromMs!) / span) * 100, width: ((l.untilMs! - from) / span) * 100 };
  });
  return { lanes, fromMs, toMs };
}
