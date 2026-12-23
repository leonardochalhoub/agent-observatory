// F18a caixa-brilho: o estado que a caixa mostra, o veredito do juiz e as tentativas em sequência. Funções puras de src/lib/caixa.ts.
import { describe, expect, it } from "vitest";
import { estadoDaCaixa, tentativas, vereditoTexto } from "../../src/lib/caixa";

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

describe("tentativas", () => {
  // horas em UTC; a tela mostra São Paulo (UTC-3)
  const executor = (id: number, de: string, ate: string | null, extra = {}) => no({ id, own: { startedAt: `2026-12-22T${de}Z`, endedAt: ate && `2026-12-22T${ate}Z` }, ...extra });
  const spawn = (from: number, ...to: number[]) => to.map((t) => ({ from, to: t, kind: "spawn" }));

  it("a mesma etapa refeita em sequência diz qual tentativa é e quando começou, pela ordem de início", () => {
    const nos = [executor(4, "17:57:27", "17:57:31"), executor(2, "17:55:41", "17:56:32"), executor(3, "18:00:50", "18:01:22")];
    const t = tentativas(nos, spawn(9, 2, 3, 4));
    expect([2, 4, 3].map((id) => t.get(id))).toEqual(["tentativa 1 de 3 · começou 14:55", "tentativa 2 de 3 · começou 14:57", "tentativa 3 de 3 · começou 15:00"]);
  });

  it("a que ainda está rodando conta, se for a última", () => {
    const t = tentativas([executor(2, "17:55:41", "17:56:32"), executor(3, "17:58:00", null, { status: "running" })], spawn(9, 2, 3));
    expect(t.get(3)).toBe("tentativa 2 de 2 · começou 14:58");
  });

  it("caixas que rodaram ao mesmo tempo não são tentativas", () => {
    expect(tentativas([executor(2, "17:55:00", "18:10:00"), executor(3, "17:56:00", "18:05:00")], spawn(9, 2, 3)).size).toBe(0);
  });

  it("uma só, outro título, outro criador, juiz ou sem hora de início: nada", () => {
    const base = [executor(2, "17:55:41", "17:56:32"), executor(3, "17:58:00", "17:59:00")];
    expect(tentativas(base.slice(0, 1), spawn(9, 2)).size).toBe(0);
    expect(tentativas([base[0], { ...base[1], name: "Outra etapa" }], spawn(9, 2, 3)).size).toBe(0);
    expect(tentativas(base, [...spawn(9, 2), ...spawn(8, 3)]).size).toBe(0);
    expect(tentativas(base.map((n) => ({ ...n, role: "judge", papel: "juiz" })), spawn(9, 2, 3)).size).toBe(0);
    expect(tentativas([base[0], no({ id: 3 })], spawn(9, 2, 3)).size).toBe(0);
  });
});
