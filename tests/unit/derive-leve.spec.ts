// derive-leve: a leitura das sessões não refaz, a cada volta, a busca de quem abriu cada executor em todos os resultados.
// Na base real (22/12: 1.549 executores, 16.633 resultados) uma volta levava de 5 a 24 s e a thread usava um processador inteiro.
// O tempo medido é o de CPU do processo, não o de relógio: a máquina cheia não muda o resultado.
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { openDb, type Db } from "../../src/server/db";
import { derive } from "../../src/server/derive";
import * as ingest from "../../src/server/ingest";
import { config, tmp } from "./helpers";

const T0 = Date.UTC(2026, 11, 10, 0, 0, 0);
const at = (s: number) => new Date(T0 + s * 1000).toISOString();

/** Banco com `executores` do loop já encerrados, um supervisor e `resultados` de ferramenta longos; um em cada quatro executores é citado. */
function banco(executores: number, resultados: number) {
  const dir = tmp();
  const cfg = loadConfig(config(dir));
  const db = openDb(join(dir, "obs.db"));
  const run = db.raw.prepare("INSERT INTO run (external_id, source, kind, cwd, project, task_id, started_at, ended_at, name) VALUES (?, 'claude-code', 'main', ?, 'p', ?, ?, ?, ?)");
  const evento = db.raw.prepare("INSERT INTO event (run_id, type, name, ts, ref, body, src_path, src_line, read_at, key) VALUES (?, ?, ?, ?, ?, ?, 'sup.jsonl', ?, '2026-12-10', ?)");
  let linha = 0;
  const grava = (sup: number, tipo: string, nome: string | null, ts: string, ref: string, corpo: string) => evento.run(sup, tipo, nome, ts, ref, corpo, ++linha, `k${linha}`);
  db.raw.exec("BEGIN");
  const sup = Number(run.run("sup", "/w/proj", null, at(0), at(9e6), "sup").lastInsertRowid);
  const enchimento = "linha de saída de um comando qualquer, sem pasta nem folha\n".repeat(30);
  for (let i = 0; i < executores; i++) run.run(`ex${i}`, `/tmp/x/cvg-wt-ex${i}`, `T-20261210-folha${i}-${1000 + i}`, at(i * 100 + 10), at(i * 100 + 40), `ex${i}`);
  for (let i = 0; i < resultados; i++) {
    const alvo = i % 4 === 0 && i / 4 < executores ? `isolation: worktree /tmp/x/cvg-wt-ex${i / 4}\n` : `worktree removed em /tmp/x/cvg-wt-outra${i}\n`;
    const quando = i % 4 === 0 ? (i / 4) * 100 : 8e6 + i;
    grava(sup, "tool_call", "Bash", at(quando), `r${i}`, '{"command":"ls"}');
    grava(sup, "tool_result", null, at(quando + 60), `r${i}`, enchimento + alvo + enchimento);
  }
  db.raw.exec("COMMIT");
  return { db, cfg };
}
const ligados = (db: Db) => Number((db.raw.prepare("SELECT count(*) AS n FROM edge WHERE origin = 'loop'").get() as { n: number }).n);
function cpuMs(f: () => void) {
  const antes = process.cpuUsage();
  f();
  const { user, system } = process.cpuUsage(antes);
  return (user + system) / 1000;
}

test("DL-1: o custo de achar quem abriu cada executor não multiplica executores por resultados", () => {
  const { db, cfg } = banco(300, 2_000);
  const ms = cpuMs(() => derive(db, cfg, null));
  expect(ligados(db), "executores ligados").toBe(300);
  expect(ms, "ms de CPU de uma volta com 300 executores e 2.000 resultados").toBeLessThan(1_000);
  db.close();
}, 120_000);

test("DL-2: refazer a volta dá as mesmas ligações, com a mesma prova", () => {
  const { db, cfg } = banco(60, 400);
  const foto = () => JSON.stringify(db.raw.prepare("SELECT from_id, to_id, kind, origin, evidence, inferred FROM edge ORDER BY 1, 2, 3, 4").all());
  derive(db, cfg, null);
  const primeira = foto();
  derive(db, cfg, null);
  expect(foto()).toBe(primeira);
  expect(ligados(db), "executores ligados").toBe(60);
  db.close();
});

test("DL-3: volta cara espera quatro vezes a duração dela; volta barata, só o que foi pedido", () => {
  const esperaDoDerive = (ingest as any).esperaDoDerive as (duracaoMs: number, pedida: number) => number;
  expect(typeof esperaDoDerive, "esperaDoDerive existe").toBe("function");
  expect(esperaDoDerive(12_000, 20_000)).toBe(48_000);
  expect(esperaDoDerive(12_000, 0), "execução nova também espera depois de uma volta cara").toBe(48_000);
  expect(esperaDoDerive(100, 20_000)).toBe(20_000);
  expect(esperaDoDerive(100, 0), "volta barata não atrasa execução nova").toBe(0);
});
