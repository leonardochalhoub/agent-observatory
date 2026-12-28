// F34 aviso-calmo, folha ao-vivo-em-todas: quando a tela diz que os números são velhos, é a pílula que diz. A faixa .stale e dadosVelhos saíram; quem diz o estado é estadoDaPilula.
import { describe, expect, it } from "vitest";
import { estadoDaPilula } from "../../src/components/data";

const AGORA = 1_800_000_000_000;
const base = { pausada: false, online: true, pedidoDesdeMs: null, agora: AGORA, parada: null };

describe("aviso de dado velho, na pílula", () => {
  it("AC-1: uma falha com números de menos de 30 s é 'recente'; com 30 s sem dado novo, 'parado'", () => {
    expect(estadoDaPilula({ ...base, falhas: 1, dadosMs: AGORA - 25_000 })).toBe("recente");
    expect(estadoDaPilula({ ...base, falhas: 1, dadosMs: AGORA - 30_000 })).toBe("parado");
  });
  it("AC-2: duas falhas seguidas são 'parado', e 60 s sem dado são 'velho'", () => {
    expect(estadoDaPilula({ ...base, falhas: 2, dadosMs: AGORA - 5_000 })).toBe("parado");
    expect(estadoDaPilula({ ...base, falhas: 1, dadosMs: AGORA - 60_000 })).toBe("velho");
  });
  it("AC-3: sem falha, a leitura não é velha: 'vivo'", () => {
    expect(estadoDaPilula({ ...base, falhas: 0, dadosMs: AGORA - 3_600_000 })).toBe("vivo");
  });
  it("AC-4: a pausa vence a falha: 'pausado'", () => {
    expect(estadoDaPilula({ ...base, pausada: true, falhas: 3, dadosMs: AGORA - 90_000 })).toBe("pausado");
  });
});
