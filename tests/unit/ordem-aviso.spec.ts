// Aviso depois de gravar a ordem ou a Revisão (`avisaGravacao`, em runtime.ts). Sem servidor: o estado do processo é um espião.
import { afterEach, expect, test, vi } from "vitest";

const estado = globalThis as any;

async function avisa(): Promise<() => void> {
  const mod: any = await import("../../src/server/runtime").catch(() => ({}));
  expect(typeof mod.avisaGravacao, "src/server/runtime.ts exporta avisaGravacao").toBe("function");
  return mod.avisaGravacao;
}

afterEach(() => {
  delete estado.observatory;
});

test("A-1 (B-8) depois de gravar, as respostas prontas são marcadas como mudadas e cada tela é avisada", async () => {
  const dispara = await avisa();
  const prontas = vi.fn();
  const hora = vi.fn();
  const tela = vi.fn();
  estado.observatory = { db: {}, config: {}, listeners: new Set([tela]), prontas: { mudou: prontas }, naHora: { mudou: hora } };
  dispara();
  // uma vez cada: a resposta velha não pode voltar por causa de um aviso duplicado
  expect(prontas).toHaveBeenCalledTimes(1);
  expect(hora).toHaveBeenCalledTimes(1);
  expect(tela).toHaveBeenCalledTimes(1);
  expect(tela).toHaveBeenCalledWith([]);
});

test("A-2 (B-8) dentro da linha à parte, sem respostas prontas, o aviso não quebra e ainda avisa as telas", async () => {
  const dispara = await avisa();
  const tela = vi.fn();
  estado.observatory = { db: {}, config: {}, listeners: new Set([tela]) };
  expect(() => dispara()).not.toThrow();
  expect(tela).toHaveBeenCalledTimes(1);
});
