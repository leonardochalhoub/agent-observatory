// Tarefa 415: as fixtures da página de tempo têm a forma que a conta e a gravação reais produzem. Tudo inventado.
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { openDb } from "../../src/server/db";
import { esperasDe, type Esperas, type Motivo } from "../../src/server/esperas";
import { leEsperas, varreEsperas, VERSAO_DA_CONTA } from "../../src/server/esperas-guardadas";
import { longa, semCausa, TAREFA, TAREFA_CITADA } from "../fixtures/pagina-tempo";
import { tmp } from "./helpers";

afterEach(() => void vi.unstubAllEnvs());

/** Refaz a análise pela conta real, dando a ela só os trechos que provam cada motivo. */
function pelaConta(fixture: ReturnType<typeof longa>): Esperas {
  const de = (motivo: Motivo) =>
    fixture.intervalos.filter((i) => i.motivo === motivo).map((i): [number, number] => [Date.parse(i.inicio), Date.parse(i.fim)]);
  return esperasDe({
    tarefa: TAREFA,
    inicio: Date.parse(fixture.inicio!),
    fim: Date.parse(fixture.fim!),
    aberta: false,
    agentes: de("agente"),
    conversas: de("conversa-com-bot"),
    perguntas: de("pessoa"),
    vaga: [],
    mudancas: fixture.intervalos
      .filter((i) => i.motivo === "outra-tarefa")
      .flatMap((i) => [{ em: i.inicio, para: "waiting", nota: `Espera a tarefa ${TAREFA_CITADA}` }, { em: i.fim, para: "in_progress" }]),
    tarefas: [TAREFA, TAREFA_CITADA],
  });
}

describe("fixtures da página de tempo", () => {
  test.each([["longa", longa], ["semCausa", semCausa]])("%s é o que a conta real devolve e o que o arquivo guarda", (_nome, monta) => {
    const fixture = monta();
    const analise = pelaConta(fixture);
    expect(fixture.intervalos).toEqual(analise.intervalos);
    expect(fixture.porMotivo).toEqual(analise.porMotivo);
    expect([fixture.totalMs, fixture.causaMaior, fixture.melhoriaMs]).toEqual([analise.totalMs, analise.causaMaior, analise.melhoria?.ms ?? null]);

    vi.stubEnv("OBS_AGILE", join(tmp(), "agile"));
    const db = openDb(join(tmp(), "obs.db"));
    const items = [{ uid: "u901", number: TAREFA, status: "done", closedAt: fixture.fechadaEm, title: "Loja Aurora", dispatches: [] }];
    db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items }));
    expect([...varreEsperas(db, { agora: () => Date.parse(fixture.em), carga: () => 0, calcula: () => analise })]).toEqual([TAREFA]);
    expect(leEsperas().get(TAREFA)).toEqual(fixture);
    expect(fixture.conta).toBe(VERSAO_DA_CONTA);
  });

  test("36 h, centenas de trechos curtos e quase tudo sem motivo", () => {
    const { totalMs, porMotivo, intervalos } = longa();
    expect([totalMs, intervalos.length]).toEqual([36 * 3_600_000, 400]);
    expect(porMotivo["sem-motivo"] / totalMs!).toBeGreaterThan(0.95);
  });
});
