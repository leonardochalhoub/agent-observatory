import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { medidas } from "../../src/lib/medidas";
import { duracaoUnida, trechosDe } from "../../src/server/contas-tarefas";
import { openDb } from "../../src/server/db";
import { runTree } from "../../src/server/metrics";
import { tarefaArquitetura } from "../../src/server/tarefas";
import { tmp } from "./helpers";
import { PAGES, scene } from "./tarefas-fixture";

const db = openDb(join(tmp(), "tempo-real-dados359.db"));
afterAll(() => db.close());
const min = 60_000;

describe("Dados e intervalo: interfaces temporais de produção", () => {
  it("R-1 mantém total e Node.startedAt legados, e expõe resumo separado do grupo", () => {
    db.raw.exec("DELETE FROM usage; DELETE FROM event; DELETE FROM edge; DELETE FROM run;");
    db.raw.prepare("INSERT INTO run (id, external_id, source, name, role, started_at, ended_at, project, outcome) VALUES (1, 'raiz-sintetica', 'claude-code', 'Raiz sintética', 'supervisor', '2026-12-26T17:00:00.000Z', '2026-12-26T20:00:00.000Z', 'sintetico', 'done')").run();
    const uso = db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, 1, ?, 'anthropic', 'claude-haiku-5-5', 10, 5, 'fixture-sintetica.jsonl', 1, 'fixture', '{}')");
    for (const [id, hora] of [["u1", "18:15"], ["u2", "18:20"], ["u3", "18:40"], ["u4", "18:45"]]) {
      uso.run(id, `2026-12-26T${hora}:00.000Z`);
    }

    const arvore = runTree(db, 1);
    const raiz = arvore.nodes.find((n) => n.id === 1)!;
    expect(raiz.startedAt).toBe("2026-12-26T17:00:00.000Z");
    expect(arvore.total).toMatchObject({ startedAt: "2026-12-26T17:00:00.000Z", endedAt: "2026-12-26T20:00:00.000Z", durationMs: 180 * min });
    // B-1: a árvore deve usar a amostra comparável de Desempenho; hoje a produção devolve null.
    expect(arvore.tempo.comparacao).not.toBeNull();
    expect(arvore).toMatchObject({
      tempo: {
        inicio: "2026-12-26T18:15:00.000Z",
        fim: "2026-12-26T20:00:00.000Z",
        decorridoMs: 105 * min,
        trabalhoMs: 10 * min,
        esperaMs: 95 * min,
        pausas: [
          { inicio: "2026-12-26T18:20:00.000Z", fim: "2026-12-26T18:40:00.000Z", duracaoMs: 20 * min, motivo: "sem registro" },
          { inicio: "2026-12-26T18:45:00.000Z", fim: "2026-12-26T20:00:00.000Z", duracaoMs: 75 * min, motivo: "sem registro" },
        ],
        reinicios: ["2026-12-26T18:40:00.000Z"],
      },
    });
  });

  it("B-2 expõe agente-horas à parte do intervalo de parede", () => {
    db.raw.exec("DELETE FROM usage; DELETE FROM event; DELETE FROM edge; DELETE FROM run;");
    db.raw.prepare("INSERT INTO run (id, external_id, source, name, role, started_at, ended_at, project, outcome) VALUES (1, 'raiz-agente-horas', 'claude-code', 'Grupo sintético', 'supervisor', '2026-12-26T17:00:00.000Z', '2026-12-26T18:00:00.000Z', 'sintetico', 'done')").run();
    const uso = db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, 1, ?, 'anthropic', 'claude-haiku-5-5', 10, 5, 'fixture-sintetica.jsonl', 1, 'fixture', '{}')");
    uso.run("agente-1", "2026-12-26T17:10:00.000Z");
    uso.run("agente-2", "2026-12-26T17:50:00.000Z");
    const tempo: any = runTree(db, 1).tempo;
    expect(tempo.decorridoMs).toBe(50 * min);
    expect(tempo.agenteHorasMs).toBeGreaterThan(tempo.decorridoMs);
  });

  it("B-2 usa os helpers de atividade de produção para sobreposição e chamada longa", () => {
    const a = trechosDe([0, 5 * min]);
    const b = trechosDe([3 * min, 8 * min]);
    expect(duracaoUnida([...a, ...b])).toBe(8 * min);
    expect(trechosDe([0, 10 * min])).toEqual([[0, 10 * min]]);
  });

  it("B-3 mantém pausa e retomada ao unir papéis, e não infere pausa sem eventos", () => {
    const doSupervisor = trechosDe([0, 5 * min, 20 * min, 25 * min]);
    const doWorkerParalelo = trechosDe([8 * min, 17 * min]);
    expect(duracaoUnida([...doSupervisor, ...doWorkerParalelo])).toBe(19 * min);
    expect(doSupervisor).toHaveLength(2); // o hiato 5–20 contém atividade paralela; a união é contínua
    db.raw.exec("DELETE FROM usage; DELETE FROM event; DELETE FROM edge; DELETE FROM run;");
    db.raw.prepare("INSERT INTO run (id, external_id, source, name, role, started_at, ended_at, project, outcome) VALUES (1, 'sem-cobertura', 'claude-code', 'Sessão sem eventos', 'supervisor', '2026-12-26T17:00:00.000Z', '2026-12-26T20:00:00.000Z', 'sintetico', 'done')").run();
    expect(runTree(db, 1).total.startedAt).toBeNull();
    expect(runTree(db, 1)).toMatchObject({ tempo: { inicio: null, fim: null, decorridoMs: null, trabalhoMs: null, esperaMs: null, pausas: null, reinicios: null } });
  });

  it("B-4 confere medidas compartilhadas; limiares de exibição ficam para folha visual", () => {
    expect(medidas(Array.from({ length: 8 }, (_, i) => i + 1))).toMatchObject({ casos: 8, mediana: 4.5 });
    expect(medidas(Array.from({ length: 19 }, (_, i) => i + 1))).toMatchObject({ casos: 19, mediana: 10 });
    expect(medidas(Array.from({ length: 20 }, (_, i) => i + 1))).toMatchObject({ casos: 20, mediana: 10.5, p90: 18.1, p99: 19.81 });
  });

  it("B-5 comprova despacho curto com execuções longas e exige tempo do próprio despacho", async () => {
    const pages = structuredClone(PAGES);
    const item: any = pages["bot-a"]![""]!.items[0];
    item.links[0].startedAt = Date.UTC(2026, 11, 13, 10, 0, 20);
    item.links[0].settledAt = Date.UTC(2026, 11, 13, 10, 0, 31);
    const { db: dbTarefa } = await scene(pages);
    const despacho = tarefaArquitetura(dbTarefa, 11)!.despachos[0]!;
    const janelaDespachoMs = Date.parse(despacho.fim!) - Date.parse(despacho.inicio!);
    expect(despacho.inicio).toBe("2026-12-13T10:00:20.000Z");
    expect(despacho.fim).toBe("2026-12-13T10:00:31.000Z");
    expect(despacho.motivo).toBeNull(); // sem causa registrada, não inventar motivo
    expect(despacho.total.durationMs).toBeGreaterThan(janelaDespachoMs); // pré-condição F4
    expect(despacho).toMatchObject({ tempo: { inicio: despacho.inicio, fim: despacho.fim, decorridoMs: janelaDespachoMs } });
  });
});
