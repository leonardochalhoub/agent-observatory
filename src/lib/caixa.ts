// F18a caixa-brilho: o estado que a caixa mostra, o veredito do juiz e quem gira. Funções puras, sem I/O.
// O servidor manda `estado` quando sabe; sem ele, a tela traduz o status de hoje sem inventar sucesso.
import { TEXTO_ESTADO, type CodigoEstado, type EstadoAgente } from "./estado";

/** O que a caixa lê de um nó (o da árvore ou o do layout). `estado` só existe quando o servidor o manda. */
export interface NoCaixa {
  id: number;
  name: string;
  papel: string;
  role: string | null;
  status: string;
  statusInferred: boolean;
  judgment: { verdict: string | null } | null;
  own: { startedAt: string | null; endedAt: string | null };
  estado?: EstadoAgente;
}

/** Primeira palavra do veredito ("REFUTED por 2 critérios" é REFUTED); sem veredito, "". */
const PRIMEIRO = (v: string | null | undefined) => v?.trim().split(/\s+/)[0] ?? "";

/** Veredito em português. Um veredito que não é UPHELD nem REFUTED (ou nenhum) é "sem veredito". */
export function vereditoTexto(v: string | null | undefined): "aceito" | "refutado" | "sem veredito" {
  const p = PRIMEIRO(v);
  return p === "UPHELD" ? "aceito" : p === "REFUTED" ? "refutado" : "sem veredito";
}

/** Estado tirado do status quando o servidor não o manda; a prova diz se é dedução. Fim inferido ou status desconhecido vira sem resultado, nunca concluído. */
function deduzido(n: NoCaixa): EstadoAgente {
  const prova = n.statusInferred ? "dedução do registro" : "registro da execução";
  /** Monta o estado com o texto do código, o motivo (ou `null`) e a prova. */
  const porta = (codigo: CodigoEstado, motivo: string | null): EstadoAgente => ({ codigo, texto: TEXTO_ESTADO[codigo], motivo, prova });
  switch (n.status) {
    case "running":
      return porta("andamento", null);
    case "idle":
      return porta("ocioso", null);
    case "failed":
      return porta("falhou", "terminou com erro");
    case "done":
      // terminar sem prova nunca é concluído
      return n.statusInferred ? porta("sem-resultado", "terminou, resultado não registrado") : porta("concluido", null);
    default:
      return porta("sem-resultado", "o registro não diz como terminou");
  }
}

/** O estado da caixa: o veredito do juiz vence; depois o do servidor; sem ele, a tradução do status. */
export function estadoDaCaixa(n: NoCaixa): EstadoAgente {
  if (n.role === "judge") {
    const v = PRIMEIRO(n.judgment?.verdict);
    if (v === "UPHELD") return { codigo: "concluido", texto: "Aceito", motivo: null, prova: "veredito do JUIZ" };
    if (v === "REFUTED") return { codigo: "falhou", texto: "Refutado", motivo: "o JUIZ não aceitou o resultado", prova: "veredito do JUIZ" };
  }
  return n.estado ?? deduzido(n);
}

/** No máximo quantos anéis giram ao mesmo tempo (F18a). */
export const MAX_GIRO = 6;

/**
 * Quem gira entre as caixas em andamento à vista: a raiz primeiro, depois as que começaram por último; sem início vai para o fim;
 * empate, o maior id primeiro. Devolve os ids (no máximo MAX_GIRO).
 */
export function giram(nos: { id: number; own: { startedAt: string | null } }[], raiz: number, avista: ReadonlySet<number>): Set<number> {
  const visiveis = nos.filter((n) => avista.has(n.id));
  /** Início mais recente primeiro; sem início vai para o fim; empate pelo maior id. */
  const comeco = (a: (typeof visiveis)[number], b: (typeof visiveis)[number]) => {
    const [ia, ib] = [a.own.startedAt, b.own.startedAt];
    if (ia === null || ib === null) return ia === null && ib === null ? b.id - a.id : ia === null ? 1 : -1;
    return Date.parse(ib) - Date.parse(ia) || b.id - a.id;
  };
  const primeira = visiveis.find((n) => n.id === raiz);
  const ordem = [...(primeira ? [primeira] : []), ...visiveis.filter((n) => n !== primeira).sort(comeco)];
  return new Set(ordem.slice(0, MAX_GIRO).map((n) => n.id));
}
