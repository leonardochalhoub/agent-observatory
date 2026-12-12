import { describe, expect, test } from "vitest";
import { expected, expectMetric, fixtures, sumMetrics } from "../unit/helpers";
import { startServer } from "./server";

describe("uma só soma", () => {
  test("E-SAME cartão, painel, topo e FinOps mostram os mesmos valores", async () => {
    const server = await startServer(fixtures().configPath);
    try {
      await server.ready();
      expectMetric((await server.json("/api/runs")).total, expected.totals, "total geral");
      const run = (await server.runs()).get("tree-main");
      const tree = await server.json(`/api/runs/${run.id}/tree`);
      const card = tree.nodes.find((n: any) => n.id === run.id);
      const detail = await server.json(`/api/runs/${run.id}`);
      const fin = await server.json("/api/finops?period=semana&project=f-tree");
      const want = expected.subtrees.executionTotals["tree-main"];
      expectMetric(tree.total, want, "topo");
      expectMetric(card.subtree, want, "cartão com os filhos");
      expectMetric(fin.total, { ...want, startedAt: undefined, endedAt: undefined }, "finops");
      // a quebra por modelo só tem os instantes das chamadas: início e fim da sessão não se comparam aqui
      const { startedAt: _s, endedAt: _e, ...panel } = expected.sessions["tree-main"];
      expectMetric(sumMetrics(detail.byModel.map((m: any) => m.metric)), panel, "painel");
      expectMetric(card.own, expected.sessions["tree-main"], "cartão só este agente");

      // um mesmo escopo nas quatro superfícies: f-solo é uma execução só, então todas têm de dar o mesmo
      const solo = (await server.runs()).get("solo-main");
      const soloTree = await server.json(`/api/runs/${solo.id}/tree`);
      const surfaces = {
        cartao: soloTree.nodes.find((n: any) => n.id === solo.id).subtree,
        painel: sumMetrics((await server.json(`/api/runs/${solo.id}`)).byModel.map((m: any) => m.metric)),
        topo: soloTree.total,
        finops: (await server.json("/api/finops?period=semana&project=f-solo")).total,
      };
      const { startedAt: _ss, endedAt: _se, ...soloWant } = expected.sessions["solo-main"];
      const values = (m: any) => sumMetrics([m]);
      for (const [name, metric] of Object.entries(surfaces)) {
        expectMetric(metric, soloWant, `f-solo ${name}`);
        expect(values(metric), `f-solo ${name} x topo`).toEqual(values(surfaces.topo));
      }

      // dirty-main tem 2 chamadas sem instante: cartão, topo e painel contam as 7; o FinOps deixa fora e informa
      const dirty = expected.sessions["dirty-main"];
      const dirtyRun = (await server.runs()).get("dirty-main");
      const dirtyTree = await server.json(`/api/runs/${dirtyRun.id}/tree`);
      expectMetric(dirtyTree.total, dirty, "dirty topo");
      expectMetric(dirtyTree.nodes.find((n: any) => n.id === dirtyRun.id).own, dirty, "dirty cartão");
      const { startedAt: _ds, endedAt: _de, ...dirtyPanel } = dirty;
      expectMetric(sumMetrics((await server.json(`/api/runs/${dirtyRun.id}`)).byModel.map((m: any) => m.metric)), dirtyPanel, "dirty painel");
      const dirtyFin = await server.json("/api/finops?period=semana&project=f-dirty");
      // dup-main também é de f-dirty (1 chamada datada)
      expect(dirtyFin.total.calls).toBe(dirty.calls + expected.sessions["dup-main"].calls - 2);
      expect(dirtyFin.quality.undatedCalls).toBe(2);
    } finally {
      await server.stop();
    }
  }, 120_000);
});
