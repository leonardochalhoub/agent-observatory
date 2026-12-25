// Folha codigo-til: o registro real grava "pasta" com "~/"; a leitura expande antes de o git ler. Dados INVENTADOS.
import { writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { expandeTil, lerRegistroDoCodigo } from "../../src/server/codigo";
import { tmp } from "./helpers";

test('TIL-1 (B-1): "~/x" vira a pasta do usuário seguida de x', () => {
  expect(expandeTil("~/x")).toBe(join(homedir(), "x"));
});

test('TIL-2 (B-1): "~" sozinho vira a pasta do usuário', () => {
  expect(expandeTil("~")).toBe(homedir());
});

test("TIL-3 (B-1): caminho absoluto fica como está", () => {
  expect(expandeTil("/srv/exemplo-inventado/repo")).toBe("/srv/exemplo-inventado/repo");
});

test('TIL-4 (B-1): "~" no meio do caminho fica como está', () => {
  expect(expandeTil("a~b")).toBe("a~b");
});

test("TIL-5 (B-1): o registro lido já traz a pasta expandida, e o ramo fica igual", () => {
  const arquivo = join(tmp(), "codigo.json");
  writeFileSync(arquivo, JSON.stringify({ "fabrica-a": { pasta: "~/repo-inventado", ramo: "ramo-inventado" } }));
  expect(lerRegistroDoCodigo(arquivo)).toEqual([{ factory: "fabrica-a", pasta: join(homedir(), "repo-inventado"), ramo: "ramo-inventado" }]);
});
