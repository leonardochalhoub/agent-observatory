import { GET as rotaComparacao } from "../../src/app/api/comparacao-tempo/route";
import { GET as rotaTarefa } from "../../src/app/api/tarefas/[n]/route";
import { aquiMesmo } from "../../src/server/runtime";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { medidas } from "../../src/lib/medidas";
import { duracaoUnida, trechosDe } from "../../src/server/contas-tarefas";
import { desempenho } from "../../src/server/desempenho";
import { openDb } from "../../src/server/db";
import * as metricEntrypoints from "../../src/server/metrics";
import { runTree } from "../../src/server/metrics";
import { tarefaArquitetura } from "../../src/server/tarefas";
import { tmp } from "./helpers";

const db = openDb(join(tmp(), "tempo-real-dados359.db"));
afterAll(() => db.close());
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const min = 60_000;

const iso = (offsetMin: number, day = "2026-12-20") => new Date(Date.parse(`${day}T10:00:00.000Z`) + offsetMin * min).toISOString();

function runWithRequest(db: ReturnType<typeof openDb>, id: number, task: number, dispatch: string, day: string) {
  const start = Date.parse(`${day}T10:00:00.000Z`);
  const end = new Date(start + 20 * min).toISOString();
  db.raw.prepare("INSERT INTO run (id, external_id, source, name, role, started_at, ended_at, project, outcome) VALUES (?, ?, 'claude-code', ?, 'supervisor', ?, ?, 'fixture-sintetica', 'done')")
    .run(id, `run-${task}-${id}`, `Tarefa sintética ${task}`, new Date(start).toISOString(), end);
  db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'message', 'user', ?, 'fixture-sintetica.jsonl', 1, 'fixture', ?)")
    .run(id, new Date(start).toISOString(), `You are working inside Orca.\n--task-id task_synthetic --dispatch-id ${dispatch}\n=== TASK ===\nFixture sintética ${task}`, `request-${task}-${id}`);
  const uso = db.raw.prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins) VALUES ('claude-code', ?, ?, ?, 'anthropic', 'claude-haiku-5-5', 10, 5, 'fixture-sintetica.jsonl', 1, 'fixture', '{}')");
  for (const [i, offset] of [0, 2, 15, 17].entries()) uso.run(`usage-${task}-${id}-${i}`, id, new Date(start + offset * min).toISOString());
}

async function comparaPelaRota(db: ReturnType<typeof openDb>, tarefa: number, intervalo?: { from: string; to: string }) {
  vi.stubGlobal("observatory", undefined);
  aquiMesmo(db);
  const url = new URL("http://localhost/api/comparacao-tempo");
  url.searchParams.set("tarefa", String(tarefa));
  if (intervalo) {
    url.searchParams.set("periodo", "intervalo");
    url.searchParams.set("from", intervalo.from);
    url.searchParams.set("to", intervalo.to);
  }
  const resposta = await rotaComparacao(new Request(url));
  expect(resposta.status).toBe(200);
  return (await resposta.json()).comparacao;
}

