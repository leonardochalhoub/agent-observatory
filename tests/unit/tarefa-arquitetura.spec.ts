// F11 folha 3a: os dados da arquitetura de uma tarefa: um bloco por despacho, em ordem de início, com total, e a soma da tarefa.
import { describe, expect, test } from "vitest";
import { runOf } from "./helpers";
import { scene } from "./tarefas-fixture";

const modulo = async () => {
  const mod = await import("../../src/server/tarefas");
  expect(typeof (mod as any).tarefaArquitetura, "tarefas.ts exporta tarefaArquitetura").toBe("function");
  return mod as any;
};
const soma = (xs: any[], f: (x: any) => number) => xs.reduce((a, x) => a + f(x), 0);

describe("F11 arquitetura-dados", () => {
  test("A-1 um bloco por despacho, em ordem de início, com o supervisor, o estado e o total de cada um", async () => {
    const { db } = await scene();
    const { tarefaArquitetura } = await modulo();
    const a = tarefaArquitetura(db, 11);
    expect(a.tarefa).toMatchObject({ numero: 11, titulo: "Tarefa sintética um", resumo: "Resumo sintético um", bot: "bot-a", estado: "needs_you" });
    expect(a.despachos.map((d: any) => d.ref)).toEqual(["ctx_a10", "ctx_a20"]);
    const [parado, continuado] = a.despachos;
    expect(parado).toMatchObject({ titulo: "Despacho parado sintético", estado: "stopped", parado: true, supervisor: runOf(db, "sup1").id, semSessao: false });
    expect(parado.total).toMatchObject({ calls: 3, tokens: { input: 17, output: 8 } });
    expect(parado.ultimoEvento).toBe(parado.total.endedAt);
    expect(continuado).toMatchObject({ estado: "completed", parado: false, supervisor: runOf(db, "sup2").id });
    expect(continuado.total).toMatchObject({ calls: 1, tokens: { input: 4, output: 2 } });
  });

  test("A-2 o total da tarefa é a soma dos despachos, parados inclusive", async () => {
    const { db } = await scene();
    const { tarefaArquitetura } = await modulo();
    const a = tarefaArquitetura(db, 11);
    expect(a.tarefa.total.tokens.input).toBe(soma(a.despachos, (d) => d.total.tokens.input));
    expect(a.tarefa.total.tokens.output).toBe(soma(a.despachos, (d) => d.total.tokens.output));
    expect(a.tarefa.total.calls).toBe(soma(a.despachos, (d) => d.total.calls));
    expect(a.tarefa.total.nanoUsd).toBe(soma(a.despachos, (d) => d.total.nanoUsd));
    expect(a.tarefa.execucoes).toHaveLength(3);
  });

  test("A-3 despacho sem sessão aparece, sem supervisor e sem total inventado; tarefa sem despacho tem lista vazia; número desconhecido não existe", async () => {
    const { db } = await scene();
    const { tarefaArquitetura } = await modulo();
    const sem = tarefaArquitetura(db, 12);
    expect(sem.despachos).toHaveLength(1);
    expect(sem.despachos[0]).toMatchObject({ ref: "ctx_b10", semSessao: true, supervisor: null, parado: false });
    expect(sem.despachos[0].total.calls).toBe(0);
    expect(tarefaArquitetura(db, 13).despachos).toEqual([]);
    expect(tarefaArquitetura(db, 999)).toBeNull();
  });

  test("A-4 a API devolve a arquitetura, 404 para tarefa desconhecida e 400 para número malformado", async () => {
    const { dbPath } = await scene();
    process.env.OBS_DB = dbPath;
    const rota = (await import("../../src/app/api/tarefas/[n]/route").catch(() => null)) as any;
    expect(rota, "src/app/api/tarefas/[n]/route.ts existe").not.toBeNull();
    const get = (n: string) => rota.GET(new Request(`http://127.0.0.1/api/tarefas/${n}`), { params: Promise.resolve({ n }) });
    const ok = await get("11");
    expect(ok.status).toBe(200);
    expect((await ok.json()).despachos.map((d: any) => d.ref)).toEqual(["ctx_a10", "ctx_a20"]);
    expect((await get("999")).status).toBe(404);
    expect((await get("abc")).status).toBe(400);
  });
});
