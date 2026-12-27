// Contrato: append em JSONL cujo registro final válido não tem LF deve separar
// o próximo objeto, e os leitores devem preservar os dois registros.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { fechaSprint, estadoDasSprints } from "../../src/server/agile/sprints";
import { acaoDoRitual, estadoDosRituais } from "../../src/server/agile/rituais";
import { tmp } from "./helpers";

afterEach(() => vi.unstubAllEnvs());
const j = (v: object) => JSON.stringify(v);
const factory = { tipo: "factory", id: "loja-aurora", sigla: "LAU" };
const agora = new Date("2026-12-22T18:00:00.000Z");

test("LEG-S-1 preserva início legado válido sem LF após append normal de fechamento", () => {
  const dir = tmp();
  vi.stubEnv("OBS_AGILE", dir);
  writeFileSync(join(dir, "factory.jsonl"), j(factory) + "\n");
  const arquivo = join(dir, "sprints.jsonl");
  writeFileSync(arquivo, j({ v: 1, tipo: "sprint-iniciou", factory: "loja-aurora", ano: 2026, numero: 26, em: "2026-12-22T17:00:00.000Z" }));
  expect(fechaSprint("loja-aurora", new Date("2026-12-25T20:00:00.000Z"), {}, []).ok).toBe(true);
  const estado = estadoDasSprints("loja-aurora", agora);
  expect(estado.aberta).toBeNull();
  expect(estado.revisoes).toHaveLength(1);
  expect(estado.revisoes[0]?.numero).toBe(26);
  const linhas = readFileSync(arquivo, "utf8").trimEnd().split("\n");
  expect(linhas).toHaveLength(2);
  expect(linhas.map((linha) => JSON.parse(linha).tipo)).toEqual(["sprint-iniciou", "sprint-fechou"]);
});

test("LEG-R-1 preserva ritual legado válido sem LF após append normal", () => {
  const dir = tmp();
  vi.stubEnv("OBS_AGILE", dir);
  writeFileSync(join(dir, "factory.jsonl"), j(factory) + "\n");
  const arquivo = join(dir, "rituais.jsonl");
  const base = { v: 1, tipo: "ritual-aceito", factory: "loja-aurora", ano: 2026, numero: 26, chave: "Refinamento", em: "2026-12-22T17:00:00.000Z" };
  writeFileSync(arquivo, j(base));
  const before = estadoDosRituais("loja-aurora", agora, 3);
  expect(before.sugestao?.aceita).toBe(true);
  expect(acaoDoRitual("loja-aurora", "desfazer", "Refinamento", agora, 3).ok).toBe(true);
  // Confere também os registros gravados, pois ausência de histórico deixa aceita em false.
  expect(estadoDosRituais("loja-aurora", agora, 3).sugestao?.aceita).toBe(false);
  const linhas = readFileSync(arquivo, "utf8").trimEnd().split("\n");
  expect(linhas).toHaveLength(2);
  expect(linhas.map((linha) => JSON.parse(linha).tipo)).toEqual(["ritual-aceito", "ritual-desfeito"]);
});
