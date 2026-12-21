// F11 folha 2a: números por tarefa (sem contar duas vezes a mesma sessão) e filtro por tarefa na lista de Execuções.
import { describe, expect, test } from "vitest";
import { listRuns } from "../../src/server/metrics";
import { runOf } from "./helpers";
import { scene } from "./tarefas-fixture";

const modulo = async () => {
  const mod = await import("../../src/server/tarefas");
  expect(typeof (mod as any).tarefasComTotais, "tarefas.ts exporta tarefasComTotais").toBe("function");
  return mod as any;
};
const externos = (db: any, tarefa: number) => ((listRuns as any)(db, { tarefa }) as any[]).map((r) => r.externalId).sort();

describe("F11 tarefas-numeros", () => {
  test("N-1 o total da tarefa é a soma das execuções dela: supervisor, worker e o continuado", async () => {
    const { db } = await scene();
    const { tarefasComTotais } = await modulo();
    const t = (tarefasComTotais(db) as any[]).find((x) => x.numero === 11);
    expect(t.execucoes).toHaveLength(3);
    expect(t.total).toMatchObject({ calls: 4, tokens: { input: 21, output: 10 } });
    expect(t.total.nanoUsd).toBeGreaterThan(0);
  });

  test("N-2 a mesma sessão em dois despachos ou em duas tarefas conta uma vez em cada soma", async () => {
    const { db } = await scene();
    const { tarefasComTotais } = await modulo();
    const por = (n: number) => (tarefasComTotais(db) as any[]).find((x) => x.numero === n);
    // 14 reaproveita o supervisor do 11 (supervisor + worker): 17 de entrada e 8 de saída (uma chamada do supervisor vem sem uso)
    expect(por(14).total).toMatchObject({ calls: 3, tokens: { input: 17, output: 8 } });
    // 15: dois despachos, a mesma sessão (sup2): uma só vez
    expect(por(15).execucoes).toEqual([runOf(db, "sup2").id]);
    expect(por(15).total).toMatchObject({ calls: 1, tokens: { input: 4, output: 2 } });
    // sem execução: total zerado, nunca invenção
    expect(por(12).total.calls).toBe(0);
    expect(por(13).execucoes).toEqual([]);
  });

  test("N-3 a lista de Execuções filtra por tarefa, também paginada; sem filtro nada muda", async () => {
    const { db } = await scene();
    expect(externos(db, 11)).toEqual(["sup1", "sup2", "w1"]);
    expect(externos(db, 15)).toEqual(["sup2"]);
    expect(externos(db, 12)).toEqual([]);
    expect(externos(db, 999)).toEqual([]);
    const pagina = (listRuns as any)(db, { tarefa: 11, page: { limit: 50 } });
    // a página lista as raízes (o worker w1 vem dentro do sup1)
    expect(pagina.runs.map((r: any) => r.externalId).sort()).toEqual(["sup1", "sup2"]);
    expect(pagina.count).toBe(2);
    expect((listRuns(db) as any[]).map((r) => r.externalId).sort()).toEqual(["avulsa", "sup1", "sup2", "w1"]);
  });

  test("N-4 a API devolve as tarefas com total e filtra as execuções por ?tarefa=", async () => {
    const { dbPath } = await scene();
    process.env.OBS_DB = dbPath;
    const tarefas = (await import("../../src/app/api/tarefas/route").catch(() => null)) as any;
    expect(tarefas, "src/app/api/tarefas/route.ts existe").not.toBeNull();
    const runs = (await import("../../src/app/api/runs/route")) as any;
    const corpo = await (await tarefas.GET(new Request("http://127.0.0.1/api/tarefas"))).json();
    expect(corpo.tarefas.map((t: any) => t.numero)).toEqual([15, 14, 13, 12, 11]);
    expect(corpo.tarefas.find((t: any) => t.numero === 11).total.tokens.input).toBe(21);
    const filtradas = await (await runs.GET(new Request("http://127.0.0.1/api/runs?tarefa=11"))).json();
    expect(filtradas.runs.map((r: any) => r.externalId).sort()).toEqual(["sup1", "sup2", "w1"]);
    const paginadas = await (await runs.GET(new Request("http://127.0.0.1/api/runs?tarefa=15&limit=50"))).json();
    expect(paginadas.runs.map((r: any) => r.externalId)).toEqual(["sup2"]);
    expect((await runs.GET(new Request("http://127.0.0.1/api/runs?tarefa=abc"))).status).toBe(400);
  });
});
