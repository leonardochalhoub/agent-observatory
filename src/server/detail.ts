// Detalhe de um agente (folha detalhe-b): contexto e histórico do agente, lidos do banco local.
import { rotuloParte, type ParteDeContexto, type Passo } from "../lib/detalhe";
import { esforcoTexto } from "../lib/esforco";
import type { Db } from "./db";
import { callDetails, runTree } from "./metrics";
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
  if (name === "thinking" || name === "redacted_thinking") return "pensamento";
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
    .prepare("SELECT type, name, body, truncated, ref FROM event WHERE run_id = ? AND type IN ('message', 'tool_call', 'tool_result') ORDER BY julianday(ts) NULLS LAST, id")
    .all(agente) as { type: string; name: string | null; body: string | null; truncated: number; ref: string | null }[];
  // tokens de raciocínio por message.id (ref do pensamento): a chamada do próprio agente
  const reasoning = new Map(
    (db.raw.prepare("SELECT message_id, reasoning FROM usage WHERE run_id = ? AND reasoning IS NOT NULL").all(agente) as { message_id: string; reasoning: number }[]).map(
      (u) => [u.message_id, u.reasoning],
    ),
  );
  return {
    contexto: context.map((r) => {
      const t = truncate(redact(r.body), MAX_BODY_BYTES);
      return { nome: rotuloParte(r.name), texto: t.body, cortada: !!r.truncated || t.truncated };
    }),
    passos: history.flatMap((r): Passo[] => {
      const papel = papelDo(r.type, r.name);
      if (!papel) return [];
      const t = r.body === null ? null : truncate(redact(r.body), MAX_BODY_BYTES);
      const passo: Passo = { papel, nome: r.type === "tool_call" && r.name ? redact(r.name) : null, texto: t?.body ?? null, cortada: !!r.truncated || !!t?.truncated };
      if (papel !== "pensamento") return [passo];
      return [{ ...passo, tokens: r.ref === null ? null : (reasoning.get(r.ref) ?? null), protegido: r.name === "redacted_thinking" }];
    }),
    maximo: node.maxContext,
  };
}

/** Uma linha da aba Decisões: tipo, texto, fonte (arquivo e linha, ou o evento) e instante, redigidos e cortados. */
export interface Decisao {
  tipo: "delegou" | "pediu julgamento" | "veredito" | "modelo" | "compactou" | "registrada";
  texto: string;
  fonte: string;
  instante: string | null;
  cortada: boolean;
}

/** Uma chamada do agente (uma linha de uso): null = sem dado, nunca zero. */
export interface Chamada {
  instante: string | null;
  modelo: string | null;
  input: number | null;
  output: number | null;
  /** curto + longo; null só se os dois faltarem */
  cacheWrite: number | null;
  cacheRead: number | null;
  usd: number | null;
  /** effort lido da fonte nesta chamada; null = sem dado */
  esforco: string | null;
  /** arquivo e linha da linha de uso na fonte */
  fonte: string;
}

export interface TokensDoAgente {
  /** próprio do agente (sem os filhos); null = sem dado, nunca zero */
  tokens: { input: number | null; output: number | null; cacheWrite: number | null; cacheRead: number | null; total: number | null; usd: number | null; missing: number };
  /** uma chamada por linha de uso, na ordem do instante; sem instante vai para o fim */
  chamadas: Chamada[];
}

// redige antes de cortar: o corte nunca parte um segredo
/** Redige o texto e só depois o corta no tamanho máximo. */
const aparado = (s: string) => truncate(redact(s), MAX_BODY_BYTES);

// ordem da aba: pela hora; sem instante (ou ilegível) vai para o fim
/** O instante em ms para ordenar; sem instante ou ilegível vai para o fim. */
const hora = (instante: string | null) => {
  const ms = instante === null ? NaN : Date.parse(instante);
  return Number.isNaN(ms) ? Infinity : ms;
};

/**
 * Decisões estruturais do agente `agente` na árvore de `root`, em ordem de hora: delegações, pedidos de julgamento,
 * veredito (no juiz), modelo (na primeira chamada e a cada troca), compactação e as decisões registradas pela fonte.
 * Fora da árvore ou inexistente, undefined.
 */