function comparisonScene(eligible = 8) {
  const local = openDb(join(tmp(), "tempo-real-comparacao-elegivel.db"));
  const items = Array.from({ length: eligible + 2 }, (_, i) => {
    const number = 359 + i;
    const dispatch = `ctx_${number.toString(16).padStart(8, "0")}`;
    const day = i === eligible ? "2026-11-30" : "2026-12-20";
    const status = i === eligible + 1 ? "canceled" : "done";
    runWithRequest(local, i + 1, number, dispatch, day);
    return {
      uid: `fixture-${number}`, number, title: `Tarefa sintética ${number}`, description: null,
      status, bot: "fixture", createdAt: iso(0, day), updatedAt: iso(20, day), closedAt: iso(20, day),
      dispatches: [{ ref: dispatch, latest: null, title: `Despacho sintético ${number}`, state: "completed", startedAt: iso(0, day), settledAt: iso(20, day), pr: null }],
    };
  });
  local.raw.prepare("INSERT INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items }));
  return local;
}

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
    // O banco não tem tarefa/coorte elegível (<8); ausência deve continuar nula.
    expect(arvore.tempo).not.toHaveProperty("comparacao");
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

  it("R-2 seleciona a coorte sintética do Desempenho e fornece suas medidas pela rota", async () => {
    vi.stubEnv("FABRICA_DESEMPENHO_DIR", tmp());
    const coorte = comparisonScene();
    try {
      const agora = new Date("2026-12-21T12:00:00.000Z");
      const desempenhoDaCoorte = desempenho(coorte, { periodo: "intervalo", factory: null, intervalo: { from: "2026-12-20", to: "2026-12-20" } }, agora);
      expect(desempenhoDaCoorte.tarefas.map((t) => t.tarefa).sort((a, b) => a - b)).toEqual([359, 360, 361, 362, 363, 364, 365, 366]);
      const filtro = { periodo: "intervalo" as const, factory: null, intervalo: { from: "2026-12-20", to: "2026-12-20" } };
      const arvore = runTree(coorte, 1);
      const despacho = tarefaArquitetura(coorte, 359)!.despachos[0]!;
      expect(arvore.tempo).toMatchObject({ trabalhoMs: 4 * min, esperaMs: 16 * min });
      expect(despacho.tempo).toMatchObject({ trabalhoMs: 4 * min, esperaMs: 13 * min });
      expect(await comparaPelaRota(coorte, 359, filtro.intervalo)).toMatchObject({
        casos: 8,
        mediana: { trabalhoMs: 4 * min, esperaMs: 16 * min },
        p90: null,
        p99: null,
        href: expect.stringContaining("/desempenho"),
      });
      expect(arvore.tarefaComparacao).toBe(359);
      expect(despacho.tempo).not.toHaveProperty("comparacao");
      expect(arvore.total).toMatchObject({ durationMs: 20 * min });
      expect(despacho.total.durationMs).toBe(20 * min);
    } finally {
      coorte.close();
    }
  });

  it("R-3 serve a arquitetura de vários despachos sem calcular a comparação", async () => {
    vi.stubEnv("FABRICA_DESEMPENHO_DIR", tmp());
    const coorte = comparisonScene();
    try {
      const meta = coorte.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string };
      const orca = JSON.parse(meta.value);
      const ref = "ctx_f0000359";
      orca.items.find((item: { number: number }) => item.number === 359).dispatches.push({
        ref, latest: null, title: "Segundo despacho sintético", state: "completed", startedAt: iso(30), settledAt: iso(50), pr: null,
      });
      runWithRequest(coorte, 11, 359, ref, "2026-12-20");
      coorte.raw.prepare("UPDATE meta SET value = ? WHERE key = 'orca'").run(JSON.stringify(orca));

      const filtro = { periodo: "intervalo" as const, factory: null, intervalo: { from: "2026-12-20", to: "2026-12-20" } };
      const entrada = vi.spyOn(metricEntrypoints, "comparacaoTempo");
      vi.stubGlobal("observatory", undefined);
      aquiMesmo(coorte);
      const resposta = await rotaTarefa(new Request("http://localhost/api/tarefas/359"), { params: Promise.resolve({ n: "359" }) });
      expect(resposta.status).toBe(200);
      const arquitetura: NonNullable<ReturnType<typeof tarefaArquitetura>> = await resposta.json();
      expect(arquitetura.despachos).toHaveLength(2);
      expect(entrada).not.toHaveBeenCalled();
      const comparacao = {
        casos: 8,
        mediana: { trabalhoMs: 4 * min, esperaMs: 16 * min },
        maior: { trabalhoMs: 4 * min, esperaMs: 16 * min },
        p90: null,
        p99: null,
        href: "/desempenho?periodo=intervalo&from=2026-12-20&to=2026-12-20",
      };
      for (const despacho of arquitetura.despachos) expect(despacho.tempo).not.toHaveProperty("comparacao");
      expect(await comparaPelaRota(coorte, 359, filtro.intervalo)).toEqual(comparacao);
    } finally {
      coorte.close();
    }
  });

  it("R-1b deixa sete casos sem comparação na rota", async () => {
    vi.stubEnv("FABRICA_DESEMPENHO_DIR", tmp());
    const coorte = comparisonScene(7);
    try {
      const lista = desempenho(coorte, { periodo: "intervalo", factory: null, intervalo: { from: "2026-12-20", to: "2026-12-20" } }, new Date("2026-12-21T12:00:00.000Z"));
      expect(lista.tarefas.map((t) => t.tarefa).sort((a, b) => a - b)).toEqual([359, 360, 361, 362, 363, 364, 365]);
      const filtro = { periodo: "intervalo" as const, factory: null, intervalo: { from: "2026-12-20", to: "2026-12-20" } };
      expect(await comparaPelaRota(coorte, 359, filtro.intervalo)).toBeNull();
    } finally {
      coorte.close();
    }
  });

  it("B-5 usa a coorte exata nos limites de 19 e 20 casos", async () => {
    vi.stubEnv("FABRICA_DESEMPENHO_DIR", tmp());
    for (const n of [19, 20]) {
      const coorte = comparisonScene(n);
      try {
        const filtro = { periodo: "intervalo" as const, factory: null, intervalo: { from: "2026-12-20", to: "2026-12-20" } };
        const esperado = medidas(Array.from({ length: n }, () => 4 * min))!;
        expect(await comparaPelaRota(coorte, 359, filtro.intervalo)).toMatchObject({
          casos: n,
          mediana: { trabalhoMs: esperado.mediana, esperaMs: 16 * min },
          maior: { trabalhoMs: esperado.maior, esperaMs: 16 * min },
          p90: { trabalhoMs: esperado.p90, esperaMs: n >= 10 ? 16 * min : null },
          p99: { trabalhoMs: esperado.p99, esperaMs: n >= 10 ? 16 * min : null },
        });
      } finally {
        coorte.close();
      }
    }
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
    expect(medidas(Array.from({ length: 7 }, (_, i) => i + 1))?.casos).toBe(7);
    expect(medidas(Array.from({ length: 8 }, (_, i) => i + 1))).toMatchObject({ casos: 8, mediana: 4.5 });
    expect(medidas(Array.from({ length: 19 }, (_, i) => i + 1))).toMatchObject({ casos: 19, mediana: 10 });
    expect(medidas(Array.from({ length: 20 }, (_, i) => i + 1))).toMatchObject({ casos: 20, mediana: 10.5, p90: 18.1, p99: 19.81 });
  });

  it.skipIf(!process.env.TEMPO359_SNAPSHOT_DB || !existsSync(process.env.TEMPO359_SNAPSHOT_DB))("R-2 confirmação local sem exportar dados", async () => {
    vi.stubEnv("FABRICA_DESEMPENHO_DIR", tmp());
    const real = openDb(process.env.TEMPO359_SNAPSHOT_DB!, { readOnly: true });
    try {
      const tarefa = tarefaArquitetura(real, 359);
      expect(Boolean(tarefa)).toBe(true);
      const despacho = tarefa?.despachos.find((d) => d.supervisor !== null);
      expect(Boolean(despacho)).toBe(true);
      const arvore = runTree(real, despacho!.supervisor!);
      const resposta = desempenho(real, { periodo: "6meses", factory: null }, new Date());
      expect(resposta.tarefas.some((t) => t.tarefa === 359)).toBe(true);
      expect(resposta.tarefas.length >= 8).toBe(true);
      expect(arvore.tarefaComparacao).toBe(359);
      expect(await comparaPelaRota(real, 359)).not.toBeNull();
    } finally {
      real.close();
    }
  }, 180_000);

  it("B-5 comprova despacho curto com execuções longas e exige tempo do próprio despacho", async () => {
    const dbTarefa = comparisonScene();
    try {
      const meta = dbTarefa.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string };
      const orca = JSON.parse(meta.value);
      orca.items[0].dispatches[0].startedAt = "2026-12-20T10:00:20.000Z";
      orca.items[0].dispatches[0].settledAt = "2026-12-20T10:00:31.000Z";
      dbTarefa.raw.prepare("UPDATE meta SET value = ? WHERE key = 'orca'").run(JSON.stringify(orca));
      const despacho = tarefaArquitetura(dbTarefa, 359)!.despachos[0]!;
      const janelaDespachoMs = Date.parse(despacho.fim!) - Date.parse(despacho.inicio!);
      expect(Date.parse(despacho.inicio!)).toBe(Date.parse("2026-12-20T10:00:20.000Z"));
      expect(Date.parse(despacho.fim!)).toBe(Date.parse("2026-12-20T10:00:31.000Z"));
      expect(despacho.motivo).toBeNull(); // sem causa registrada, não inventar motivo
      expect(despacho.total.durationMs).toBeGreaterThan(janelaDespachoMs); // pré-condição F4
      expect(despacho.tempo.inicio).toBe("2026-12-20T10:00:00.000Z");
      expect(Date.parse(despacho.tempo.fim!) - Date.parse(despacho.tempo.inicio!)).toBeGreaterThan(janelaDespachoMs);
      expect(despacho.tempo.decorridoMs).toBeGreaterThan(janelaDespachoMs);
    } finally {
      dbTarefa.close();
    }
  });
});
