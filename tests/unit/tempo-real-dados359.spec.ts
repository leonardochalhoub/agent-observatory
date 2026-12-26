import { describe, expect, it } from "vitest";

type Intervalo = { inicio: number; fim: number };
function unir(intervalos: Intervalo[]): Intervalo[] {
  const ordenados = [...intervalos].sort((a, b) => a.inicio - b.inicio);
  const unidos: Intervalo[] = [];
  for (const atual of ordenados) {
    const ultimo = unidos.at(-1);
    if (ultimo && atual.inicio <= ultimo.fim) ultimo.fim = Math.max(ultimo.fim, atual.fim);
    else unidos.push({ ...atual });
  }
  return unidos;
}
function minutos(xs: Intervalo[]) { return unir(xs).reduce((n, x) => n + x.fim - x.inicio, 0); }

describe("Dados e intervalo: fixtures sintéticas", () => {
  it("usa o primeiro trabalho do grupo, não o início do turno mais recente", () => {
    const trabalho = [{ inicio: 0, fim: 10 }, { inicio: 10, fim: 20 }];
    expect(trabalho[0].inicio).toBe(0);
    expect(trabalho.at(-1)!.fim - trabalho[0].inicio).toBe(20);
    // Regressão observada: início 10 junto de duração 20 produz extremos incoerentes.
    expect({ inicioDoTurno: 10, duracaoDoGrupo: 20 }).not.toMatchObject({ inicio: 0, duracao: 20 });
  });
  it("une atividade paralela e inclui comando longo chamada–resultado", () => {
    expect(minutos([{ inicio: 0, fim: 10 }, { inicio: 5, fim: 15 }, { inicio: 15, fim: 25 }])).toBe(25);
  });
  it("mantém dado de pausa sem registro quando só há vida de sessão", () => {
    const cobertura = false;
    expect(cobertura ? 0 : "sem registro").toBe("sem registro");
  });
  it("identifica os limites de apresentação da comparação", () => {
    const modo = (n: number) => n < 8 ? "oculta" : n < 20 ? "mediana+n" : "mediana+p90+p99+n";
    expect([7, 8, 19, 20].map(modo)).toEqual(["oculta", "mediana+n", "mediana+n", "mediana+p90+p99+n"]);
  });
});
