// F28 factories-idioma: o número e o plural da aba seguem o idioma escolhido, não o português fixo.
// Dados sintéticos; o idioma volta para português depois de cada teste.
import { afterEach, expect, test } from "vitest";
import { define } from "../../src/lib/idioma";
import { plural } from "../../src/lib/factories";

afterEach(() => define("pt"));

test("FI-1 plural em inglês põe o número no formato do inglês e a palavra no plural inglês; em espanhol, o formato espanhol", () => {
  define("en");
  expect(plural(1188, "tarefa", "tarefas")).toBe("1,188 tasks");
  expect(plural(1, "tarefa", "tarefas")).toBe("1 task");
  define("es");
  expect(plural(1188, "tarefa", "tarefas")).toBe("1188 tareas");
  define("pt");
  expect(plural(1188, "tarefa", "tarefas")).toBe("1.188 tarefas");
});
