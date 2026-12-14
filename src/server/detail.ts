// Detalhe de um agente (folha detalhe-b): contexto, entrada, saída e contexto máximo, lidos do banco local.
import { rotuloParte } from "../lib/detalhe";
import type { Db } from "./db";
import { runTree } from "./metrics";
import { redact, truncate } from "./redact";
import { spanDetail } from "./spans";

// mesmo corte por mensagem do ingest (max_body_bytes, padrão de config/observatory.json): o painel não passa disso
const MAX_BODY_BYTES = 32768;

export interface Corpo {
  text: string;
  truncated: boolean;
}
export interface ParteDeContexto {
  nome: string;
  texto: string;
  cortada: boolean;
}
export interface AgentDetail {
  contexto: ParteDeContexto[];
  entrada: Corpo | null;
  saida: Corpo | null;
  maximo: number | null;
}

// corte depois da redação (que já foi feita em spanDetail): nunca parte um segredo
const corpo = (part: Corpo | null): Corpo | null => {
  if (!part) return null;
  const t = truncate(part.text, MAX_BODY_BYTES);
  return { text: t.body, truncated: part.truncated || t.truncated };
};

/** Detalhe de `agente` na árvore de `root`; fora dela ou inexistente, undefined (a rota responde 404). */
export function agentDetail(db: Db, root: number, agente: number): AgentDetail | undefined {
  const node = runTree(db, root).nodes.find((n) => n.id === agente);
  if (!node) return undefined;
  const rows = db.raw
    .prepare("SELECT name, body, truncated FROM event WHERE run_id = ? AND type = 'context' AND body IS NOT NULL ORDER BY id")
    .all(agente) as { name: string | null; body: string; truncated: number }[];
  const passo = spanDetail(db, root, `a${agente}`);
  return {
    contexto: rows.map((r) => {
      const t = truncate(redact(r.body), MAX_BODY_BYTES);
      return { nome: rotuloParte(r.name), texto: t.body, cortada: !!r.truncated || t.truncated };
    }),
    entrada: corpo(passo?.input ?? null),
    saida: corpo(passo?.output ?? null),
    maximo: node.maxContext,
  };
}
