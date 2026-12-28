// F5f vigia-barato: o vigia parado gasta pouca CPU (compara o stat antes de abrir o arquivo) e nenhuma linha nova se perde.
// 3.000 arquivos sintéticos (nenhum dado real). Mensagem esperada na base: VB-1 "CPU média do vigia parado em 30 s (%): expected 1x.x to be less than 5";
// VB-2 a VB-6 já passam na base: são as guardas do que o vigia não pode perder.
import { appendFileSync, mkdirSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { openDb } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import { watch } from "../../src/server/watch";
import { asstRow, config, tmp, writeLines } from "./helpers";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MODEL = "claude-sonnet-5-5";
const row = (session: string, id: string, minuto = 0) => asstRow(session, `2026-12-10T10:${String(minuto).padStart(2, "0")}:00.000Z`, id, MODEL, 10, 5);
const usages = (db: any) => Number(db.raw.prepare("SELECT count(*) AS n FROM usage").get().n);

function arvore(n: number) {
  const dir = tmp();
  const cfgPath = config(dir);
  for (let i = 0; i < n; i++) writeLines(join(dir, "claude", `proj${i % 30}`, `s${i}.jsonl`), [row(`s${i}`, `m${i}`)]);
  const cfg = loadConfig(cfgPath);
  const db = openDb(join(dir, "obs.db"));
  return { dir, cfg, db };
}

test("VB-1: com 3.000 arquivos parados o vigia gasta menos de 5% de CPU em média, medido por 30 s", async () => {
  const { cfg, db } = arvore(3000);
  await ingestAll(db, cfg);
  const para = watch(db, { ...cfg, orca_bin: null }, () => {});
  try {
    await sleep(3000); // o primeiro ciclo do vigia já passou
    const antes = process.cpuUsage();
    const t0 = performance.now();
    await sleep(30_000);
    const gasto = process.cpuUsage(antes);
    const pct = ((gasto.user + gasto.system) / 1000 / (performance.now() - t0)) * 100;
    expect(pct, `CPU média do vigia parado em 30 s (%)`).toBeLessThan(5);
  } finally {
    para();
  }
}, 120_000);

test("VB-2: uma linha nova num arquivo já lido aparece em menos de 3 s", async () => {
  const { dir, cfg, db } = arvore(300);
  await ingestAll(db, cfg);
  const vistos: number[] = [];
  const para = watch(db, { ...cfg, orca_bin: null }, (ids) => vistos.push(...ids));
  try {
    await sleep(2500);
    vistos.length = 0;
    const t0 = performance.now();
    appendFileSync(join(dir, "claude", "proj0", "s0.jsonl"), JSON.stringify(row("s0", "nova", 1)) + "\n");
    while (usages(db) < 301 && performance.now() - t0 < 6000) await sleep(50);
    const ms = performance.now() - t0;
    expect(usages(db), "chamadas depois da linha nova").toBe(301);
    expect(ms, `ms até a linha nova aparecer`).toBeLessThan(3000);
    expect(vistos.length, "aviso de execução alterada").toBeGreaterThan(0);
  } finally {
    para();
  }
}, 60_000);

test("VB-3: várias linhas novas em ciclos seguidos, nenhuma se perde", async () => {
  const { dir, cfg, db } = arvore(200);
  await ingestAll(db, cfg);
  const arq = join(dir, "claude", "proj1", "s1.jsonl");
  for (let k = 0; k < 4; k++) {
    appendFileSync(arq, JSON.stringify(row("s1", `extra${k}`, 2 + k)) + "\n");
    await ingestAll(db, cfg);
  }
  expect(usages(db)).toBe(204);
  // o mesmo arquivo crescendo entre dois ciclos sem o tamanho ou a hora mudarem de forma visível não existe: a hora é a do arquivo
  const t = new Date(Date.now() + 5000);
  appendFileSync(arq, JSON.stringify(row("s1", "ultima", 9)) + "\n");
  utimesSync(arq, t, t);
  await ingestAll(db, cfg);
  expect(usages(db)).toBe(205);
});

test("VB-4: o .meta.json de um subagente é relido quando muda, mesmo com o transcript parado", async () => {
  const dir = tmp();
  const cfgPath = config(dir);
  const sub = join(dir, "claude", "projA", "sessao1", "subagents", "agent-x1.jsonl");
  writeLines(sub, [row("agent-x1", "mx1")]);
  const meta = sub.replace(/\.jsonl$/, ".meta.json");
  writeFileSync(meta, JSON.stringify({ agentType: "worker", description: "primeira", toolUseId: "toolu_1" }));
  const cfg = loadConfig(cfgPath);
  const db = openDb(join(dir, "obs.db"));
  await ingestAll(db, cfg);
  const titulo = () => (db.raw.prepare("SELECT title FROM run WHERE external_id = 'agent-x1'").get() as any)?.title;
  expect(titulo()).toBe("primeira");
  await ingestAll(db, cfg);
  writeFileSync(meta, JSON.stringify({ agentType: "worker", description: "segunda, mais longa", toolUseId: "toolu_1" }));
  await ingestAll(db, cfg);
  expect(titulo()).toBe("segunda, mais longa");
});

test("VB-5: arquivo apagado marca a origem removida e, se volta, deixa de estar removida", async () => {
  const { dir, cfg, db } = arvore(50);
  await ingestAll(db, cfg);
  const arq = join(dir, "claude", "proj2", "s2.jsonl");
  const removido = () => Number((db.raw.prepare("SELECT removed FROM cursor WHERE path LIKE '%s2.jsonl'").get() as any).removed);
  expect(removido()).toBe(0);
  rmSync(arq);
  await ingestAll(db, cfg);
  expect(removido()).toBe(1);
  expect(Number((db.raw.prepare("SELECT origin_removed AS o FROM run WHERE external_id = 's2'").get() as any).o)).toBe(1);
  writeLines(arq, [row("s2", "m2")]);
  await ingestAll(db, cfg);
  expect(removido()).toBe(0);
});

test("VB-6: symlink para um arquivo fora da raiz continua ignorado", async () => {
  const { dir, cfg, db } = arvore(20);
  const fora = join(tmp(), "fora.jsonl");
  writeLines(fora, [row("fora", "mfora")]);
  mkdirSync(join(dir, "claude", "proj0"), { recursive: true });
  symlinkSync(fora, join(dir, "claude", "proj0", "ligado.jsonl"));
  await ingestAll(db, cfg);
  await ingestAll(db, cfg);
  expect(usages(db), "o symlink de fora não entra").toBe(20);
});
