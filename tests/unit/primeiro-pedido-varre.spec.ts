import { describe, expect, test, vi } from "vitest";
import { primeiroPedido, primeirosPedidos, VARRE_A_PARTIR_DE } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const when = (n: number) => new Date(Date.UTC(2026, 11, 20, 10, 0, n)).toISOString();

async function cena() {
  const dir = tmp();
  for (const [i, nome] of ["primeira", "segunda", "terceira"].entries()) {
    writeLines(`${dir}/claude/p/${nome}.jsonl`, [
      // a mensagem mais nova vem antes no arquivo: vale a ordem da hora, não a das linhas
      userRow(nome, when(30 + i), `depois ${nome}`, 1),
      userRow(nome, when(1 + i), `pedido ${nome}`),
      asstRow(nome, when(40 + i), `a${i}`, "claude-sonnet-5-5", 1, 1),
    ]);
  }
  const { db } = await ingest(config(dir));
  const ids = (db.raw.prepare("SELECT id FROM run ORDER BY id").all() as { id: number }[]).map((r) => r.id);
  return { db, ids };
}

/** Os planos das consultas de 1º pedido que `leitura` preparar. */
function planos(db: Awaited<ReturnType<typeof cena>>["db"], leitura: () => Map<number, string>) {
  const prepara = db.raw.prepare.bind(db.raw);
  const sqls: string[] = [];
  const spy = vi.spyOn(db.raw, "prepare").mockImplementation((sql: string) => (sqls.push(sql), prepara(sql)));
  const pedidos = leitura();
  spy.mockRestore();
  const planos = sqls.map((sql) => {
    const zeros = Array.from({ length: sql.split("?").length - 1 }, () => 0);
    return (prepara(`EXPLAIN QUERY PLAN ${sql}`).all(...zeros) as { detail: string }[]).map((l) => l.detail).join(" | ");
  });
  return { pedidos, planos };
}

describe("primeiro pedido de muitas execuções", () => {
  test("lê a tabela em sequência, sem o índice por execução, e devolve o mesmo", async () => {
    const { db, ids } = await cena();
    const muitos = [...ids, ...Array.from({ length: VARRE_A_PARTIR_DE }, (_, i) => 1_000_000 + i)];
    const poucos = planos(db, () => primeirosPedidos(db, ids));
    const lote = planos(db, () => primeirosPedidos(db, muitos));
    const todos = planos(db, () => primeiroPedido(db));
    expect(poucos.planos[0]).toContain("event_run");
    for (const p of [lote.planos[0], todos.planos[0]]) {
      expect(p).toMatch(/SCAN e(?! USING)/);
      expect(p).not.toContain("event_run");
    }
    expect([...poucos.pedidos.values()]).toEqual(["pedido primeira", "pedido segunda", "pedido terceira"]);
    expect([...lote.pedidos]).toEqual([...poucos.pedidos]);
    expect([...todos.pedidos]).toEqual([...poucos.pedidos]);
  });
});
