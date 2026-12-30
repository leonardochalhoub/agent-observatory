// Correção de folha: uma linha do registro com `corrige` troca o `accepted` da linha que ela corrige. Esta é a regra
// única dos três leitores (cartão do painel, estado e etapas). Pura: quem lê o banco ou o arquivo monta as
// `LinhaDeGate`; aqui só se decide o que conta.

/** Uma linha de registro que pode contar para a folha. Correção e alvo têm a mesma execução e a mesma hora de fim. */
export interface LinhaDeGate {
  /** ordem de gravação (id do evento no painel, ou posição na leitura das etapas); só serve para ordenar */
  ordem: number;
  /** a execução: o id do run, ou o projeto e a folha nas etapas */
  execucao: string;
  /** hora de fim (ISO): o `ts` do evento, ou o fim do registro */
  fim: string | null;
  /** `started_at` do corpo; evento gravado antes dele não traz */
  inicio: string | null;
  /** `corrige` quando é texto; `null` sem ele */
  corrige: string | null;
  /** traz `corrige` de qualquer tipo: é correção, e nunca folha, tentativa nem etapa */
  correcao: boolean;
  /** `accepted` quando é booleano; `null` sem ele */
  aceita: boolean | null;
}

/** Os campos de correção de um corpo de evento `gate` (JSON). Corpo que não é JSON não traz nenhum. */
export function camposDoGate(corpo: string | null): Pick<LinhaDeGate, "inicio" | "corrige" | "correcao" | "aceita"> {
  const vazio = { inicio: null, corrige: null, correcao: false, aceita: null };
  if (corpo === null) return vazio;
  let valor: unknown;
  try {
    valor = JSON.parse(corpo);
  } catch {
    return vazio;
  }
  if (typeof valor !== "object" || valor === null) return vazio;
  const campos = valor as Record<string, unknown>;
  return {
    inicio: typeof campos.started_at === "string" && campos.started_at !== "" ? campos.started_at : null,
    corrige: typeof campos.corrige === "string" && campos.corrige !== "" ? campos.corrige : null,
    correcao: campos.corrige !== undefined && campos.corrige !== null,
    aceita: typeof campos.accepted === "boolean" ? campos.accepted : null,
  };
}

/**
 * As linhas que contam, na ordem. Uma correção sai da lista, e o alvo leva o `aceita` da última correção dele.
 * Alvo: linha que não é correção, da mesma execução e com a mesma hora de fim. Se ela traz `inicio`, ele é igual a
 * `corrige`; evento gravado antes do `inicio` vale só a execução e a hora. Se houver mais de um alvo possível, a
 * correção não vale (sem palpite). Correção que não é texto, ou sem alvo, não muda nada.
 */
export function aplicaCorrecoes<T extends LinhaDeGate>(linhas: readonly T[]): T[] {
  const ordenadas = [...linhas].sort((a, b) => a.ordem - b.ordem);
  const alvos = ordenadas.filter((l) => !l.correcao);
  const porHora = new Map<string, T[]>();
  for (const l of alvos) {
    if (l.fim === null) continue;
    const chave = `${l.execucao}\n${l.fim}`;
    porHora.set(chave, [...(porHora.get(chave) ?? []), l]);
  }
  const finais = new Map<number, boolean>();
  for (const c of ordenadas) {
    if (!c.correcao || c.corrige === null || c.aceita === null || c.fim === null) continue;
    const candidatas = (porHora.get(`${c.execucao}\n${c.fim}`) ?? []).filter((t) => t.inicio === null || t.inicio === c.corrige);
    const exatas = candidatas.filter((t) => t.inicio !== null);
    const alvo = exatas.length > 0 ? exatas : candidatas;
    // a última correção gravada vence: a ordem chega crescente, então a atribuição seguinte sobrescreve
    if (alvo.length === 1) finais.set(alvo[0]!.ordem, c.aceita);
  }
  return alvos.map((l): T => (finais.has(l.ordem) ? { ...l, aceita: finais.get(l.ordem)! } : l));
}
