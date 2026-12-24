// fonte-por-factory: a fonte de cada valor do cartão "Por factory" é o mesmo recorte que a soma: `factory` filtra as
// chamadas depois da consulta, com a mesma `factoryDasExecucoes`. Factories inventadas, relógio fixo, sem `run_id IN`.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, expect, test } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { sources } from "../../src/server/metrics";
import { tmp } from "./helpers";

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
`;
const dia = (d: string) => `2026-${d}T15:00:00.000Z`;
let db: Db;

/** Uma execução com uma chamada; a linha de origem é só dela (`fake-<id>.jsonl`), para as linhas não se repetirem. */
function run(id: number, cwd: string, ini: string, tokens = 1000 * id) {
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, project, cwd, started_at, ended_at, outcome, mtime) VALUES (?, ?, 'claude-code', 'main', NULL, '', ?, ?, ?, 'done', ?)")
    .run(id, `r${id}`, cwd, ini, ini, AGORA.getTime() - 100 * 60_000);
  const origins = JSON.stringify({ usage: [`fake-${id}.jsonl`, 1, ini] });
  db.raw.prepare(`INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins)
    VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-sonnet-5-5', ?, 10, 0, 0, 0, ?, 1, ?, ?)`).run(`m${id}`, id, ini, tokens, `fake-${id}.jsonl`, ini, origins);
}
const liga = (de: number, para: number) => db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'teste', 0, 'teste')").run(de, para);
const arquivo = () => {
  const p = join(tmp(), "factories.yaml");
  writeFileSync(p, YAML);
  return p;
};
const chaves = (items: { sourcePath: string; line: number }[]) => items.map((i) => `${i.sourcePath}:${i.line}`);

beforeEach(async () => {
  db = openDb(join(tmp(), `fonte-${Math.random().toString(36).slice(2)}.db`));
  run(1, "/home/fake/horta-app", dia("12-22"));
  run(2, "/tmp/cvg-wt-abc", dia("12-10"), 7000); // worker da horta, em pasta temporária
  run(3, "/home/fake/padaria-site", dia("12-21"), 5000);
  run(4, "/home/fake/avulsa", dia("12-22"), 9000); // sem factory
  liga(1, 2);
});

async function fabrica() {
  const { factoryDasExecucoes, lerDeclaracao } = await import("../../src/server/factories");
  const declaradas = lerDeclaracao(arquivo()).declaradas;
  return (repos: Map<number, string>) => factoryDasExecucoes(db, declaradas, repos);
}

// FPF-1 (R-15, A-8): as fontes de cada factory mais as de "Sem factory" são as do total do período: sem sobra e sem repetição
test("FPF-1 a fonte de cada factory, somada à de Sem factory, é a fonte do total do período", async () => {
  const porFactory = await fabrica();
  for (const period of ["dia", "semana", "mes", "6meses"] as const) {
    const total = chaves(sources(db, { field: "usd", finops: { period, now: AGORA } }, porFactory).items as any);
    const chavesDasFactories = ["horta", "padaria", "sem-factory"].map((factory) =>
      chaves(sources(db, { field: "usd", finops: { period, now: AGORA, factory } }, porFactory).items as any));
    expect(chavesDasFactories.flat().sort(), period).toEqual([...total].sort());
    expect(new Set(chavesDasFactories.flat()).size, `${period}: sem repetição`).toBe(total.length);
  }
  // a factory de cada linha: a horta tem a própria e a do worker dela, a Sem factory tem a execução avulsa
  expect(chaves(sources(db, { field: "usd", finops: { period: "mes", now: AGORA, factory: "horta" } }, porFactory).items as any)).toEqual(["fake-1.jsonl:1", "fake-2.jsonl:1"]);
  expect(chaves(sources(db, { field: "usd", finops: { period: "mes", now: AGORA, factory: "sem-factory" } }, porFactory).items as any)).toEqual(["fake-4.jsonl:1"]);
});

// FPF-2 (R-15): id que não existe devolve lista vazia, sem erro
test("FPF-2 factory que não existe no período devolve lista vazia", async () => {
  const porFactory = await fabrica();
  const r = sources(db, { field: "usd", finops: { period: "mes", now: AGORA, factory: "nao-existe" } }, porFactory);
  expect(r.items).toEqual([]);
});

// FPF-3 (R-15): sem a função de factoria, toda chamada é de "sem-factory"; a consulta não lê `run_id IN`
test("FPF-3 sem a função de factoria, tudo é sem-factory", () => {
  const r = sources(db, { field: "usd", finops: { period: "mes", now: AGORA, factory: "sem-factory" } });
  expect(chaves(r.items as any)).toEqual(["fake-1.jsonl:1", "fake-2.jsonl:1", "fake-3.jsonl:1", "fake-4.jsonl:1"]);
});
