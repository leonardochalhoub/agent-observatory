// revisao-idioma-aplicada: as correções apontadas na revisão de espanhol e inglês estão nas tabelas de src/i18n.
// coluna 0 = espanhol, coluna 1 = inglês.
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { REPO } from "./helpers";

type Correcao = { arquivo: string; chave: string; coluna: 0 | 1; sugerida: string };
const ler = <T>(caminho: string) => JSON.parse(readFileSync(`${REPO}/${caminho}`, "utf8")) as T;
const correcoes = ler<Correcao[]>("tests/fixtures/revisao-idioma-aplicada.json");

test("RA-1: toda correção apontada está aplicada na tabela", () => {
  const faltam = correcoes.filter((c) => ler<Record<string, string[]>>(c.arquivo)[c.chave]?.[c.coluna] !== c.sugerida);
  expect(faltam.map((c) => `${c.arquivo} [${c.coluna}] ${c.chave}`)).toEqual([]);
});
