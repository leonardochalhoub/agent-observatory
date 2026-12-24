// Estado verdadeiro de um agente (F18a): uma função pura, relógio fixo, só fixtures sintéticas.
import { describe, expect, it } from "vitest";
import { calcularEstado, type EntradaEstado } from "../../src/server/estado";
import { CODIGOS_ESTADO, TEXTO_ESTADO } from "../../src/lib/estado";

const AGORA = Date.parse("2026-12-22T12:00:00Z");
const seg = (s: number) => AGORA - s * 1000;
const base: EntradaEstado = {
  agora: AGORA, papel: "worker", nascido: true, respondeu: true, turnoAberto: false, ferramentaPendente: false,
  ultimaEscrita: seg(5), podeContinuar: false, aceita: null, superada: false, despacho: null, resultadoPai: null, filhosAtivos: false, veredito: null, origem: "registro de teste",
};
const e = (o: Partial<EntradaEstado>) => calcularEstado({ ...base, ...o });

describe("estado verdadeiro: uma fixture por estado", () => {
  it("criado: nascimento registrado e o modelo ainda não respondeu", () => {
    expect(e({ respondeu: false, turnoAberto: true }).codigo).toBe("criado");
  });
  it("andamento: turno aberto com escrita recente", () => {
    expect(e({ turnoAberto: true })).toMatchObject({ codigo: "andamento", texto: "Em andamento" });
  });
  it("andamento: comando de 3 min sem escrever continua em andamento", () => {
    expect(e({ turnoAberto: true, ferramentaPendente: true, ultimaEscrita: seg(180) }).codigo).toBe("andamento");
  });
  it("esperando: supervisor com filho ativo calado há mais de 60 s", () => {
    expect(e({ papel: "supervisor", turnoAberto: true, filhosAtivos: true, ultimaEscrita: seg(90) })).toMatchObject({ codigo: "esperando", texto: "Esperando WORKER" });
  });
  it("esperando: supervisor com filho ativo que já encerrou o turno", () => {
    expect(e({ papel: "supervisor", turnoAberto: false, filhosAtivos: true, podeContinuar: true }).codigo).toBe("esperando");
  });
  it("supervisor com filho ativo mas escrevendo agora segue em andamento", () => {
    expect(e({ papel: "supervisor", turnoAberto: true, filhosAtivos: true, ultimaEscrita: seg(10) }).codigo).toBe("andamento");
  });
  it("sem sinal: turno aberto e calado há mais de 30 min", () => {
    const r = e({ turnoAberto: true, ultimaEscrita: seg(45 * 60) });
    expect(r.codigo).toBe("sem-sinal");
    expect(r.texto).toBe("Sem sinal há 45 min");
  });
  it("sem sinal sem horário: turno aberto e nenhuma escrita registrada, texto sem número", () => {
    expect(e({ turnoAberto: true, ultimaEscrita: null })).toMatchObject({ codigo: "sem-sinal", texto: "Sem sinal" });
  });
  it("ocioso: turno encerrado numa conversa que pode continuar", () => {
    expect(e({ papel: "supervisor", podeContinuar: true })).toMatchObject({ codigo: "ocioso", texto: "Ocioso" });
  });
  it("sem resultado: turno encerrado em agente que não recebe mais mensagens, sem prova", () => {
    const r = e({});
    expect(r).toMatchObject({ codigo: "sem-resultado", texto: "Sem resultado" });
    expect(r.motivo).toMatch(/sucesso não confirmado/);
  });
  it("concluído: linha do registro com accepted true", () => {
    const r = e({ aceita: true, origem: "registro da fábrica, folha X, 22/12 08:33" });
    expect(r).toMatchObject({ codigo: "concluido", texto: "Concluído" });
    expect(r.prova).toContain("registro da fábrica");
  });
  it("concluído: despacho completed e resultado entregue ao pai sem erro", () => {
    expect(e({ papel: "supervisor", despacho: "completed" }).codigo).toBe("concluido");
    expect(e({ resultadoPai: "ok" }).codigo).toBe("concluido");
  });
  it("falhou: accepted false, sessão superada, despacho failed ou stopped, erro no pai (sempre com motivo)", () => {
    for (const o of [{ aceita: false }, { superada: true }, { despacho: "failed" as const }, { despacho: "stopped" as const }, { resultadoPai: "erro" as const }]) {
      const r = e(o);
      expect(r.codigo).toBe("falhou");
      expect(r.motivo).toBeTruthy();
    }
  });
});

describe("estado verdadeiro: as regras que não podem falhar", () => {
  it("tentativa que não passou nunca é concluída, nem com despacho completed ou turno encerrado", () => {
    expect(e({ aceita: false, despacho: "completed", resultadoPai: "ok" }).codigo).toBe("falhou");
    expect(e({ superada: true, aceita: true }).codigo).toBe("falhou");
  });
  it("fim de turno sozinho nunca é concluído", () => {
    expect(e({ turnoAberto: false }).codigo).not.toBe("concluido");
    expect(e({ turnoAberto: false, podeContinuar: true }).codigo).not.toBe("concluido");
  });
  it("juiz: o estado é o veredito, em português", () => {
    expect(e({ papel: "juiz", veredito: "aceito" })).toMatchObject({ codigo: "concluido", texto: "Aceito" });
    expect(e({ papel: "juiz", veredito: "refutado" })).toMatchObject({ codigo: "falhou", texto: "Refutado" });
  });
  it("nenhum texto traz inglês ou código interno", () => {
    const todos = [e({ turnoAberto: true }), e({ aceita: false }), e({ despacho: "failed" }), e({}), e({ papel: "juiz", veredito: "refutado" })];
    for (const r of todos) expect(`${r.texto} ${r.motivo ?? ""} ${r.prova}`).not.toMatch(/working|completed|failed|stopped|UPHELD|REFUTED|idle|running/i);
  });
  it("todo código tem texto e a prova diz de onde veio", () => {
    for (const c of CODIGOS_ESTADO) expect(TEXTO_ESTADO[c]).toBeTruthy();
    expect(e({ aceita: true, origem: "registro X" }).prova).toBe("registro X");
    expect(e({}).prova).toMatch(/dedução/);
  });
});
