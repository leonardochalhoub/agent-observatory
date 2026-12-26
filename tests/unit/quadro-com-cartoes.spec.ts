// Folha quadro-com-cartoes (R-8, R-9): os textos que dizem que o quadro mostra todas, nos três idiomas, e as frases de contagem que saem.
// Testes do supervisor, commitados antes do bind. Sem dado real: o texto é o da tabela de tradução.
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const TEXTOS: Record<string, string[]> = JSON.parse(readFileSync(new URL("../../src/i18n/sprint-quadro.json", import.meta.url), "utf8"));

// QC-1 (B-2, R-8): a sprint aberta sem histórias desta factory diz que ali estão todas, em pt, es e en.
test("QC-1 B-2 a linha da sprint aberta vazia diz que ali estão todas, em pt, es e en", () => {
  expect(TEXTOS["Nada na Sprint {n} ainda. Aqui estão todas as tarefas."]).toEqual([
    "Nada en la Sprint {n} todavía. Aquí están todas las tareas.",
    "Nothing in Sprint {n} yet. All tasks are here.",
  ]);
});

// QC-2 (B-1, R-8): sem sprint aberta, a linha diz isso e que ali estão todas, em pt, es e en.
test("QC-2 B-1 sem sprint aberta, a linha diz que não há sprint aberta e que ali estão todas, em pt, es e en", () => {
  expect(TEXTOS["Nenhuma sprint aberta. Aqui estão todas as tarefas."]).toEqual([
    "Ninguna sprint abierta. Aquí están todas las tareas.",
    "No open sprint. All tasks are here.",
  ]);
});

// QC-3 (B-6, R-8): as frases que contavam as tarefas de fora da sprint saem da tabela, junto com o botão "Ver as tarefas".
test("QC-3 B-6 as frases que contavam as tarefas fora da sprint, e o botão Ver as tarefas, saem da tabela", () => {
  const velhas = ["Nada na Sprint {n} ainda. {m} tarefas fora dela.", "Nada na Sprint {n} ainda. 1 tarefa fora dela.", "Ver as tarefas"];
  for (const velha of velhas) expect(Object.keys(TEXTOS)).not.toContain(velha);
});
