// F69 leitura-em-resumo (folha A): a resposta de /api/ingest traz `leitura` e continua trazendo os campos antigos; até 50 KB com 10 mil avisos;
// o aviso do Orca só entra depois de 120 s (R-18, R-21, A-7, A-9). Sem build: a rota roda direto, com o banco e o relógio fixos. Dados inventados.
import { join } from "node:path";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { GET } from "../../src/app/api/ingest/route";
import { ingest, config, tmp } from "./helpers";

// o vigia do runtime apagaria dados sintéticos: a rota usa o banco aberto direto e o config do teste
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  const { loadConfig: carrega } = await import("../../src/server/config");
  let db: any;
  return {
    ...real,
    runtime: () => ({ db: (db ??= abre(process.env.OBS_DB!)), config: carrega(process.env.OBS_CONFIG!) }),
    reply: (make: any) => Response.json(make((db ??= abre(process.env.OBS_DB!)))),
  };
});

const T0 = "2026-12-22T21:00:00.000Z";
const depois = (s: number) => new Date(Date.parse(T0) + s * 1000).toISOString();
const antes = { OBS_CONFIG: process.env.OBS_CONFIG, OBS_DB: process.env.OBS_DB, OBS_NOW: process.env.OBS_NOW };
let db: any;

beforeAll(async () => {
  const dir = tmp();
  const dbPath = join(dir, "obs.db");
  ({ db } = await ingest(config(dir), dbPath));
  process.env.OBS_CONFIG = config(dir);
  process.env.OBS_DB = dbPath;
  db.raw.prepare("INSERT OR REPLACE INTO meta VALUES ('last_ingest', ?)").run(JSON.stringify({ at: T0, linesRead: 0 }));
});
afterAll(() => {
  for (const [k, v] of Object.entries(antes)) (v === undefined ? delete process.env[k] : (process.env[k] = v));
});

const resposta = async (agora: string) => {
  process.env.OBS_NOW = agora;
  return GET();
};

test("R-18 / A-7: a resposta tem `leitura` e os campos antigos, que ficam nesta folha", async () => {
  const corpo = await (await resposta(depois(10))).json();
  expect(corpo.leitura).toEqual(expect.objectContaining({ situacao: expect.any(Object), fontes: expect.any(Array), total: expect.any(Object), avisos: expect.any(Array), confianca: expect.any(Object) }));
  expect(corpo).toEqual(expect.objectContaining({ files: expect.any(Number), linesRead: expect.any(Number), ignored: expect.any(Number), lastAt: expect.anything(), issues: expect.any(Array), conversas: expect.any(Object) }));
});

test("R-18 / A-7: com 10 mil avisos (e 3 pela metade), a resposta inteira tem até 50 KB", async () => {
  const linhas = [];
  for (let i = 1; i <= 10_000; i++) linhas.push(`('/home/ana/p/s${i % 40}.jsonl', ${i}, 'tipo desconhecido: tipo_x', 1)`);
  db.raw.exec(`INSERT INTO ingest_issue VALUES ${linhas.join(",")}`);
  db.raw.exec("INSERT INTO ingest_issue VALUES ('/home/ana/p/q.jsonl', 1, 'json inválido', 1), ('/home/ana/p/q.jsonl', 2, 'json inválido', 1), ('/home/ana/p/q.jsonl', 3, 'json inválido', 1)");
  const texto = await (await resposta(depois(10))).text();
  expect(Buffer.byteLength(texto, "utf8")).toBeLessThanOrEqual(50 * 1024); // 10 mil linhas de `issues` passam de 1 MB: o corte fica nesta folha
});

test("R-21 / A-9: o Orca só aparece na resposta depois de 120 s; o aviso leva a hora da 1ª falha", async () => {
  db.raw.exec("DELETE FROM ingest_issue");
  db.raw.exec(`INSERT OR REPLACE INTO meta VALUES ('orca_error_since', '${T0}')`);

  const aos119 = await (await resposta(depois(119))).json();
  expect(aos119.issues.some((i: any) => String(i.reason).includes("Orca"))).toBe(false);
  expect(aos119.leitura.situacao.tipo).not.toBe("orca");

  // a última volta foi há 21 s (121 - 100): sem isso, aos 121 s a situação seria `parada`, que é mais grave que `orca`
  db.raw.prepare("INSERT OR REPLACE INTO meta VALUES ('last_ingest', ?)").run(JSON.stringify({ at: depois(100), linesRead: 0 }));
  const aos121 = await (await resposta(depois(121))).json();
  expect(aos121.issues.find((i: any) => i.path === "orca")?.reason).toContain("Orca indisponível");
  expect(aos121.leitura.situacao).toEqual({ tipo: "orca", desde: T0 });

  db.raw.exec("DELETE FROM meta WHERE key = 'orca_error_since'"); // a primeira leitura que dá certo
  const depoisDeCerto = await (await resposta(depois(121))).json();
  expect(depoisDeCerto.leitura.situacao.tipo).not.toBe("orca");
});
