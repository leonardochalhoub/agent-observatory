// Título de um agente: a única regra, usada pelo nó do grafo e pela coluna Nome da aba Tabela. Sem I/O; as frases saem no idioma da tela.
import { relogio, t } from "./idioma";

/** Juiz com o nome cru "judge" (qualquer caixa) vira "avaliador <modelo>"; o resto vale o próprio nome. */
export function tituloDoNo({ name, model, juiz }: { name: string | null | undefined; model: string | null | undefined; juiz: boolean }): string {
  const nome = name ?? "";
  return juiz && nome.toLowerCase() === "judge" ? t("avaliador {modelo}", { modelo: model ?? t("sem modelo registrado") }) : nome;
}

/** Até `max` caracteres fica igual; acima disso, `max - 1` caracteres e "…" (total de `max`). */
export function cortaNome(texto: string, max: number): string {
  const chars = [...texto];
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : texto;
}

// en-GB com h23: sempre HH:MM:SS, meia-noite é 00:00:00; `relogio` passa a 12 h em inglês
const HORA = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

/**
 * Nomes iguais na mesma execução levam a hora de início (regra 2.4), no nó, na Tabela e na Linha do tempo.
 * Só o que se repete muda; o que ainda sobra igual (mesmo segundo, ou sem hora) ganha (1), (2)… na ordem do id.
 * Função pura: devolve id -> nome de exibição, na ordem de `itens`.
 */
export function comHora(itens: { id: number; texto: string; inicio: string | null }[]): Map<number, string> {
  const vezes = new Map<string, number>();
  for (const { texto } of itens) vezes.set(texto, (vezes.get(texto) ?? 0) + 1);
  const nomes = new Map<number, string>(
    itens.map(({ id, texto, inicio }) => {
      if ((vezes.get(texto) ?? 0) < 2) return [id, texto];
      const quando = inicio ? Date.parse(inicio) : NaN;
      return [id, `${texto} · ${Number.isNaN(quando) ? t("hora não registrada") : relogio(HORA.format(quando))}`];
    }),
  );
  const grupos = new Map<string, number[]>();
  for (const { id } of itens) {
    const nome = nomes.get(id)!;
    grupos.set(nome, [...(grupos.get(nome) ?? []), id]);
  }
  for (const ids of grupos.values()) {
    if (ids.length < 2) continue;
    ids.sort((a, b) => a - b).forEach((id, i) => nomes.set(id, `${nomes.get(id)} (${i + 1})`));
  }
  return nomes;
}
