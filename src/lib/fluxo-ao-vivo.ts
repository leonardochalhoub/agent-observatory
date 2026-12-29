// Regra pura do pedido leve (5 s) e da fila das passagens (1,4 s). Sem fetch, sem relógio e sem disco: quem chama passa o que precisa.
// Serve na tela e no servidor.

/** Intervalo do pedido leve: a cada 5 s (D7). */
export const LEVE_MS = 5_000;

/** Intervalo entre uma passagem da fila e a seguinte: 1,4 s (D7). Não trocar sem decisão da pessoa responsável pelo projeto. */
export const PASSO_MS = 1_400;

/**
 * A forma da resposta de `GET /api/factories/fluxo/leve`.
 * `n` é o número da última linha; cada linha de `novas` se identifica pelo seu `n`, que o servidor numera uma vez.
 */
export interface RespostaLeve {
  n: number;
  recomeca: boolean;
  novas: { n: number }[];
  estado: "ausente" | "lido" | "parcial";
}

/**
 * As passagens com número maior que `vistas` (o último número que a tela já mostrou), na ordem do arquivo.
 * Lista ausente ou que não é lista sai vazia.
 */
export function planejaFila<T extends { n: number }>(novas: T[] | null | undefined, vistas: number): T[] {
  // Simplificação: linha sem `n` numérico fica de fora sem contagem. A rota numera e valida cada linha antes (`lerLinha`);
  // se isso mudar, devolva as quebradas junto com a fila.
  return Array.isArray(novas) ? novas.filter((l) => l.n > vistas) : [];
}

/**
 * Manda recarregar a conta pesada quando o servidor pede recomeço (`recomeca`) ou quando `depois` (o último número que a tela tem) passou do `n` atual.
 */
export function deveRecarregar(resposta: RespostaLeve, depois: number): boolean {
  return resposta.recomeca === true || depois > resposta.n;
}
