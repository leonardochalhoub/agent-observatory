import { describe, expect, test } from "vitest";
import { nomeDoJuiz } from "../../src/components/Timeline";

// Combinações de papel e nome do juiz: o rótulo "juiz" já diz o papel, então o nome só aparece quando é outro.
describe("linha do tempo: nome do juiz sem repetir o papel", () => {
  test("R1 juiz com nome igual ao papel em português: sem nome extra", () => {
    expect(nomeDoJuiz("juiz")).toBeNull();
  });

  test("R2 juiz com nome igual ao papel em inglês (judge): sem nome extra", () => {
    expect(nomeDoJuiz("judge")).toBeNull();
  });

  test("R3 juiz com outro nome: o nome aparece depois do papel", () => {
    expect(nomeDoJuiz("Bruno")).toBe("Bruno");
  });

  test("R4 juiz sem nome (vazio, só espaços ou ausente): sem nome extra", () => {
    expect(nomeDoJuiz("")).toBeNull();
    expect(nomeDoJuiz("   ")).toBeNull();
    expect(nomeDoJuiz(null)).toBeNull();
    expect(nomeDoJuiz(undefined)).toBeNull();
  });

  test("R5 papel igual ao nome em outra caixa ou com espaços: vale a mesma regra", () => {
    expect(nomeDoJuiz("Judge")).toBeNull();
    expect(nomeDoJuiz("  JUIZ  ")).toBeNull();
  });

  test("R6 nome com quebra de linha: só a primeira linha conta", () => {
    expect(nomeDoJuiz("revisor\nprompt longo do agente")).toBe("revisor");
    expect(nomeDoJuiz("judge\nprompt longo do agente")).toBeNull();
  });
});
