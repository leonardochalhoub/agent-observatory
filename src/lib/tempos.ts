// Os três tempos da faixa "Tempo dos agentes" (B-2): horas inteiras. O título mostra o trabalho (agentes + bots), não o total. Função pura: a tela e o teste usam a mesma conta.
const HORA = 3_600_000;

export interface TresTempos {
  /** horas de agente das factories (`null` quando falta o dado) */
  agentes: number | null;
  /** horas de agente de "Sem factory" (`null` quando não se calcula, como dentro de uma factory) */
  bots: number | null;
  /** o que sobra do total: só aberto (`null` quando falta o dado ou a conta daria negativo) */
  aberto: number | null;
  /** o trabalho: agentes das factories mais os bots (`null` quando não há agentes; o título diz "sem dado") */
  trabalho: number | null;
}

/** Horas inteiras (arredonda meia hora para cima); `null` quando não há número. */
const inteiras = (ms: number | null): number | null => (ms === null || !Number.isFinite(ms) ? null : Math.round(ms / HORA));

/**
 * As três partes em horas inteiras. Sem total, nada (`null`). Só aberto = total − agentes − bots; sem bots, total − agentes.
 * Sem agentes, o só aberto fica `null`, porque não dá para separar. Negativo nunca sai: vira `null`.
 */
export function tresTempos(totalMs: number | null, agentesMs: number | null, botsMs: number | null): TresTempos | null {
  const total = inteiras(totalMs);
  if (total === null) return null;
  const agentes = inteiras(agentesMs);
  const bots = inteiras(botsMs);
  const aberto = agentes === null ? null : total - agentes - (bots ?? 0);
  const trabalho = agentes === null ? null : agentes + (bots ?? 0);
  return { agentes, bots, aberto: aberto === null || aberto < 0 ? null : aberto, trabalho };
}
