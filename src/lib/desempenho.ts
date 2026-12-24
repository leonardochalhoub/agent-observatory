import type { Causa, Linha } from "../server/desempenho";

/**
 * A causa que mais pesou na tarefa. Se os minutos sem explicação passam da causa (ou não há causa),
 * a resposta é "sem explicação" com esses minutos. Empate: fica a causa. Sem nada: null.
 */
export function causaPrincipal(l: Pick<Linha, "causas" | "semExplicacaoMin">): { causa: Causa | null; minutos: number } | null {
  const sem = l.semExplicacaoMin ?? 0;
  const maior = l.causas.reduce<Linha["causas"][number] | null>((m, c) => (m === null || c.minutos > m.minutos ? c : m), null);
  if (maior === null || sem > maior.minutos) return sem > 0 ? { causa: null, minutos: sem } : null;
  return { causa: maior.causa, minutos: maior.minutos };
}
