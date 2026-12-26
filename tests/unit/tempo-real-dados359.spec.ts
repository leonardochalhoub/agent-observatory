import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { medidas } from "../../src/lib/medidas";
import { duracaoUnida, trechosDe } from "../../src/server/contas-tarefas";
import { openDb } from "../../src/server/db";
import { runTree } from "../../src/server/metrics";
import { tarefaArquitetura } from "../../src/server/tarefas";
import { tmp } from "./helpers";
import { scene } from "./tarefas-fixture";

const db = openDb(join(tmp(), "tempo-real-dados359.db"));
afterAll(() => db.close());

describe("Dados e intervalo: entradas de produção com fixtures sintéticas", () => {
  it("R-1 usa início do primeiro uso no resumo do grupo e preserva startedAt do nó", () => {
    db.raw.exec("DELETE FROM usage; DELETE FROM event; DELETE FROM edge; DELETE FROM run;");
    db.raw.prepare("INSERT INTO run (id, external_id, source, name, role, started_at, ended_at, project, outcome) VALUES (1, 'raiz-sintetica', 'claude-code', 'Raiz sintética', 'supervisor', '2026-12-26T17:00:00.000Z', '2026-12-26T20:00:00.000Z', 'sintetico', 'done')").run();
    db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code', 'uso-sintetico', 1, '2026-12-26T18:15:00.000Z', 'anthropic', 'claude-haiku-5-5', 10, 5, 'fixture-sintetica.jsonl', 1, 'fixture', '{}')").run();

    const arvore = runTree(db, 1);
    const raiz = arvore.nodes.find((n) => n.id === 1)!;
    expect(raiz.startedAt).toBe("2026-12-26T17:00:00.000Z"); // compatibilidade de nó/sessão
    expect(arvore.total.startedAt).toBe("2026-12-26T18:15:00.000Z");
    expect(arvore.total.endedAt).toBe("2026-12-26T20:00:00.000Z");
    expect(arvore.total.durationMs).toBe(105 * 60_000);
    expect(arvore.total.durationMs).toBeLessThanOrEqual(Date.parse(arvore.total.endedAt!) - Date.parse(arvore.total.startedAt!));
  });

  it("B-2 une atividade concorrente uma vez e conserva a regra de chamada longa", () => {
    const min = 60_000;
    const a = trechosDe([0, 5 * min]);
    const b = trechosDe([3 * min, 8 * min]);
    expect(duracaoUnida([...a, ...b])).toBe(8 * min);
    expect(trechosDe([0, 5 * min, 15 * min, 20 * min])).toEqual([[0, 20 * min]]);
  });

  it("B-3 separa retomada após pausa e deixa ausência de cobertura e causa explícitas", async () => {
    const min = 60_000;
    const pedaços = trechosDe([0, 5 * min, 20 * min, 25 * min]);
    expect(pedaços).toEqual([[0, 5 * min], [20 * min, 25 * min]]);
    expect(pedaços).toHaveLength(2); // uma pausa confirmada e uma retomada
    db.raw.exec("DELETE FROM usage; DELETE FROM event; DELETE FROM edge; DELETE FROM run;");
    db.raw.prepare("INSERT INTO run (id, external_id, source, name, role, started_at, ended_at, project, outcome) VALUES (1, 'sem-cobertura', 'claude-code', 'Sessão sem eventos', 'supervisor', '2026-12-26T17:00:00.000Z', '2026-12-26T20:00:00.000Z', 'sintetico', 'done')").run();
    expect(runTree(db, 1).total.startedAt).toBeNull();
    const { db: dbTarefa } = await scene();
    const despacho = tarefaArquitetura(dbTarefa, 11)!.despachos[0]!;
    expect(despacho.motivo).toBeNull();
    expect(despacho.inicio).toBeTruthy();
  });

  it("B-4 consulta a medida compartilhada sem inventar outra estatística", () => {
    expect(medidas(Array.from({ length: 8 }, (_, i) => i + 1))).toMatchObject({ casos: 8, mediana: 4.5 });
    expect(medidas(Array.from({ length: 19 }, (_, i) => i + 1))).toMatchObject({ casos: 19, mediana: 10 });
    expect(medidas(Array.from({ length: 20 }, (_, i) => i + 1))).toMatchObject({ casos: 20, mediana: 10.5, p90: 18.1, p99: 19.81 });
  });

  it("preserva início do despacho e expõe total das execuções, mesmo quando seus intervalos diferem", async () => {
    const { db: dbTarefa } = await scene();
    const despacho = tarefaArquitetura(dbTarefa, 11)!.despachos[0]!;
    expect(despacho.inicio).toBe("2026-12-13T10:00:20.000Z");
    expect(despacho.total.durationMs).toBeGreaterThan(0);
    expect(Date.parse(despacho.total.endedAt!) - Date.parse(despacho.inicio!)).toBeGreaterThan(despacho.total.durationMs!);
  });
});
