// F34 aviso-calmo: quando a tela diz que os números são de um horário que já passou, e de qual horário.
import { describe, expect, it } from "vitest";
import { CALMA_MS, dadosVelhos } from "../../src/components/data";

const AGORA = 1_800_000_000_000;
const busca = (certo: number | null, semResposta: number | null) => ({ certo, semResposta });

describe("aviso de dado velho", () => {
  it("AC-1: espera 20 s, mais que os 11 s de uma atualização do painel", () => {
    expect(CALMA_MS).toBe(20_000);
    expect(dadosVelhos([busca(AGORA - 60_000, AGORA - 19_999)], AGORA)).toBeNull();
    expect(dadosVelhos([busca(AGORA - 60_000, AGORA - 20_000)], AGORA)).toBe(AGORA - 60_000);
  });
  it("AC-2: busca que deu certo não conta, por mais antiga que seja a resposta", () => {
    expect(dadosVelhos([], AGORA)).toBeNull();
    expect(dadosVelhos([busca(AGORA - 3_600_000, null), busca(null, null)], AGORA)).toBeNull();
  });
  it("AC-3: com várias buscas paradas, vale o horário mais antigo, e a que ainda não passou dos 20 s fica de fora", () => {
    expect(dadosVelhos([busca(AGORA - 50_000, AGORA - 45_000), busca(AGORA - 90_000, AGORA - 30_000), busca(AGORA - 500_000, AGORA - 5_000)], AGORA)).toBe(AGORA - 90_000);
  });
  it("AC-4: 0 quando a tela ainda não recebeu nenhum número; havendo um, o horário dele", () => {
    expect(dadosVelhos([busca(null, AGORA - 25_000)], AGORA)).toBe(0);
    expect(dadosVelhos([busca(null, AGORA - 25_000), busca(AGORA - 40_000, AGORA - 25_000)], AGORA)).toBe(AGORA - 40_000);
  });
});
