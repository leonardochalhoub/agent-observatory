// Folha painel-em-dia, R-1 a R-3: uma leitura longa devolve a vez ao resto do programa, a releitura de conversas antigas vai em partes,
// e uma conversa muito longa também: para no meio, guarda onde parou e segue na volta seguinte.
// Dados inventados (Loja Aurora).
import { appendFileSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { claudeCode } from "../../src/server/adapters/claude-code";
import type { SourceAdapter } from "../../src/server/adapters/types";
import { loadConfig } from "../../src/server/config";
import { type Db, openDb } from "../../src/server/db";
import { ingestAll } from "../../src/server/ingest";
import { asstRow, config, tmp, userRow, writeLines } from "./helpers";

const dia = (hora: string) => `2026-12-15T${hora}.000Z`;
const NOVA = "Linha que chegou agora na Loja Aurora";

/** Quatro conversas inventadas; devolve o arquivo de cada uma. */
function conversas(dir: string): string[] {
  return ["a", "b", "c", "d"].map((id, i) => {
    const arquivo = join(dir, "claude", "-loja-aurora", `sessao-${id}.jsonl`);
    writeLines(arquivo, [
      userRow(`sessao-${id}`, dia(`1${i}:00:00`), `Pedido ${id} da Loja Aurora`),
      asstRow(`sessao-${id}`, dia(`1${i}:01:00`), `resposta-${id}`, "claude-sonnet-5-5", 100 + i, 10 + i),
    ]);
    return arquivo;
  });
}

/** Uma conversa só, de `n` linhas (uma pergunta e uma resposta, em pares). */
function longa(dir: string, n: number): string {
  const arquivo = join(dir, "claude", "-loja-aurora", "sessao-longa.jsonl");
  const hora = (i: number) => dia(`14:${String(i).padStart(2, "0")}:00`);
  writeLines(
    arquivo,
    Array.from({ length: n }, (_, i) =>
      i % 2 ? asstRow("sessao-longa", hora(i), `resposta-${i}`, "claude-sonnet-5-5", 100 + i, 10 + i) : userRow("sessao-longa", hora(i), `Pergunta ${i} da Loja Aurora`, i),
    ),
  );
  return arquivo;
}

const cursor = (db: Db, arquivo: string) => db.raw.prepare("SELECT line, size FROM cursor WHERE path = ?").get(arquivo) as { line: number; size: number };
const dados = (db: Db) => ({
  event: db.raw.prepare("SELECT type, name, body, ts, src_line FROM event ORDER BY ts, type, name, body").all(),
  usage: db.raw.prepare("SELECT message_id, model, input, output, ts, src_line FROM usage ORDER BY message_id").all(),
  run: db.raw.prepare("SELECT external_id, started_at, ended_at, start_line, end_line, origin_removed FROM run ORDER BY external_id").all(),
});

const marcados = (db: Db) => Number((db.raw.prepare("SELECT count(*) AS n FROM cursor WHERE size = -1").get() as { n: number }).n);
const marca = (db: Db) => db.raw.prepare("UPDATE cursor SET size = -1, tail = ''").run();

describe("a leitura longa devolve a vez (R-1)", () => {
  test("PE-1 com 800 ms de leitura, os relógios do programa batem antes de ela acabar", async () => {
    const dir = tmp();
    const pasta = join(dir, "lentos");
    mkdirSync(pasta, { recursive: true });
    const arquivos = Array.from({ length: 40 }, (_, i) => join(pasta, `${String(i).padStart(2, "0")}.jsonl`));
    for (const a of arquivos) writeFileSync(a, "{}\n");
    const lento: SourceAdapter = {
      ...claudeCode,
      files: () => arquivos,
      parseLine: () => {
        const fim = performance.now() + 20;
        while (performance.now() < fim); // conversa pesada: o processador fica preso
        return [];
      },
    };
    const db = openDb(join(dir, "obs.db"));
    const cfg = loadConfig(config(dir));
    let batidas = 0;
    const relogio = setInterval(() => batidas++, 10);
    const r = await ingestAll(db, cfg, [lento]);
    const durante = batidas; // lido no mesmo passo em que a leitura acabou
    clearInterval(relogio);
    db.close();
    expect(r.linesRead).toBe(40);
    // 40 × 20 = 800 ms, uma pausa a cada 200 ms; a primeira pausa pode não passar pelos relógios do Node
    expect(durante).toBeGreaterThanOrEqual(1);
  });
});

describe("a releitura vai em partes (R-2, R-3)", () => {
  test("PE-2 cada volta relê uma conversa antiga, e a que acabou de crescer entra na primeira volta", async () => {
    const dir = tmp();
    const cfg = loadConfig(config(dir));
    const arquivos = conversas(dir);
    const db = openDb(join(dir, "obs.db"));
    await ingestAll(db, cfg, [claudeCode]);
    marca(db);
    expect(marcados(db)).toBe(4);
    // a última da lista cresce: com o teto, ela não pode esperar as outras
    appendFileSync(arquivos[3]!, `${JSON.stringify(userRow("sessao-d", dia("13:02:00"), NOVA, 1))}\n`);
    const volta = () => ingestAll(db, cfg, [claudeCode], { relerMs: 0 });
    await volta();
    expect(db.raw.prepare("SELECT count(*) AS n FROM event WHERE body = ?").get(NOVA)).toEqual({ n: 1 });
    expect(marcados(db)).toBe(2); // 4 - a que cresceu - uma do teto
    await volta();
    expect(marcados(db)).toBe(1);
    await volta();
    expect(marcados(db)).toBe(0);
    db.close();
  });

  test("PE-3 em partes ou de uma vez, os dados ficam iguais", async () => {
    // cada banco com a sua cópia das conversas, no mesmo caminho relativo
    const le = async (emPartes: boolean) => {
      const dir = tmp();
      const cfg = loadConfig(config(dir));
      conversas(dir);
      const db = openDb(join(dir, "obs.db"));
      await ingestAll(db, cfg, [claudeCode]);
      marca(db);
      for (let i = 0; i < 4; i++) await ingestAll(db, cfg, [claudeCode], emPartes ? { relerMs: 0 } : {});
      expect(marcados(db)).toBe(0);
      const lidos = dados(db);
      db.close();
      return lidos;
    };
    const partes = await le(true);
    expect(partes.event.length).toBeGreaterThan(0);
    expect(partes.usage).toHaveLength(4);
    expect(partes).toEqual(await le(false));
  });

  test("PE-10 uma conversa longa para no meio, guarda onde parou e segue na volta seguinte, com o que chegou depois", async () => {
    const dir = tmp();
    const cfg = loadConfig(config(dir));
    const arquivo = longa(dir, 5);
    const db = openDb(join(dir, "obs.db"));
    // `parteMs: 0`: o tempo acaba na primeira linha, e cada volta lê uma
    const volta = () => ingestAll(db, cfg, [claudeCode], { relerMs: 0, parteMs: 0 });
    expect((await volta()).linesRead).toBe(1);
    expect(cursor(db, arquivo)).toEqual({ line: 1, size: -1 });
    await volta();
    expect(cursor(db, arquivo)).toEqual({ line: 2, size: -1 });
    // chega uma linha com a leitura no meio
    appendFileSync(arquivo, `${JSON.stringify(userRow("sessao-longa", dia("14:05:00"), NOVA, 5))}\n`);
    for (let i = 0; i < 3; i++) await volta();
    expect(cursor(db, arquivo)).toEqual({ line: 5, size: -1 });
    await volta();
    expect(cursor(db, arquivo)).toEqual({ line: 6, size: statSync(arquivo).size });
    expect((await volta()).linesRead).toBe(0); // terminou: não relê
    const emPartes = dados(db);
    db.close();

    const outro = openDb(join(dir, "de-uma-vez.db"));
    await ingestAll(outro, cfg, [claudeCode]);
    expect(emPartes.event).toHaveLength(6);
    expect(emPartes).toEqual(dados(outro));
    outro.close();
  });

  test("PE-11 marcada para reler, a conversa é lida uma vez só; regravada no meio, recomeça do início", async () => {
    const dir = tmp();
    const cfg = loadConfig(config(dir));
    const arquivo = longa(dir, 4);
    const db = openDb(join(dir, "obs.db"));
    let linhas = 0;
    const conta: SourceAdapter = { ...claudeCode, parseLine: (...a) => (linhas++, claudeCode.parseLine(...a)) };
    await ingestAll(db, cfg, [conta]);
    expect(linhas).toBe(4);
    marca(db);
    await ingestAll(db, cfg, [conta]);
    expect(linhas).toBe(8); // quatro a mais, e não oito

    marca(db);
    for (let i = 0; i < 2; i++) await ingestAll(db, cfg, [conta], { relerMs: 0, parteMs: 0 });
    expect(cursor(db, arquivo)).toEqual({ line: 2, size: -1 });
    writeLines(arquivo, [userRow("sessao-longa", dia("15:00:00"), NOVA, 9), userRow("sessao-longa", dia("15:01:00"), "Outra pergunta da Loja Aurora", 10)]);
    await ingestAll(db, cfg, [conta], { relerMs: 0, parteMs: 0 });
    expect(cursor(db, arquivo)).toEqual({ line: 1, size: -1 });
    await ingestAll(db, cfg, [conta], { relerMs: 0, parteMs: 0 });
    expect(cursor(db, arquivo)).toEqual({ line: 2, size: statSync(arquivo).size });
    expect(db.raw.prepare("SELECT count(*) AS n FROM event WHERE body = ?").get(NOVA)).toEqual({ n: 1 });
    db.close();
  });
});
