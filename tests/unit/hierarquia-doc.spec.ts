import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "./helpers";

const DOC = "docs/hierarquia-e-cartoes.md";
const TITULO = "## 5. Respostas pelo que o sistema faz hoje";
/** Os itens em que o código não decide: a resposta termina com `Escolha em aberto:`. Os demais não levam essa linha. */
const ESCOLHAS = [1, 3, 4, 5, 6, 7, 8];
/** `arquivo:linha` ou `arquivo:inicio-fim`. O prefixo `factory_engineering:` é a Factory, fora deste repositório. */
const CITACAO = /(factory_engineering:)?([\w./\[\]-]+\.\w+):(\d+)(?:-(\d+))?/g;

const lerDoc = (): string => readFileSync(join(REPO, DOC), "utf8");

/** A seção 5: do título até o próximo título de nível 2, ou o fim do arquivo. */
function secao5(texto: string): string {
  const inicio = texto.indexOf(TITULO);
  expect(inicio, `${DOC}: falta o título "${TITULO}"`).toBeGreaterThanOrEqual(0);
  const resto = texto.slice(inicio + TITULO.length);
  const fim = resto.search(/^## /m);
  return fim < 0 ? resto : resto.slice(0, fim);
}

/** Os itens numerados da seção: cada um vai do `N. ` até o item seguinte. */
function itensDa(secao: string): { numero: number; texto: string }[] {
  return secao
    .split(/^(?=\d+\. )/m)
    .filter((parte) => /^\d+\. /.test(parte))
    .map((texto) => ({ numero: Number(/^\d+/.exec(texto)![0]), texto }));
}

/** As linhas do item, sem espaço nas pontas e sem as vazias. */
const linhasDe = (texto: string): string[] => texto.split("\n").map((l) => l.trim()).filter((l) => l !== "");

describe("hierarquia e cartões: seção 5", () => {
  test("B-3 tem os oito itens numerados, e cada um cita caminho:linha deste repositório", () => {
    const itens = itensDa(secao5(lerDoc()));
    expect(itens.map((i) => i.numero)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const item of itens) {
      const daCasa = [...item.texto.matchAll(CITACAO)].filter((m) => m[1] === undefined);
      expect(daCasa.length, `item ${item.numero}: sem caminho:linha deste repositório`).toBeGreaterThan(0);
    }
  });

  test("B-3 todo caminho citado, sem o prefixo da Factory, existe e tem as linhas citadas", () => {
    for (const m of secao5(lerDoc()).matchAll(CITACAO)) {
      if (m[1] !== undefined) continue;
      const caminho = m[2]!;
      const inicio = Number(m[3]);
      const fim = Number(m[4] ?? m[3]);
      expect(existsSync(join(REPO, caminho)), `${caminho}: não existe`).toBe(true);
      const conteudo = readFileSync(join(REPO, caminho), "utf8");
      const linhas = conteudo.endsWith("\n") ? conteudo.split("\n").length - 1 : conteudo.split("\n").length;
      expect(inicio, `${m[0]}: a linha inicial é 1 ou mais`).toBeGreaterThanOrEqual(1);
      expect(inicio, `${m[0]}: a linha inicial passa da final`).toBeLessThanOrEqual(fim);
      expect(fim, `${m[0]}: o arquivo tem ${linhas} linhas`).toBeLessThanOrEqual(linhas);
    }
  });

  test("B-2 só as perguntas de escolha terminam com 'Escolha em aberto:' e a recomendação", () => {
    for (const item of itensDa(secao5(lerDoc()))) {
      const linhas = linhasDe(item.texto);
      const abertas = linhas.filter((l) => l.startsWith("Escolha em aberto:"));
      if (ESCOLHAS.includes(item.numero)) {
        expect(abertas, `item ${item.numero}: falta a linha "Escolha em aberto:"`).toHaveLength(1);
        expect(linhas.at(-1), `item ${item.numero}: a linha "Escolha em aberto:" tem de ser a última`).toBe(abertas[0]);
        expect(abertas[0], `item ${item.numero}: sem a recomendação`).toMatch(/Recomendo/);
      } else {
        expect(abertas, `item ${item.numero}: não é escolha, não leva "Escolha em aberto:"`).toHaveLength(0);
      }
    }
  });
});
