// F3 finops-nomes (API): "Por agente" ganha o nome legível e "Por projeto" agrupa pastas temporárias, sem mudar nenhum número.
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { finops, listRuns, sources } from "../../src/server/metrics";
import { expected, fixtures, ingest, sumMetrics, TOKEN_KEYS } from "../unit/helpers";

const now = new Date(expected.periods.now);
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const ID_UUID = "3f2c1e9a-0b7d-4c55-9d1e-7a6b5c4d3e2f";
const Q = { period: "6meses" as const, now };
let db: any;
let antes: any;
beforeAll(async () => {
  db = (await ingest(fixtures().configPath)).db;
  antes = finops(db, Q);
  const sql = (q: string, ...a: unknown[]) => db.raw.prepare(q).run(...a);
  // muitas pastas temporárias de worktree, cada uma com nome próprio (como nos dados reais)
  sql("UPDATE run SET project = '-home-u--cache-cvg-wt-aaaa', cwd = '/home/u/.cache/cvg-wt-aaaa' WHERE project = 'f-bill'");
  sql("UPDATE run SET project = '-home-u--cache-cvg-wt-bbbb', cwd = '/home/u/.cache/cvg-wt-bbbb' WHERE project = 'f-dirty'");
  sql("UPDATE run SET project = '-home-u--cache-cvg-judge-cccc', cwd = '/home/u/.cache/cvg-judge-cccc' WHERE project = 'f-sec'");
  // um agente cujo id é um UUID, e dois com o mesmo nome
  sql("UPDATE run SET external_id = ? WHERE external_id = 'agent-six-1'", ID_UUID);
  sql("UPDATE run SET name = 'Mesmo nome', title = 'Mesmo nome' WHERE external_id IN ('agent-sup-a', 'agent-sup-b')");
});
afterAll(() => db?.close());

const total = (r: any) => ({ calls: r.total.calls, missing: r.total.missing, nanoUsd: r.total.nanoUsd, tokens: Object.fromEntries(TOKEN_KEYS.map((k) => [k, r.total.tokens[k]])) });

describe("FinOps: nomes e grupos", () => {
  test("N-1: pastas temporárias de worktree viram um grupo 'cópia temporária'; a soma dos grupos é o total e o total não muda", () => {
    const r: any = finops(db, Q);
    const keys = r.byProject.map((x: any) => x.key);
    expect(keys.filter((k: string) => /cvg-wt|cvg-judge/.test(k)), "nenhuma pasta temporária solta").toEqual([]);
    expect(keys).toContain("cópia temporária");
    expect(new Set(keys).size, "um grupo por nome").toBe(keys.length);
    expect(sumMetrics(r.byProject.map((x: any) => x.metric).filter((m: any) => m.calls > 0)), "soma dos grupos = total").toEqual(total(r));
    expect(total(r), "o total antes e depois é o mesmo").toEqual(total(antes));
    const grupo = r.byProject.find((x: any) => x.key === "cópia temporária").metric;
    const soltos = antes.byProject.filter((x: any) => ["f-bill", "f-dirty", "f-sec"].includes(x.key)).map((x: any) => x.metric).filter((m: any) => m.calls > 0);
    expect(grupo.calls).toBe(sumMetrics(soltos).calls);
    expect(grupo.nanoUsd).toBe(sumMetrics(soltos).nanoUsd);
  });

  test("N-2: cada linha de 'Por agente' leva o nome legível da execução (o mesmo da lista), nunca o UUID", () => {
    const r: any = finops(db, Q);
    const porId = new Map<string, number>(db.raw.prepare("SELECT id, external_id FROM run").all().map((x: any) => [x.external_id, x.id]));
    const rotulo = new Map<number, string>(listRuns(db).map((x: any) => [x.id, x.label]));
    for (const row of r.byAgent) {
      expect(typeof row.name, `${row.key} tem name`).toBe("string");
      expect(row.name, `${row.key} sem UUID`).not.toMatch(UUID);
      expect(row.name.length).toBeGreaterThan(0);
      expect(row.name.startsWith(rotulo.get(porId.get(row.key)!)!), `${row.key}: nome da lista`).toBe(true);
    }
    const linha = r.byAgent.find((x: any) => x.key === ID_UUID);
    expect(linha, "o agente de id UUID continua com a chave original").toBeDefined();
    expect(linha.name).not.toContain(ID_UUID);
    expect(total(r), "o total não muda").toEqual(total(antes));
  });

  test("N-3: nomes iguais levam a hora de início (regra 2.4) e ficam distintos", () => {
    const r: any = finops(db, Q);
    const a = r.byAgent.find((x: any) => x.key === "agent-sup-a").name;
    const b = r.byAgent.find((x: any) => x.key === "agent-sup-b").name;
    expect(a).toContain("Mesmo nome");
    expect(b).toContain("Mesmo nome");
    expect(a).not.toBe(b);
    expect(a).toMatch(/ · /);
    const nomes = r.byAgent.map((x: any) => x.name);
    expect(new Set(nomes).size, "todo nome é único").toBe(nomes.length);
  });

  test("N-4: o filtro de projeto aceita o grupo e continua aceitando o nome cru", () => {
    const grupo: any = finops(db, { ...Q, project: "cópia temporária" });
    expect(grupo.total.calls).toBe(antes.byProject.filter((x: any) => ["f-bill", "f-dirty", "f-sec"].includes(x.key)).reduce((s: number, x: any) => s + x.metric.calls, 0));
    expect(grupo.byProject.map((x: any) => x.key)).toEqual(["cópia temporária"]);
    const cru: any = finops(db, { ...Q, project: "-home-u--cache-cvg-wt-aaaa" });
    expect(cru.total.calls).toBe(antes.byProject.find((x: any) => x.key === "f-bill").metric.calls);
    const normal: any = finops(db, { ...Q, project: "f-solo" });
    expect(normal.total.calls).toBe(antes.byProject.find((x: any) => x.key === "f-solo").metric.calls);
  });

  test("N-5: a fonte de um número do grupo vem das execuções do grupo", () => {
    const fonte = (project: string) => sources(db, { field: "usd", finops: { ...Q, project } }).items.length;
    const soma = ["-home-u--cache-cvg-wt-aaaa", "-home-u--cache-cvg-wt-bbbb", "-home-u--cache-cvg-judge-cccc"].reduce((s, p) => s + fonte(p), 0);
    expect(soma).toBeGreaterThan(0);
    expect(fonte("cópia temporária")).toBe(soma);
  });
});
