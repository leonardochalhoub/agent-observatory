// Nome de execução montado no servidor com papel genérico ou reserva sem tarefa sai no idioma da tela (tarefa 405).
import { afterEach, describe, expect, test } from "vitest";
import { nomeNaTela } from "../../src/components/Traces";
import { define } from "../../src/lib/idioma";

afterEach(() => define("pt"));

const nome = (name: string, papel?: "agente" | "worker" | "juiz" | "supervisor") => nomeNaTela({ name, papel });

describe("nome montado no servidor", () => {
  test.each([
    ["pt", "Agente · tarefa não identificada", "WORKER · tarefa não identificada", "tarefa não identificada"],
    ["es", "Agente · tarea sin identificar", "WORKER · tarea sin identificar", "tarea sin identificar"],
    ["en", "Agent · task not identified", "WORKER · task not identified", "task not identified"],
  ] as const)("em %s", (idioma, agente, worker, supervisor) => {
    define(idioma);
    expect(nome("Agente · tarefa não identificada", "agente")).toBe(agente);
    expect(nome("WORKER · tarefa não identificada", "worker")).toBe(worker);
    expect(nome("tarefa não identificada", "supervisor")).toBe(supervisor);
    expect(nome("Agente · tarefa não identificada")).toBe(agente);
  });

  test("especialista e título de tarefa são dado: saem como vieram", () => {
    define("en");
    expect(nome("python-developer · tarefa não identificada")).toBe("python-developer · task not identified");
    expect(nome("Agente · Arrumar a tarefa não identificada")).toBe("Agent · Arrumar a tarefa não identificada");
    expect(nome("Arrumar a tarefa não identificada")).toBe("Arrumar a tarefa não identificada");
    expect(nome("JUIZ de código e SQL · tarefa não identificada", "juiz")).toBe("Code and SQL JUDGE · task not identified");
  });
});