export function decisoesDoAgente(db: Db, root: number, agente: number): { decisoes: Decisao[] } | undefined {
  const arvore = runTree(db, root);
  const node = arvore.nodes.find((n) => n.id === agente);
  if (!node) return undefined;
  const porId = new Map(arvore.nodes.map((n) => [n.id, n] as const));
  // título e fonte (arquivo e linha) de cada execução: o nó da árvore não traz
  const execucao = db.raw.prepare("SELECT title, src_path, src_line FROM run WHERE id = ?");
  /** Título, arquivo e linha da execução. */
  const linhaDe = (id: number) => execucao.get(id) as { title: string | null; src_path: string; src_line: number };
  /** A origem da execução como `arquivo:linha`. */
  const fonteDe = (id: number) => {
    const r = linhaDe(id);
    return `${r.src_path}:${r.src_line}`;
  };

  const linhas: { ms: number; decisao: Decisao }[] = [];
  /** Acrescenta uma decisão, com texto e fonte redigidos e cortados. */
  const junta = (tipo: Decisao["tipo"], texto: string, fonte: string, instante: string | null) => {
    const t = aparado(texto);
    const f = aparado(fonte);
    linhas.push({ ms: hora(instante), decisao: { tipo, texto: t.body, fonte: f.body, instante, cortada: t.truncated || f.truncated } });
  };

  // delegou: aresta de criação (Agent, worker-start) ou de passagem (handoff) para um filho que não é juiz
  for (const e of arvore.edges) {
    const filho = porId.get(e.to);
    if (e.from !== agente || (e.kind !== "spawn" && e.kind !== "handoff") || !filho || filho.papel === "juiz") continue;
    junta("delegou", `delegou a ${filho.name}: ${linhaDe(e.to).title || "sem título"}`, e.evidence, filho.startedAt);
  }

  // veredito: o próprio juiz; pediu julgamento: cada juiz ligado ao agente como faz o grafo (spawn de quem não é juiz, ou a raiz)
  if (node.papel === "juiz") junta("veredito", `deu veredito ${node.judgment?.verdict ?? "sem veredito"}`, fonteDe(agente), node.startedAt);
  /** A execução que pediu o juiz; sem aresta, a raiz. */
  const quemPediu = (juiz: number) => arvore.edges.find((e) => e.kind === "spawn" && e.to === juiz && porId.get(e.from)?.papel !== "juiz")?.from ?? arvore.root;
  for (const j of arvore.nodes)
    if (j.papel === "juiz" && quemPediu(j.id) === agente)
      junta("pediu julgamento", `pediu julgamento · veredito ${j.judgment?.verdict ?? "sem veredito"}`, fonteDe(j.id), j.startedAt);

  // modelo: a primeira chamada com modelo e cada troca; compactou: cada chamada de compactação
  const chamadas = db.raw
    .prepare("SELECT model, ts, purpose, effort, input, output, cache_read, cache_write_short, cache_write_long, src_path, src_line FROM usage WHERE run_id = ? ORDER BY julianday(ts) NULLS LAST, id")
    .all(agente) as {
    model: string | null;
    ts: string | null;
    effort: string | null;
    purpose: string | null;
    input: number | null;
    output: number | null;
    cache_read: number | null;
    cache_write_short: number | null;
    cache_write_long: number | null;
    src_path: string;
    src_line: number;
  }[];
  // o par (modelo, esforço) muda: sem esforço depois de ter existido também conta como troca
  let modeloAtual: string | null = null;
  let esforcoAtual: string | null = null;
  for (const c of chamadas) {
    const fonte = `${c.src_path}:${c.src_line}`;
    const esforco = c.effort || null;
    if (c.model !== null && (c.model !== modeloAtual || esforco !== esforcoAtual)) {
      modeloAtual = c.model;
      esforcoAtual = esforco;
      junta("modelo", `modelo ${c.model} · esforço ${esforcoTexto(esforco)}`, fonte, c.ts);
    }
    if (c.purpose === "compact") {
      const entrada = [c.input, c.cache_read, c.cache_write_short, c.cache_write_long];
      const antes = entrada.every((v) => v === null) ? "sem dado" : String(entrada.reduce<number>((s, v) => s + (v ?? 0), 0));
      const depois = c.output === null ? "sem dado" : `${c.output} tokens`;
      junta("compactou", `compactou o contexto (${antes} → ${depois})`, fonte, c.ts);
    }
  }

  // registrada: o que a fonte gravou, com quem decidiu, o porquê e a própria fonte
  const registradas = db.raw.prepare("SELECT who, what, why, evidence_ref, ts FROM decision WHERE run_id = ? ORDER BY id").all(agente) as {
    who: string;
    what: string;
    why: string | null;
    evidence_ref: string;
    ts: string | null;
  }[];
  for (const r of registradas) junta("registrada", `${r.who}: ${r.what}${r.why ? ` · porquê: ${r.why}` : ""}`, r.evidence_ref, r.ts);

  // sort é estável: empates e linhas sem instante ficam na ordem de criação
  return { decisoes: linhas.sort((a, b) => (a.ms < b.ms ? -1 : a.ms > b.ms ? 1 : 0)).map((l) => l.decisao) };
}

/** Tokens e chamadas do próprio agente `agente` na árvore de `root`; fora da árvore ou inexistente, undefined. */
export function tokensDoAgente(db: Db, root: number, agente: number): TokensDoAgente | undefined {
  const node = runTree(db, root).nodes.find((n) => n.id === agente);
  if (!node) return undefined;
  const { tokens: t, nanoUsd, missing } = node.own;
  // a ordem é a da aba (hora; sem hora no fim); empates ficam na ordem de criação, como em decisoesDoAgente
  const chamadas = callDetails(db, agente).sort((a, b) => {
    const x = hora(a.ts);
    const y = hora(b.ts);
    return x < y ? -1 : x > y ? 1 : 0;
  });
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
    chamadas: chamadas.map((c) => ({
      instante: c.ts,
      modelo: c.model === null ? null : redact(c.model),
      input: c.tokens.input,
      output: c.tokens.output,
      cacheWrite: c.tokens.cacheWriteShort === null && c.tokens.cacheWriteLong === null ? null : (c.tokens.cacheWriteShort ?? 0) + (c.tokens.cacheWriteLong ?? 0),
      cacheRead: c.tokens.cacheRead,
      usd: c.nanoUsd === null ? null : c.nanoUsd / 1e9,
      esforco: c.effort,
      fonte: redact(c.fonte),
    })),
  };
}
