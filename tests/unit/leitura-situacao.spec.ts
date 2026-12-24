// F69 leitura-em-resumo (folha A): a situação da leitura por ordem de gravidade, e a hora da 1ª falha do Orca (R-21, A-9). Dados inventados.
import { expect, test } from "vitest";
import { orcaParadoDesde } from "../../src/lib/fontes";
import { loadConfig } from "../../src/server/config";
import { leitura } from "../../src/server/fontes";
import { config, ingest, tmp } from "./helpers";

const T0 = "2026-12-22T21:00:00.000Z"; // hora inventada da última volta e da 1ª falha
const depois = (segundos: number) => new Date(Date.parse(T0) + segundos * 1000);

test("R-21 / A-9: o Orca só aparece depois de mais de 120 s; 119 s não avisa, 121 s avisa com a hora da 1ª falha", () => {
  expect(orcaParadoDesde(T0, depois(119))).toBeNull();
  expect(orcaParadoDesde(T0, depois(120))).toBeNull(); // "mais de 2 minutos": exatos 120 s ainda não
  expect(orcaParadoDesde(T0, depois(121))).toBe(T0);
  expect(orcaParadoDesde(null, depois(500))).toBeNull();
});

async function lida(over: Record<string, unknown> = {}) {
  const dir = tmp();
  const { db } = await ingest(config(dir));
  db.raw.prepare("INSERT OR REPLACE INTO meta VALUES ('last_ingest', ?)").run(JSON.stringify({ at: T0, linesRead: 0 }));
  // a pasta de sessões é a de `config()`, que já existe: a fonte Claude não conta como sumida
  const cfg = { ...loadConfig(config(dir)), ...over };
  return { db, cfg };
}

const arquivo = (db: any, n: number) =>
  db.raw.exec(`INSERT INTO cursor (path, inode, size, mtime, offset, line, state, updated_at) VALUES ('/nao/existe/p/s${n}.jsonl', ${n}, 100, ${Date.parse(T0)}, 100, 3, 'ok', '${T0}')`);

test("B-1 / A-5: a situação é a mais grave: parada, sumiu, não abriu, Orca, primeira, vazio e, por último, em dia", async () => {
  const { db, cfg } = await lida();
  const agora = depois(10);
  const situa = (a = agora) => leitura(db, cfg, a).situacao;

  expect(situa()).toEqual({ tipo: "vazio" }); // nenhum arquivo ainda

  arquivo(db, 1);
  expect(situa()).toEqual({ tipo: "em-dia", quando: T0 }); // um arquivo, e a volta é recente

  // Orca parado há 130 s: vence o em-dia
  db.raw.exec(`INSERT INTO meta VALUES ('orca_error_since', '${new Date(Date.parse(T0) - 130_000).toISOString()}')`);
  expect(situa()).toEqual({ tipo: "orca", desde: new Date(Date.parse(T0) - 130_000).toISOString() });

  // arquivo que não abriu: vence o Orca
  db.raw.exec("INSERT INTO ingest_issue VALUES ('/nao/existe/p/s1.jsonl', 1, 'falha ao ler o arquivo (EACCES)', 0)");
  expect(situa()).toEqual({ tipo: "nao-abriu", quantos: 1 });

  // pasta que sumiu: vence o não abriu
  expect(leitura(db, { ...cfg, claude_projects: "/nao/existe" }, agora).situacao).toEqual({ tipo: "sumiu", fonte: "claude" });

  // última volta há 121 s: vence tudo
  expect(leitura(db, cfg, depois(121)).situacao).toEqual({ tipo: "parada", desde: T0 });
  // 119 s: ainda não está parada; cai no não abriu
  expect(leitura(db, cfg, depois(119)).situacao).toEqual({ tipo: "nao-abriu", quantos: 1 });
});

test("B-1 / A-5: sem nenhuma volta concluída, o Orca fora do ar vence a primeira leitura; sem arquivo nem Orca, é vazio", async () => {
  const { db, cfg } = await lida();
  db.raw.exec("DELETE FROM meta WHERE key = 'last_ingest'");
  arquivo(db, 1);
  expect(leitura(db, cfg, agora0()).situacao).toEqual({ tipo: "primeira", quantos: 1 });

  db.raw.exec(`INSERT INTO meta VALUES ('orca_error_since', '${new Date(Date.parse(T0) - 130_000).toISOString()}')`);
  expect(leitura(db, cfg, agora0()).situacao).toMatchObject({ tipo: "orca" }); // o Orca é mais grave que a primeira

  db.raw.exec("DELETE FROM meta WHERE key = 'orca_error_since'");
  db.raw.exec("DELETE FROM cursor");
  expect(leitura(db, cfg, agora0()).situacao).toEqual({ tipo: "vazio" });
});

test("R-21 / A-9: a primeira leitura que dá certo tira o aviso do Orca (o campo some da meta)", async () => {
  const { db, cfg } = await lida();
  arquivo(db, 1);
  db.raw.exec(`INSERT INTO meta VALUES ('orca_error_since', '${new Date(Date.parse(T0) - 130_000).toISOString()}')`);
  expect(leitura(db, cfg, depois(10)).situacao).toMatchObject({ tipo: "orca" });
  db.raw.exec("DELETE FROM meta WHERE key = 'orca_error_since'"); // o que a ingestão faz quando o Orca responde
  expect(leitura(db, cfg, depois(10)).situacao).toEqual({ tipo: "em-dia", quando: T0 });
});

const agora0 = () => depois(10);
