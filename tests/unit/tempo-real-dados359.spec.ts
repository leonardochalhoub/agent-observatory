import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { openDb } from "../../src/server/db";
import { runTree } from "../../src/server/metrics";
import { tmp } from "./helpers";

const db = openDb(join(tmp(), "tempo-real-dados359.db"));
afterAll(() => db.close());

describe("R-1: intervalo de trabalho da árvore de execução", () => {
  it("começa no primeiro evento de trabalho, não no invólucro da sessão", () => {
    db.raw.exec("DELETE FROM usage; DELETE FROM event; DELETE FROM edge; DELETE FROM run;");
    db.raw.prepare("INSERT INTO run (id, external_id, source, name, role, started_at, ended_at, project, outcome) VALUES (1, 'raiz-sintetica', 'claude-code', 'Raiz sintética', 'supervisor', '2026-12-26T17:00:00.000Z', '2026-12-26T20:00:00.000Z', 'sintetico', 'done')").run();
    db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code', 'uso-sintetico', 1, '2026-12-26T18:15:00.000Z', 'anthropic', 'claude-haiku-5-5', 10, 5, 'fixture-sintetica.jsonl', 1, 'fixture', '{}')").run();

    const arvore = runTree(db, 1);
    const { startedAt, endedAt, durationMs } = arvore.total;
    // A entrada real é runTree, consumida pelo endpoint da árvore e pelo cabeçalho/exportação.
    expect(startedAt).toBe("2026-12-26T18:15:00.000Z");
    expect(endedAt).toBe("2026-12-26T20:00:00.000Z");
    expect(durationMs).toBe(Date.parse(endedAt!) - Date.parse(startedAt!));
    expect(durationMs).toBeLessThanOrEqual(Date.parse(endedAt!) - Date.parse(startedAt!));
  });
});
