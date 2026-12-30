// Dados INVENTADOS (Cerâmica Aurora). As horas de agente do dia e do período saem dos mesmos minutos inteiros por hora do mapa.
// São Paulo é UTC-3: 02:58:30Z de 22/12 é 23:58:30 de 21/12.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { montaContas, trabalhoDeAgente } from "../../src/server/tokenomics";
import { tmp } from "./helpers";

// execução: [id, projeto, começo, fim] (pausa de até 10 min: um intervalo só)
const EXECUCOES: [number, string, string, string][] = [
  [1, "ceramica", "2026-12-21T15:00:00Z", "2026-12-21T15:03:30Z"], // 3,5 min → 4
  [2, "ceramica", "2026-12-21T17:00:00Z", "2026-12-21T17:03:30Z"], // 3,5 min → 4
  [3, "ceramica", "2026-12-22T02:58:30Z", "2026-12-22T03:02:00Z"], // cruza a meia-noite: 1,5 → 2 em 21/12; 2 em 22/12
  [4, "avulso", "2026-12-22T15:00:00Z", "2026-12-22T15:07:00Z"], // sem factory: 7
];

let db: Db;
let contas: ReturnType<typeof montaContas>;
const anteriores: Record<string, string | undefined> = {};

beforeAll(() => {
  const dir = tmp();
  writeFileSync(join(dir, "factories.yaml"), ["- id: ceramica", "  nome: Cerâmica Aurora", "  resumo: Factory de teste.", "  repos: [ceramica]", ""].join("\n"));
  for (const k of ["OBS_FACTORIES", "FABRICA_DESEMPENHO_DIR"]) anteriores[k] = process.env[k];
  process.env.OBS_FACTORIES = join(dir, "factories.yaml");
  process.env.FABRICA_DESEMPENHO_DIR = dir;

  db = openDb(join(dir, "obs.db"));
  const run = db.raw.prepare("INSERT INTO run (id, external_id, source, kind, project, cwd) VALUES (?,?,?,?,?,?)");
  const uso = db.raw.prepare(
    "INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES ('teste',?,?,?,'anthropic','claude-sonnet-5-6',1,0,0,0,0,'teste.jsonl',?,?,'[]')",
  );
  let n = 0;
  for (const [id, projeto, ...instantes] of EXECUCOES) {
    run.run(id, `r${id}`, "claude-code", "session", projeto, `/t/orca/workspaces/${projeto}`);
    for (const ts of instantes) uso.run(`m${++n}`, id, ts, n, "2026-12-23T18:00:00Z");
  }
  contas = montaContas(db, new Date("2026-12-23T18:00:00Z"));
});

afterAll(() => {
  db?.close();
  for (const [k, v] of Object.entries(anteriores)) (v === undefined ? delete process.env[k] : (process.env[k] = v));
});

const minutosDoMapa = (factory: string, dia: string): number => (contas.horasDoDia[factory]?.[dia] ?? []).reduce((s, m) => s + m, 0);
const horas = (dia: string, factory: string) => contas.dias.find((d) => d.dia === dia && d.factory === factory)?.horasAgente;

describe("horas de agente arredondadas uma vez", () => {
  test("B-1: o total do dia é a soma das células do mapa, por factory e em todas", () => {
    expect([minutosDoMapa("ceramica", "2026-12-21"), minutosDoMapa("ceramica", "2026-12-22")]).toEqual([10, 2]);
    expect(horas("2026-12-21", "ceramica")).toBe(10 / 60);
    expect(horas("2026-12-21", "todas")).toBe(10 / 60);
    expect(horas("2026-12-22", "ceramica")).toBe(2 / 60);
    expect(horas("2026-12-22", "sem-factory")).toBe(7 / 60);
    expect(horas("2026-12-22", "todas")).toBe(9 / 60);
  });

  test("B-1: o total do período soma os totais dos dias e bate com o mapa", () => {
    const periodo = contas.dias.filter((d) => d.factory === "todas").reduce((s, d) => s + (d.horasAgente ?? 0), 0);
    expect(periodo).toBeCloseTo(19 / 60, 10);
  });

  test("B-2: a conta dos intervalos não muda (17,5 min somados; 19 no mapa só pelo arredondamento de cada hora)", () => {
    const trecho = { from: new Date("2026-12-21T03:00:00Z"), to: new Date("2026-12-23T03:00:00Z") };
    const ms = Object.values(trabalhoDeAgente(db, trecho, new Map())).reduce((s, v) => s + v, 0);
    expect(ms).toBe(17.5 * 60_000);
    const relogio = contas.dias.find((d) => d.dia === "2026-12-22" && d.factory === "todas");
    // 22/12: 2 + 7 = 9 min, sem sobreposição: relógio 0,15 h → 0,2 (uma casa, como antes)
    expect(relogio?.horasRelogio).toBe(0.2);
    expect(horas("2026-12-23", "todas")).toBeNull();
  });
});
