// Apoio dos testes do catálogo: a regra do texto e das colunas e campos derivados. Só dados do próprio repositório.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "vitest";
import type { Campo } from "../../src/server/catalogo";
import { REPO } from "./helpers";

const ARQUIVO = /(?:src|scripts|tests|factory)\/[\w./[\]-]+\.(?:tsx|ts|py|sh|mjs)/g;

/** Texto que existe e não leva caminho pessoal nem endereço de e-mail. */
export function textoBom(texto: unknown, onde: string) {
  expect(typeof texto === "string" && texto.trim() !== "", `${onde}: sem texto`).toBe(true);
  expect(texto as string, onde).not.toMatch(/\/home\/|\/Users\/|[\w.]+@[\w-]+\.\w/);
}

/** `de` ou `para`: cita arquivos do repositório que existem, e um deles usa o nome da coluna ou do campo. */
function cita(texto: string, nome: string, onde: string) {
  const citados = texto.match(ARQUIVO) ?? [];
  expect(citados.length, `${onde}: não cita arquivo do repositório: ${texto}`).toBeGreaterThan(0);
  for (const f of citados) expect(existsSync(join(REPO, f)), `${onde}: ${f} não existe`).toBe(true);
  const usa = new RegExp(`(?<![A-Za-z0-9])${nome}(?![A-Za-z0-9_])`);
  expect(citados.some((f) => usa.test(readFileSync(join(REPO, f), "utf8"))), `${onde}: nenhum arquivo citado usa "${nome}"`).toBe(true);
}

/** Um texto simples, ou { porque, de, para }. `exigeDerivado`: tem de ser o objeto. `para` sem leitor começa com "ninguém". */
export function campoBom(campo: Campo, nome: string, onde: string, exigeDerivado: boolean) {
  if (typeof campo === "string") {
    expect(exigeDerivado, `${onde}: é derivado e precisa de porque, de e para`).toBe(false);
    textoBom(campo, onde);
    return;
  }
  textoBom(campo.porque, `${onde}.porque`);
  textoBom(campo.de, `${onde}.de`);
  textoBom(campo.para, `${onde}.para`);
  cita(campo.de, nome, `${onde}.de`);
  if (!campo.para.startsWith("ninguém")) cita(campo.para, nome, `${onde}.para`);
}
