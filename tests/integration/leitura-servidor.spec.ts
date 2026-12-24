// F69 leitura-em-resumo (folha A): o servidor compilado responde /api/ingest com `leitura` e até 50 KB, com 10 mil avisos no banco.
// Precisa de `npm run build` antes. Dados inventados.
import { join } from "node:path";
import { expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { config, tmp } from "../unit/helpers";
import { startServer } from "./server";

test("R-18 / A-7: /api/ingest do servidor compilado traz `leitura` e fica em até 50 KB com 10 mil avisos", async () => {
  const dir = tmp();
  const cfg = config(dir);
  const dbPath = join(dir, "obs.db");
  const db = openDb(dbPath);
  const linhas = [];
  for (let i = 1; i <= 10_000; i++) linhas.push(`('/home/ana/p/s${i % 40}.jsonl', ${i}, 'tipo desconhecido: tipo_x', 1)`);
  db.raw.exec(`INSERT INTO ingest_issue VALUES ${linhas.join(",")}`);
  db.close();

  const server = await startServer(cfg, { dbPath });
  try {
    const r = await server.get("/api/ingest");
    expect(r.status).toBe(200);
    expect(Buffer.byteLength(r.body, "utf8")).toBeLessThanOrEqual(50 * 1024);
    // saída enxuta (corpo B, B-12): sem issues, linesRead, ignored, files, lastAt; `conversas` segue até decisão
    expect(Object.keys(JSON.parse(r.body)).sort()).toEqual(["conversas", "leitura"]);
    expect(JSON.parse(r.body).leitura.avisos).toEqual([expect.objectContaining({ tipo: "novo", nome: "tipo_x", linhas: 10_000 })]);
  } finally {
    await server.stop();
  }
});
