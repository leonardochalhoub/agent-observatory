// Detalhe de um agente (folha detalhe-b): contexto e histórico do agente, lidos do banco local.
import { rotuloParte, type ParteDeContexto, type Passo } from "../lib/detalhe";
import type { Db } from "./db";
import { runTree } from "./metrics";
import { redact, truncate } from "./redact";

// mesmo corte por mensagem do ingest (max_body_bytes, padrão de config/observatory.json): o painel não passa disso
const MAX_BODY_BYTES = 32768;

export interface AgentDetail {
  contexto: ParteDeContexto[];
  passos: Passo[];
  maximo: number | null;
}

/** Papel de um evento no histórico do agente; evento que não é entrada, saída nem pensamento fica de fora. */
function papelDo(type: string, name: string | null): Passo["papel"] | null {
  if (type === "tool_result") return "entrada";
  if (type === "tool_call") return "saida";
  if (type !== "message") return null;
  if (name === "user") return "entrada";
  if (name === "assistant") return "saida";
  if (name === "thinking") return "pensamento";
  return null;
}

/** Detalhe de `agente` na árvore de `root`; fora dela ou inexistente, undefined (a rota responde 404). */
export function agentDetail(db: Db, root: number, agente: number): AgentDetail | undefined {
  const node = runTree(db, root).nodes.find((n) => n.id === agente);
  if (!node) return undefined;
  const context = db.raw
    .prepare("SELECT name, body, truncated FROM event WHERE run_id = ? AND type = 'context' AND body IS NOT NULL ORDER BY id")
    .all(agente) as { name: string | null; body: string; truncated: number }[];
  // redigir antes de cortar: o corte nunca parte um segredo
  const history = db.raw
    .prepare("SELECT type, name, body, truncated FROM event WHERE run_id = ? AND type IN ('message', 'tool_call', 'tool_result') ORDER BY julianday(ts) NULLS LAST, id")
    .all(agente) as { type: string; name: string | null; body: string | null; truncated: number }[];
  return {
    contexto: context.map((r) => {
      const t = truncate(redact(r.body), MAX_BODY_BYTES);
      return { nome: rotuloParte(r.name), texto: t.body, cortada: !!r.truncated || t.truncated };
    }),
    passos: history.flatMap((r): Passo[] => {
      const papel = papelDo(r.type, r.name);
      if (!papel) return [];
      const t = r.body === null ? null : truncate(redact(r.body), MAX_BODY_BYTES);
      return [{ papel, nome: r.type === "tool_call" && r.name ? redact(r.name) : null, texto: t?.body ?? null, cortada: !!r.truncated || !!t?.truncated }];
    }),
    maximo: node.maxContext,
  };
}

/** Uma decisão registrada pela fonte: quem, o quê, o porquê e a fonte (evidence_ref), redigidos e cortados. */
export interface Decisao {
  quem: string;
  oque: string;
  porque: string | null;
  fonte: string;
  cortada: boolean;
}

export interface TokensDoAgente {
  /** próprio do agente (sem os filhos); null = sem dado, nunca zero */
  tokens: { input: number | null; output: number | null; cacheWrite: number | null; cacheRead: number | null; total: number | null; usd: number | null; missing: number };
  /** uma chamada por linha de uso, na ordem do instante */
  chamadas: { modelo: string | null }[];
}

// redige antes de cortar: o corte nunca parte um segredo
const aparado = (s: string) => truncate(redact(s), MAX_BODY_BYTES);

/** Decisões do agente `agente` na árvore de `root`, em ordem de instante; fora da árvore ou inexistente, undefined. */
export function decisoesDoAgente(db: Db, root: number, agente: number): { decisoes: Decisao[] } | undefined {
  if (!runTree(db, root).nodes.some((n) => n.id === agente)) return undefined;
  const rows = db.raw
    .prepare("SELECT who, what, why, evidence_ref FROM decision WHERE run_id = ? ORDER BY julianday(ts) NULLS LAST, id")
    .all(agente) as { who: string; what: string; why: string | null; evidence_ref: string }[];
  return {
    decisoes: rows.map((r): Decisao => {
      const oque = aparado(r.what);
      const porque = r.why === null ? null : aparado(r.why);
      const fonte = aparado(r.evidence_ref);
      return { quem: redact(r.who), oque: oque.body, porque: porque?.body ?? null, fonte: fonte.body, cortada: oque.truncated || !!porque?.truncated || fonte.truncated };
    }),
  };
}

/** Tokens e chamadas do próprio agente `agente` na árvore de `root`; fora da árvore ou inexistente, undefined. */
export function tokensDoAgente(db: Db, root: number, agente: number): TokensDoAgente | undefined {
  const node = runTree(db, root).nodes.find((n) => n.id === agente);
  if (!node) return undefined;
  const { tokens: t, nanoUsd, missing } = node.own;
  const chamadas = db.raw
    .prepare("SELECT model FROM usage WHERE run_id = ? ORDER BY julianday(ts) NULLS LAST, id")
    .all(agente) as { model: string | null }[];
  return {
    tokens: {
      input: t.input,
      output: t.output,
      cacheWrite: t.cacheWriteShort === null && t.cacheWriteLong === null ? null : (t.cacheWriteShort ?? 0) + (t.cacheWriteLong ?? 0),
      cacheRead: t.cacheRead,
      total: t.total,
      usd: nanoUsd === null ? null : nanoUsd / 1e9,
      missing,
    },
    chamadas: chamadas.map((c) => ({ modelo: c.model === null ? null : redact(c.model) })),
  };
}
