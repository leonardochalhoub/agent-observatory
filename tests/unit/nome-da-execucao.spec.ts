// Tarefa 328: o passo da execução no caminho diz o número (tirado do href) e, em português, a hora como "16h42".
import { describe, expect, test } from "vitest";
import { nomeDaExecucao } from "../../src/lib/nome-da-execucao";

describe("nomeDaExecucao", () => {
  test("NE-1 hoje: número antes da hora, no jeito de cada idioma", () => {
    expect(nomeDaExecucao("das 16:42", "/?run=8751", "pt")).toBe("8751 das 16h42");
    expect(nomeDaExecucao("de las 16:42", "/?run=8751", "es")).toBe("8751 de las 16:42");
    expect(nomeDaExecucao("at 16:42", "/?run=8751", "en")).toBe("8751 at 16:42");
  });
  test("NE-2 outro dia e sem horário", () => {
    expect(nomeDaExecucao("de 21/12 às 21:10", "/?run=2", "pt")).toBe("2 de 21/12 às 21h10");
    expect(nomeDaExecucao("sem horário registrado", "/?run=9", "pt")).toBe("9 sem horário registrado");
  });
  test("NE-3 sem número no href, o texto fica como veio", () => {
    for (const href of [null, "/traces", "/?run=abc", "/?run="]) expect(nomeDaExecucao("das 16:42", href, "pt"), String(href)).toBe("das 16:42");
  });
});
