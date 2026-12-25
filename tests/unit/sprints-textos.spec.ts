// Textos da barra de sprints (tarefa 302, folha de tela): cada texto novo está em `src/i18n/agile.json` com espanhol e inglês,
// e com os mesmos lugares ({n}, {a}...) em todos os idiomas. Textos que já existem em outra tabela não se repetem aqui (idioma.spec).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";

const REPO = fileURLToPath(new URL("../../", import.meta.url));
const tabela = JSON.parse(readFileSync(`${REPO}src/i18n/agile.json`, "utf8")) as Record<string, string[]>;

/** Os textos que a barra e a gaveta de revisão usam e que só existem na tabela de agile.json. */
const NOVOS = [
  "Iniciar a Sprint {n}",
  "Fechar a sprint",
  "Sprint {n} iniciada",
  "Revisão do fechamento",
  "Feitas ({n})",
  "Não terminadas ({n}): para onde vão?",
  "Voltar ao backlog",
  "Fechar a Sprint {n}",
  "Sprint {n} fechada. Passaram adiante: {k}",
  "Revisão da Sprint {n}",
  "{a} pts prontos de {b}. {c} pts seguem adiante.",
];

const lugares = (s: string): string[] => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();

// TXT-1 (B-6): cada texto novo tem espanhol e inglês, com os mesmos lugares do português. Conta: "Iniciar a Sprint {n}" tem o lugar {n}; os dois idiomas também.
test("TXT-1 B-6 cada texto novo da barra tem espanhol e inglês, com os mesmos lugares do português", () => {
  for (const chave of NOVOS) {
    const traducoes = tabela[chave];
    expect(traducoes, `falta na tabela: ${chave}`).toHaveLength(2);
    expect(lugares(traducoes![0]!), `espanhol de ${chave}`).toEqual(lugares(chave));
    expect(lugares(traducoes![1]!), `inglês de ${chave}`).toEqual(lugares(chave));
  }
});
