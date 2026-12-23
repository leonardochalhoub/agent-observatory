// F18a caixa-brilho: o estado que a caixa mostra, o veredito do juiz e as tentativas em sequência. Funções puras, sem I/O.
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

// só o primeiro pedaço do veredito conta ("REFUTED por 2 critérios" é REFUTED)
const PRIMEIRO = (v: string | null | undefined) => v?.trim().split(/\s+/)[0] ?? "";

/** Veredito em português. Um veredito que não é UPHELD nem REFUTED (ou nenhum) é "sem veredito". */
export function vereditoTexto(v: string | null | undefined): "aceito" | "refutado" | "sem veredito" {
  const p = PRIMEIRO(v);
  return p === "UPHELD" ? "aceito" : p === "REFUTED" ? "refutado" : "sem veredito";
}

// hora de São Paulo, como o título dos nós repetidos (src/lib/titulo.ts)
const HORA = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

// deduzido: nenhum registro diz o resultado, então o texto diz de onde veio a leitura
function deduzido(n: NoCaixa): EstadoAgente {
  const prova = n.statusInferred ? "dedução do registro" : "registro da execução";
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
    if (v === "UPHELD") return { codigo: "concluido", texto: "Aceito", motivo: null, prova: "veredito do juiz" };
    if (v === "REFUTED") return { codigo: "falhou", texto: "Refutado", motivo: "o juiz não aceitou o resultado", prova: "veredito do juiz" };
  }
  return n.estado ?? deduzido(n);
}

/**
 * Tentativas em sequência: caixas que não são juiz, com o mesmo criador (aresta spawn), o mesmo papel e o mesmo nome,
 * ordenadas pelo início. Só vale se nenhuma começa antes de a anterior terminar; fim ausente só é aceito na última.
 * Devolve id -> "tentativa N de M · começou HH:MM" (hora de São Paulo).
 */
export function tentativas(nodes: NoCaixa[], edges: { from: number; to: number; kind: string }[]): Map<number, string> {
  const criador = new Map<number, number>();
  for (const e of edges) if (e.kind === "spawn" && !criador.has(e.to)) criador.set(e.to, e.from);
  const grupos = new Map<string, NoCaixa[]>();
  for (const n of nodes) {
    const pai = criador.get(n.id);
    if (n.role === "judge" || pai === undefined || !n.own.startedAt) continue;
    const chave = JSON.stringify([pai, n.papel, n.name]);
    grupos.set(chave, [...(grupos.get(chave) ?? []), n]);
  }
  const out = new Map<number, string>();
  for (const grupo of grupos.values()) {
    if (grupo.length < 2) continue;
    const ordem = [...grupo].sort((a, b) => Date.parse(a.own.startedAt!) - Date.parse(b.own.startedAt!));
    const seguidas = ordem.every((n, i) => {
      const proxima = ordem[i + 1];
      if (!proxima) return true;
      return n.own.endedAt !== null && Date.parse(proxima.own.startedAt!) >= Date.parse(n.own.endedAt);
    });
    if (!seguidas) continue;
    ordem.forEach((n, i) => out.set(n.id, `tentativa ${i + 1} de ${ordem.length} · começou ${HORA.format(Date.parse(n.own.startedAt!))}`));
  }
  return out;
}

/** No máximo quantos anéis giram ao mesmo tempo (F18a). */
export const MAX_GIRO = 6;

/**
 * Quem gira entre as caixas em andamento à vista: a raiz primeiro, depois as que começaram por último; sem início vai para o fim;
 * empate, o maior id primeiro. Devolve os ids (no máximo MAX_GIRO).
 */
export function giram(nos: { id: number; own: { startedAt: string | null } }[], raiz: number, avista: ReadonlySet<number>): Set<number> {
  const visiveis = nos.filter((n) => avista.has(n.id));
  const comeco = (a: (typeof visiveis)[number], b: (typeof visiveis)[number]) => {
    const [ia, ib] = [a.own.startedAt, b.own.startedAt];
    if (ia === null || ib === null) return ia === null && ib === null ? b.id - a.id : ia === null ? 1 : -1;
    return Date.parse(ib) - Date.parse(ia) || b.id - a.id;
  };
  const primeira = visiveis.find((n) => n.id === raiz);
  const ordem = [...(primeira ? [primeira] : []), ...visiveis.filter((n) => n !== primeira).sort(comeco)];
  return new Set(ordem.slice(0, MAX_GIRO).map((n) => n.id));
}
