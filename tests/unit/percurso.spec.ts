import { describe, expect, it } from "vitest";
import { percursoDe } from "../../src/lib/percurso";
import type { RegistroTesteSimples } from "../../src/server/teste-simples";

// Dados inventados. 15:00 de São Paulo (-03:00) é 18:00 UTC.
const EM = "2026-12-26T15:00:00-03:00";
const PEDIDO = { etapa: "pedido", marco: "pedido", hora: "2026-12-26T18:00:00.000Z" };

function registro(tempos: RegistroTesteSimples["tempos"]): RegistroTesteSimples {
  return {
    id: "percurso-unit-1", em: EM, pergunta: "Pergunta inventada", resposta: "", estado: "em andamento", motivo: null,
    supervisor: { dispatch: null, especialista: null },
    worker: { dispatch: null, especialista: null },
    tempos,
  };
}

describe("percursoDe", () => {
  it("sem nenhum tempo, o percurso é só o pedido, na hora de em", () => {
    expect(percursoDe(registro({ supervisorMs: null, primeiroWorkerMs: null, respostaMs: null }))).toEqual([PEDIDO]);
  });

  it("cada tempo numérico vira um marco na sua etapa, a partir de em", () => {
    expect(percursoDe(registro({ supervisorMs: 120, primeiroWorkerMs: 430, respostaMs: 980 }))).toEqual([
      PEDIDO,
      { etapa: "plano", marco: "supervisor", hora: "2026-12-26T18:00:00.120Z" },
      { etapa: "implementa", marco: "worker", hora: "2026-12-26T18:00:00.430Z" },
      { etapa: "release", marco: "resposta", hora: "2026-12-26T18:00:00.980Z" },
    ]);
  });

  it("tempo null não entra; zero é tempo numérico e entra", () => {
    expect(percursoDe(registro({ supervisorMs: null, primeiroWorkerMs: 0, respostaMs: null }))).toEqual([
      PEDIDO,
      { etapa: "implementa", marco: "worker", hora: "2026-12-26T18:00:00.000Z" },
    ]);
  });
});
