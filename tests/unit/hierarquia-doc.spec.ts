import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { REPO } from "./helpers";

const DOC = "docs/hierarquia-e-cartoes.md";
const TITULO = "## 5. Respostas pelo que o sistema faz hoje";
/** Marcador de pergunta em aberto: nenhum item da seção 5 pode levá-lo. */
const EM_ABERTO = "Escolha em aberto:";
/** Nome do repositório privado, montado em pedaços para este arquivo não o conter. */
const NOME_PRIVADO = ["factory", "engineering"].join("_");
/** `arquivo:linha` ou `arquivo:inicio-fim`. O prefixo `factory:` é a Factory, fora deste repositório. */
const CITACAO = /(factory:)?([\w./\[\]-]+\.\w+):(\d+)(?:-(\d+))?/g;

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

  test("B-1 nenhum item da seção 5 leva a linha 'Escolha em aberto:'", () => {
    for (const item of itensDa(secao5(lerDoc()))) {
      expect(item.texto, `item ${item.numero}: leva "${EM_ABERTO}", nada fica em aberto`).not.toContain(EM_ABERTO);
    }
  });

  test("B-2 reprova se o nome do repositório privado voltar à página", () => {
    expect(lerDoc(), `${DOC}: publica o nome do repositório privado`).not.toContain(NOME_PRIVADO);
  });
});

const SECAO3 = "## 3. Manual ou automático";

describe("hierarquia e cartões: seção 3", () => {
  test("B-4 a seção 3 lista cartao.ts vincular com a sintaxe, as checagens em ordem e as saídas 0, 2 e 1; a regra só este comando move cartão segue", () => {
    const texto = lerDoc();
    const inicio = texto.indexOf(SECAO3);
    expect(inicio, `${DOC}: falta o título "${SECAO3}"`).toBeGreaterThanOrEqual(0);
    const resto = texto.slice(inicio + SECAO3.length);
    const fim = resto.search(/^## /m);
    const secao = fim < 0 ? resto : resto.slice(0, fim);
    expect(secao).toContain("cartao.ts vincular");
    expect(secao).toContain("vincular --historia <número> --epico <EP-n> --factory <id> --bot <nome> --autor <especialista>");
    expect(secao).toContain("nesta ordem");
    expect(secao).toContain("Saída 0");
    expect(secao).toContain("Saída 2");
    expect(secao).toContain("Saída 1");
    expect(secao).toContain("só este comando move cartão");
  });
});
