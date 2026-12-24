// gasto-por-factory: o FinOps soma por factory com as mesmas execuções e o mesmo instante da aba Factories.
// Dados sintéticos (factories inventadas: Factory Horta, Factory Padaria), relógio fixo.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, expect, test, vi } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { finops } from "../../src/server/metrics";
import { tmp } from "./helpers";

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  let db: any;
  return { ...real, now: () => new Date("2026-12-22T22:00:00.000Z"), reply: (make: any) => Response.json(make((db ??= abre(process.env.OBS_DB!)))) };
});

const AGORA = new Date("2026-12-22T22:00:00.000Z");
const YAML = `
- id: horta
  nome: Factory Horta
  resumo: O app da horta.
  repos: [horta-app]
- id: padaria
  nome: Factory Padaria
  resumo: O site da padaria.
  repos: [padaria-site]
- id: museu
  nome: Factory Museu
  resumo: O acervo do museu.
  repos: [museu]
`;
const modulo = async (): Promise<any> => import("../../src/server/factories");
const arquivo = (texto: string) => {
  const p = join(tmp(), "factories.yaml");
  writeFileSync(p, texto);
  return p;
};
let db: Db;
const dia = (d: string) => `2026-${d}T15:00:00.000Z`;
/** Uma execução com uma chamada de `tokens` no instante `ini`. */
function run(id: number, cwd: string, ini: string, tokens = 1000 * id, model = "claude-sonnet-5-5") {
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, project, cwd, started_at, ended_at, outcome, mtime) VALUES (?, ?, 'claude-code', 'main', NULL, '', ?, ?, ?, 'done', ?)")
    .run(id, `r${id}`, cwd, ini, ini, AGORA.getTime() - 100 * 60_000);
  db.raw.prepare(`INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins)
    VALUES ('claude-code', ?, ?, ?, 'anthropic', ?, ?, 10, 0, 0, 0, 'fake.jsonl', 1, ?, '{}')`).run(`m${id}`, id, ini, model, tokens, ini);
}
const liga = (de: number, para: number) => db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'teste', 0, 'teste')").run(de, para);

beforeEach(() => {
  db = openDb(join(tmp(), `fabrica-${Math.random().toString(36).slice(2)}.db`));
  run(1, "/home/fake/horta-app", dia("12-22"));
  run(2, "/home/fake/padaria-site", dia("12-21"), 5000);
  run(3, "/home/fake/avulsa", dia("12-22"), 9000, "modelo-sem-preco");
  run(4, "/tmp/cvg-wt-abc", dia("12-10"), 7000);
  run(5, "/home/fake/museu", dia("12-02"), 3000);
  run(6, "/home/fake/horta-app", dia("12-22"), 0); // sem chamada: não cria gasto
  liga(1, 4); // o worker da horta, em pasta temporária, é da horta
});

// FAB-1 (B-1, B-2): em todo período, com e sem projeto, a soma das factories e de "sem factory" é o total do FinOps
test("FAB-1 o total por factory é o total do FinOps, em dia, semana, mês, 6 meses e intervalo, com e sem projeto", async () => {
  const { factories, lerDeclaracao, factoryDasExecucoes } = await modulo();
  const declaracao = lerDeclaracao(arquivo(YAML));
  const porFactory = (repos: Map<number, string>) => factoryDasExecucoes(db, declaracao.declaradas, repos);
  for (const period of ["dia", "semana", "mes", "6meses"] as const) {
    const r = factories(db, period, AGORA, declaracao);
    const fin = finops(db, { period, now: AGORA }, porFactory);
    const soma = (rows: any[], k: "nanoUsd") => rows.reduce((s, x) => s + (x[k] ?? 0), 0);
    expect(soma(fin.byFactory.map((x: any) => x.metric), "nanoUsd"), period).toBe(fin.total.nanoUsd);
    // B-2: cada factory declarada tem o mesmo valor que a aba Factories no mesmo instante
    for (const { key, metric } of fin.byFactory.filter((x: any) => x.key !== "sem-factory"))
      expect(metric.nanoUsd, `${period} ${key}`).toBe(r.factories.find((f: any) => f.id === key)!.nanoUsd);
    const sem = fin.byFactory.find((x: any) => x.key === "sem-factory");
    if (sem) expect(sem.metric.nanoUsd, `${period} sem factory`).toBe(r.sem.nanoUsd);
  }
  // intervalo: não há aba Factories com datas, então só a soma vale
  const intervalo = finops(db, { period: "intervalo", from: "2026-12-01", to: "2026-12-31", now: AGORA }, porFactory);
  expect(intervalo.byFactory.reduce((s: number, x: any) => s + (x.metric.nanoUsd ?? 0), 0)).toBe(intervalo.total.nanoUsd);
});

// FAB-2 (B-1): com projeto escolhido, a soma das linhas por factory ainda é o total do topo
test("FAB-2 com projeto escolhido, a soma por factory é o total filtrado", async () => {
  const { lerDeclaracao, factoryDasExecucoes } = await modulo();
  const declaracao = lerDeclaracao(arquivo(YAML));
  const fac = (repos: Map<number, string>) => factoryDasExecucoes(db, declaracao.declaradas, repos);
  for (const project of ["horta-app", "museu"]) {
    const r = finops(db, { period: "6meses", now: AGORA, project }, fac);
    expect(r.byFactory.reduce((s: number, x: any) => s + (x.metric.nanoUsd ?? 0), 0), project).toBe(r.total.nanoUsd);
  }
});

// FAB-3 (B-1, B-2): nome, ordem e a chave de "sem factory"; sem declaração, tudo cai em "sem-factory" sem erro
test("FAB-3 cada linha traz key e nome sem o prefixo; mais cara primeiro; sem declaração tudo é sem factory", async () => {
  const { lerDeclaracao, factoryDasExecucoes } = await modulo();
  const declaracao = lerDeclaracao(arquivo(YAML));
  const nomes = new Map<string, string>(declaracao.declaradas.map((d: any): [string, string] => [d.id, d.nome.replace(/^Factory /, "")]));
  const r = finops(db, { period: "mes", now: AGORA }, (repos) => factoryDasExecucoes(db, declaracao.declaradas, repos), nomes);
  // a ordem é a do custo: o nome vem do factories.yaml sem o prefixo "Factory "
  expect(Object.fromEntries(r.byFactory.map((x: any) => [x.key, x.nome]))).toEqual({ "sem-factory": "Sem factory", horta: "Horta", padaria: "Padaria", museu: "Museu" });
  const nanos = r.byFactory.map((x: any) => x.metric.nanoUsd);
  expect(nanos).toEqual([...nanos].sort((a: number, b: number) => b - a));
  const semDeclaracao = finops(db, { period: "mes", now: AGORA }, () => new Map());
  expect(semDeclaracao.byFactory.map((x: any) => x.key)).toEqual(["sem-factory"]);
  expect(semDeclaracao.byFactory[0].metric.nanoUsd).toBe(semDeclaracao.total.nanoUsd);
});
