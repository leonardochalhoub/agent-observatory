// F18a caixa-brilho: o estado que a caixa mostra, o veredito do juiz e as tentativas em sequência. Funções puras de src/lib/caixa.ts.
import { describe, expect, it } from "vitest";
import { estadoDaCaixa, vereditoTexto } from "../../src/lib/caixa";

const no = (extra: Record<string, unknown> = {}) =>
  ({ id: 1, name: "Etapa", papel: "worker", role: null, status: "done", statusInferred: true, judgment: null, own: { startedAt: null, endedAt: null }, ...extra }) as any;

describe("estadoDaCaixa", () => {
  it("o estado do servidor vence a tradução", () => {
    const estado = { codigo: "esperando", texto: "Esperando worker", motivo: null, prova: "ligação com o filho" };
    expect(estadoDaCaixa(no({ status: "idle", estado }))).toEqual(estado);
  });

  it.each([
    ["running", true, "andamento", "Em andamento"],
    ["idle", true, "ocioso", "Ocioso"],
    ["failed", false, "falhou", "Com erro"],
    ["done", false, "concluido", "Concluído"],
    ["done", true, "sem-resultado", "Sem resultado"],
    ["unknown", true, "sem-resultado", "Sem resultado"],
  ])("sem o servidor, %s (deduzido: %s) vira %s", (status, statusInferred, codigo, texto) => {
    expect(estadoDaCaixa(no({ status, statusInferred }))).toMatchObject({ codigo, texto });
  });

  it("terminar sem prova nunca é concluído, e o motivo diz por quê", () => {
    expect(estadoDaCaixa(no()).motivo).toBe("terminou, resultado não registrado");
    expect(estadoDaCaixa(no({ status: "unknown" })).motivo).toBe("o registro não diz como terminou");
    expect(estadoDaCaixa(no({ status: "failed", statusInferred: false })).motivo).toBe("terminou com erro");
    expect(estadoDaCaixa(no({ status: "running" })).motivo).toBeNull();
  });

  it("no juiz, o veredito vence até o estado do servidor", () => {
    const juiz = (verdict: string | null) => estadoDaCaixa(no({ role: "judge", papel: "juiz", judgment: { verdict }, estado: { codigo: "ocioso", texto: "Ocioso", motivo: null, prova: "x" } }));
    expect(juiz("UPHELD")).toMatchObject({ codigo: "concluido", texto: "Aceito" });
    expect(juiz("REFUTED por 2 critérios")).toMatchObject({ codigo: "falhou", texto: "Refutado" });
    expect(juiz(null)).toMatchObject({ codigo: "ocioso" });
  });
});

it("vereditoTexto: português, e o que não se conhece vira 'sem veredito'", () => {
  expect(["UPHELD", "REFUTED", "UNAVAILABLE", "SKIPPED", "", null, undefined].map((v) => vereditoTexto(v))).toEqual(["aceito", "refutado", "sem veredito", "sem veredito", "sem veredito", "sem veredito", "sem veredito"]);
});

// as tentativas (junção do mesmo trabalho) saíram para src/lib/tentativas.ts: ver tests/unit/tentativas.spec.ts
