// F19c finops-operacoes: uma linha por execução com chamada no período; a soma das linhas é o total da página.
import { afterAll, beforeAll, expect, test } from "vitest";
import { filtra, SEM_FILTRO, soma } from "../../src/lib/operacoes";
import { finops, listRuns } from "../../src/server/metrics";
import { listTraces } from "../../src/server/traces";
import { expected, fixtures, ingest } from "../unit/helpers";

const now = new Date(expected.periods.now);
let db: any;
beforeAll(async () => {
  db = (await ingest(fixtures().configPath)).db;
}, 60_000);
afterAll(() => db?.close());

const some = (v: (number | null)[]) => (v.some((x) => x !== null) ? v.reduce<number>((a, b) => a + (b ?? 0), 0) : null);

test("FO-1: em cada período e projeto, a soma das operações é o total, e a contagem é a de execuções", () => {
  let vistas = 0;
  for (const [period, faixa] of Object.entries<any>(expected.periods.ranges))
    for (const project of [undefined, expected.periods.project, "f-tree"]) {
      const r: any = finops(db, { period: period as any, now, project, ...faixa.custom });
      const rotulo = `${period} ${project ?? "todos"}`;
      expect(Array.isArray(r.operacoes), `${rotulo}: operacoes`).toBe(true);
      const o = r.operacoes;
      vistas += o.length;
      expect(o.length, `${rotulo}: contagem`).toBe(r.total.agents);
      expect(some(o.map((x: any) => x.nanoUsd)), `${rotulo}: custo`).toBe(r.total.nanoUsd);
      expect(some(o.map((x: any) => x.tokens)), `${rotulo}: tokens`).toBe(r.total.tokens.total);
      expect(o.reduce((s: number, x: any) => s + x.missing, 0), `${rotulo}: sem custo`).toBe(r.total.missing);
      expect(o.reduce((s: number, x: any) => s + x.calls, 0), `${rotulo}: chamadas`).toBe(r.total.calls);
      for (const x of o) {
        expect(Date.parse(x.quando), `${rotulo} ${x.agente}: dentro do período`).toBeGreaterThanOrEqual(new Date(r.range.from).getTime());
        expect(Date.parse(x.quando), `${rotulo} ${x.agente}: dentro do período`).toBeLessThan(new Date(r.range.to).getTime());
      }
      expect(o.map((x: any) => x.quando), `${rotulo}: a mais recente primeiro`).toEqual(o.map((x: any) => x.quando).sort().reverse());
    }
  expect(vistas, "a fixture tem execuções").toBeGreaterThan(20);
});

test("FO-2: cada linha traz só o que a execução gastou no período (igual à parcela dela em byAgent)", () => {
  for (const [period, faixa] of Object.entries<any>(expected.periods.ranges)) {
    const r: any = finops(db, { period: period as any, now, ...faixa.custom });
    for (const o of r.operacoes) {
      const m = r.byAgent.find((x: any) => x.key === o.agente).metric;
      expect([o.nanoUsd, o.missing, o.calls, o.tokens], `${period} ${o.agente}`).toEqual([m.nanoUsd, m.missing, m.calls, m.tokens.total]);
    }
  }
});

test("FO-4: a soma de cada filtro é o valor do mesmo grupo no período: modelo, projeto e cobrança", () => {
  let divididas = 0;
  for (const [period, faixa] of Object.entries<any>(expected.periods.ranges)) {
    const r: any = finops(db, { period: period as any, now, ...faixa.custom });
    divididas += r.operacoes.filter((o: any) => o.modelos.length > 1).length;
    for (const [campo, grupo] of [["modelo", r.byModel], ["projeto", r.byProject], ["cobranca", r.byBilling]] as const)
      for (const g of grupo) {
        const l = filtra(r.operacoes, { ...SEM_FILTRO, [campo]: g.key });
        const visto = [soma(l).nanoUsd, some(l.map((o) => o.tokens)), l.reduce((s, o) => s + o.missing, 0), l.reduce((s, o) => s + o.calls, 0), l.length];
        expect(visto, `${period} ${campo} ${g.key}`).toEqual([g.metric.nanoUsd, g.metric.tokens.total, g.metric.missing, g.metric.calls, g.metric.agents]);
      }
  }
  expect(divididas, "a fixture tem execução com mais de um modelo").toBeGreaterThan(0);
});

test("FO-3: título e projeto são os da lista de Execuções, o papel é o da aba Traces, e a cobrança e os modelos são os da execução", () => {
  const r: any = finops(db, { period: "6meses", now });
  const lista = new Map(listRuns(db).map((x: any) => [x.id, x]));
  const papeis = new Map(listTraces(db, { limit: 200 } as any, now).rows.map((x: any) => [x.id, x.papel]));
  expect(new Set(r.operacoes.map((o: any) => o.papel)).size, "a fixture tem mais de um papel").toBeGreaterThan(1);
  for (const o of r.operacoes) {
    const x = lista.get(o.id)!;
    expect([o.titulo, o.projeto, o.cobranca], `execução ${o.id}`).toEqual([x.label, x.repo, x.billing]);
    if (papeis.has(o.id)) expect(o.papel, `papel de ${o.id}`).toBe(papeis.get(o.id));
    expect(o.modelos.length, `modelos de ${o.id}`).toBeGreaterThan(0);
    expect(new Set(o.modelos).size, `modelos de ${o.id} sem repetir`).toBe(o.modelos.length);
    for (const m of o.modelos) expect(r.byModel.map((y: any) => y.key), `modelo de ${o.id}`).toContain(m);
  }
});

test("FO-5: o supervisor gravado pela ingestão é supervisor aqui também, mesmo quando outra execução o chamou", () => {
  const de = (id: number) => (finops(db, { period: "6meses", now }) as any).operacoes.find((o: any) => o.id === id).papel;
  const alvo = (finops(db, { period: "6meses", now }) as any).operacoes.find((o: any) => o.papel === "worker");
  expect(alvo, "a fixture tem um worker com chamada").toBeDefined();
  const antes = db.raw.prepare("SELECT papel FROM run WHERE id = ?").get(alvo.id).papel;
  db.raw.prepare("UPDATE run SET papel = 'supervisor' WHERE id = ?").run(alvo.id);
  try {
    expect(de(alvo.id)).toBe("supervisor");
  } finally {
    db.raw.prepare("UPDATE run SET papel = ? WHERE id = ?").run(antes, alvo.id);
  }
  expect(de(alvo.id)).toBe("worker");
});
