import { describe, expect, it } from "vitest";
import { horaDaResposta, ligacaoProvada, percursoDe } from "../../src/lib/percurso";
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

  it("cada tempo numérico de etapa vira um marco na sua etapa, a partir de em; a resposta não vira etapa", () => {
    expect(percursoDe(registro({ supervisorMs: 120, primeiroWorkerMs: 430, respostaMs: 980 }))).toEqual([
      PEDIDO,
      { etapa: "plano", marco: "supervisor", hora: "2026-12-26T18:00:00.120Z" },
      { etapa: "implementa", marco: "worker", hora: "2026-12-26T18:00:00.430Z" },
    ]);
  });

  it("sem worker, a resposta não completa o percurso: Release nunca é marcado", () => {
    expect(percursoDe(registro({ supervisorMs: 120, primeiroWorkerMs: null, respostaMs: 980 }))).toEqual([
      PEDIDO,
      { etapa: "plano", marco: "supervisor", hora: "2026-12-26T18:00:00.120Z" },
    ]);
  });

  it("tempo null não entra; zero é tempo numérico e entra", () => {
    expect(percursoDe(registro({ supervisorMs: null, primeiroWorkerMs: 0, respostaMs: null }))).toEqual([
      PEDIDO,
      { etapa: "implementa", marco: "worker", hora: "2026-12-26T18:00:00.000Z" },
    ]);
  });
});

describe("horaDaResposta", () => {
  it("é a hora de em mais respostaMs, em ISO", () => {
    expect(horaDaResposta(registro({ supervisorMs: null, primeiroWorkerMs: null, respostaMs: 980 }))).toBe("2026-12-26T18:00:00.980Z");
  });

  it("sem respostaMs numérico, não há resposta registrada", () => {
    expect(horaDaResposta(registro({ supervisorMs: 120, primeiroWorkerMs: 430, respostaMs: null }))).toBeNull();
  });
});

describe("ligacaoProvada", () => {
  const passos = percursoDe(registro({ supervisorMs: 120, primeiroWorkerMs: 430, respostaMs: null }));

  it("prova o trecho que liga duas etapas com marco, uma logo depois da outra", () => {
    expect(ligacaoProvada(passos, "plano", "implementa")).toBe(true);
  });

  it("não prova trecho com etapa sem marco, nem etapa que não vem logo depois, nem trecho sem destino", () => {
    expect(ligacaoProvada(passos, "plano", "spec")).toBe(false);
    expect(ligacaoProvada(passos, "pedido", "implementa")).toBe(false);
    expect(ligacaoProvada(passos, "implementa", undefined)).toBe(false);
  });
});
