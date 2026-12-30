// F61 tira-do-quadro: as regras da Revisão, sem DOM.

export const TAG = "revisao";

/** O pé da coluna; sem nenhuma em Revisão, nada. */
export const textoDoPe = (emRevisao: number) => (emRevisao > 0 ? { chave: "Revisão · {n} em Revisão" as const, n: emRevisao } : null);

/** O texto de coluna vazia só vale quando não há cartão à vista nem tarefa em Revisão. */
export const mostraVazia = (avista: number, emRevisao: number): boolean => avista === 0 && emRevisao === 0;

/** O corpo do pedido de Revisão; número inválido de tarefa dá `null`. */
export const corpoDoTirar = (tarefa: number, posta: boolean) => (Number.isInteger(tarefa) && tarefa > 0 ? { tarefa, posta } : null);

/** Diz se a tarefa está no quadro, isto é, sem marca de Revisão. */
export const estaNoQuadro = (revisao: string | null): boolean => revisao === null;

/** Grava na rota de Revisão; `false` é "não gravou". */
export async function gravaNoQuadro(tarefa: number, posta: boolean): Promise<boolean> {
  const corpo = corpoDoTirar(tarefa, posta);
  if (!corpo) return false;
  try {
    const r = await fetch("/api/quadro/revisao", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(30_000) });
    return r.ok;
  } catch {
    return false;
  }
}
