// spanIo lê só o que o passo precisa: nenhuma consulta do passo varre tabela. Banco inventado (Loja Aurora), sem dado real.
import { describe, expect, test, vi } from "vitest";
import type { Db } from "../../src/server/db";
import { spanIo } from "../../src/server/spans";
import * as banco from "./trace-passos-banco";

/** Varreduras de tabela aceitas: o catálogo (sqlite_master, também chamado sqlite_schema) e `judgment`, tabela pequena lida por `judgments`. */
const VARREDURA_ACEITA = /^SCAN (sqlite_master|sqlite_schema|judgment)$/;

/**
 * Raiz 1 → 2 (spawn) → 3 (spawn), com 3 → 2 (handoff: ciclo) e 1 → 4 (avaliação, o juiz); 1 → 9 aponta para run que não existe;
 * o run 5 fica fora da árvore. O run 2 tem passos dos cinco tipos: agente, chamada de modelo, ferramenta, contexto
 * (o preâmbulo automático do pedido, do Orca) e julgamento.
 */
function cena(): Db {
  const db: Db = banco.novoBanco();
  banco.run(db, 1, "Loja Aurora supervisor", "claude-code", banco.em(0), banco.em(100));
  banco.run(db, 2, "Loja Aurora vitrine", "claude-code", banco.em(10), banco.em(90));
  banco.run(db, 3, "Loja Aurora testes", "claude-code", banco.em(20), banco.em(80));
  banco.run(db, 4, "Loja Aurora juiz", "claude-code", banco.em(85), banco.em(95));
  banco.run(db, 5, "Loja Aurora avulsa", "claude-code", banco.em(0), banco.em(100));
  banco.edge(db, 1, 2, "spawn");
  banco.edge(db, 2, 3, "spawn");
  banco.edge(db, 3, 2, "handoff");
  banco.edge(db, 1, 4, "evaluation");
  banco.edge(db, 1, 9, "spawn");
  banco.ev(db, 101, 2, banco.em(9), "message", "user", null, "You are working inside Orca. Abertura sintética da Loja Aurora.\n=== TASK ===\nMonte a vitrine sintética.");
  banco.ev(db, 102, 2, banco.em(15), "context", "CLAUDE.md", null, "Regras sintéticas da Loja Aurora.");
  banco.ev(db, 103, 2, banco.em(20), "tool_call", "Bash", "k1", '{"command":"ls vitrine"}');
  banco.ev(db, 104, 2, banco.em(21), "tool_result", null, "k1", "vitrine.html sintético");
  banco.use(db, 201, 2, banco.em(25));
  banco.ev(db, 105, 2, banco.em(30), "message", "assistant", null, "Vitrine sintética pronta.");
  banco.judgment(db, 2, "aprovado");
  banco.judgment(db, 4, "reprovado", 3);
  banco.ev(db, 502, 5, banco.em(40), "tool_call", "Bash", "k5", '{"command":"ls avulsa"}');
  banco.use(db, 503, 5, banco.em(45));
  banco.judgment(db, 5, "aprovado");
  return db;
}

/** O SQL que `fn` prepara no banco. As chamadas são copiadas antes de o espião sair. */
function sqlDe(db: Db, fn: () => void): string[] {
  const prepare = vi.spyOn(db.raw, "prepare");
  try {
    fn();
    return prepare.mock.calls.map(([sql]) => sql);
  } finally {
    prepare.mockRestore();
  }
}

/** Linhas do EXPLAIN QUERY PLAN de cada SQL. Um NULL por `?`: o plano não depende do valor. */
function planoDe(db: Db, sqls: string[]): string[] {
  return sqls.flatMap((sql) => {
    const nulos = Array.from({ length: (sql.match(/\?/g) ?? []).length }, () => null);
    return (db.raw.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...nulos) as { detail: string }[]).map((r) => r.detail);
  });
}

describe("span-io sem varredura", () => {
  test("SV-1 (B-1): os passos a, m, f, e e j de um run filho não varrem tabela; a árvore é seguida pelo índice de edge", () => {
    const db = cena();
    const sqls = sqlDe(db, () => {
      for (const passo of ["a2", "m201", "f103", "e102", "e101", "j2"]) expect(spanIo(db, 1, passo), passo).toBeDefined();
    });
    const plano = planoDe(db, sqls);
    expect(plano.some((d) => d.includes("edge")), "a árvore é seguida por edge").toBe(true);
    expect(plano.filter((d) => d.startsWith("SCAN") && !VARREDURA_ACEITA.test(d)), "varredura de tabela no passo").toEqual([]);
  });

  test("SV-2 (B-2): neto por spawn e juiz por evaluation respondem; ciclo de arestas responde e termina", () => {
    const db = cena();
    expect(spanIo(db, 1, "a3")).toMatchObject({ kind: "agente" });
    expect(spanIo(db, 1, "a4")).toMatchObject({ kind: "agente", veredito: { verdict: "reprovado", passes: 3 } });
    expect(spanIo(db, 1, "j4")).toMatchObject({ kind: "julgamento", veredito: { verdict: "reprovado", passes: 3 } });
    expect(spanIo(db, 1, "a2")).toMatchObject({ kind: "agente" });
  });

  test("SV-3 (B-2): run fora da árvore, aresta para run inexistente e passo malformado ou inexistente dão undefined", () => {
    const db = cena();
    for (const passo of ["a5", "j5", "f502", "m503", "a9", "j9", "a777", "f777", "x2", "a0", "m01", ""]) expect(spanIo(db, 1, passo), passo).toBeUndefined();
  });
});
