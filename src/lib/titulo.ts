// Título de um agente: a única regra, usada pelo nó do grafo e pela coluna Nome da aba Tabela. Função pura.

/** Juiz com o nome cru "judge" (qualquer caixa) vira "avaliador <modelo>"; o resto vale o próprio nome. */
export function tituloDoNo({ name, model, juiz }: { name: string | null | undefined; model: string | null | undefined; juiz: boolean }): string {
  const nome = name ?? "";
  return juiz && nome.toLowerCase() === "judge" ? `avaliador ${model ?? "sem modelo registrado"}` : nome;
}

/** Até `max` caracteres fica igual; acima disso, `max - 1` caracteres e "…" (total de `max`). */
export function cortaNome(texto: string, max: number): string {
  const chars = [...texto];
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : texto;
}
