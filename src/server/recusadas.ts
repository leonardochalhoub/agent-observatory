// Folha risco-recusada: as sessões de execução que a Fábrica recusou. Puro: sem banco e sem arquivo.
// O par (sha, tarefa) liga o gate ao registro da mesma linha: são os dois últimos pedaços da chave; o escopo do repositório não entra.

/** Um evento lido do banco: a chave, o nome (`run` no gate, `registro` no registro) e o corpo. */
export interface EventoDaFabrica {
  key: string;
  name: string | null;
  body: string | null;
}

type Objeto = Record<string, unknown>;

/** O corpo como objeto JSON; texto que não é JSON, nulo, lista ou número vira `null`, sem lançar. */
function objetoDe(body: string | null): Objeto | null {
  if (body === null) return null;
  try {
    const lido: unknown = JSON.parse(body);
    return typeof lido === "object" && lido !== null && !Array.isArray(lido) ? (lido as Objeto) : null;
  } catch {
    return null;
  }
}

/** Sha e tarefa: os dois últimos pedaços da chave, separados por ":". */
const parDe = (key: string): string => key.split(":").slice(-2).join(":");

/** A sessão de um item de `executores`, se ele tem `sessao` como texto. */
function sessaoDe(item: unknown): string | null {
  if (typeof item !== "object" || item === null || !("sessao" in item)) return null;
  return typeof item.sessao === "string" ? item.sessao : null;
}

/**
 * As sessões de execução ligadas a uma linha recusada (`accepted: false` no gate), sem repetir e na ordem em que aparecem.
 * Corpo ilegível ou fora da forma é ignorado: a linha não liga nada.
 */
export function sessoesRecusadas(eventos: EventoDaFabrica[]): string[] {
  const recusadas = new Set<string>();
  for (const e of eventos) if (e.name === "run" && objetoDe(e.body)?.accepted === false) recusadas.add(parDe(e.key));

  const saida = new Set<string>();
  for (const e of eventos) {
    if (e.name !== "registro" || !recusadas.has(parDe(e.key))) continue;
    const executores: unknown = objetoDe(e.body)?.executores;
    if (!Array.isArray(executores)) continue;
    for (const item of executores as unknown[]) {
      const sessao = sessaoDe(item);
      if (sessao !== null) saida.add(sessao);
    }
  }
  return [...saida];
}
