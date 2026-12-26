import { appendFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { lerRegistro } from "../../src/server/agile/registro";

afterEach(() => vi.unstubAllEnvs());

test("nome formal é lido, atualiza sem reler a página seguinte e null desfaz", () => {
  const dir = mkdtempSync(join(tmpdir(), "nomes-formais-"));
  const arquivo = join(dir, "factory.jsonl");
  writeFileSync(arquivo, JSON.stringify({ tipo: "historia", numero: 232, epico: null, pontos: null }) + "\n");
  vi.stubEnv("OBS_AGILE", dir);
  appendFileSync(arquivo, JSON.stringify({ tipo: "historia", numero: 232, nome: "OBS-232 Nome aprovado", de: "Título Orca" }) + "\n");
  expect(lerRegistro().historias.get(232)?.nome).toBe("OBS-232 Nome aprovado");
  appendFileSync(arquivo, JSON.stringify({ tipo: "historia", numero: 232, nome: null, de: "Título Orca" }) + "\n");
  expect(lerRegistro().historias.get(232)?.nome).toBeNull();
});

test("linha formal sem de é ilegível e não altera história", () => {
  const dir = mkdtempSync(join(tmpdir(), "nomes-formais-"));
  writeFileSync(join(dir, "factory.jsonl"), JSON.stringify({ tipo: "historia", numero: 232, nome: "OBS-232 Nome" }) + "\n");
  vi.stubEnv("OBS_AGILE", dir);
  const r = lerRegistro();
  expect(r.historias.has(232)).toBe(false);
  expect(r.avisos).toEqual([{ tipo: "linha-ilegivel", n: 1 }]);
});

test.each(["", "   "]) ("nome %j é ilegível e invalida nome formal anterior", (nome) => {
  const dir = mkdtempSync(join(tmpdir(), "nomes-formais-"));
  const arquivo = join(dir, "factory.jsonl");
  writeFileSync(arquivo, [
    JSON.stringify({ tipo: "epico", chave: "EP-1", factory: "f", nome: "Epic" }),
    JSON.stringify({ tipo: "historia", numero: 232, epico: "EP-1", pontos: 5, origem: "estimado" }),
    JSON.stringify({ tipo: "historia", numero: 232, nome: "Formal", de: "Orca" }),
    JSON.stringify({ tipo: "historia", numero: 232, nome, de: "Orca", epico: "EP-1", pontos: 5, origem: "estimado" }),
  ].join("\n") + "\n");
  vi.stubEnv("OBS_AGILE", dir);
  const r = lerRegistro();
  expect(r.historias.get(232)).toMatchObject({ epico: "EP-1", pontos: { valor: 5 }, nome: null });
  expect(r.avisos).toEqual([{ tipo: "linha-ilegivel", n: 1 }]);
});

test("reversão nome null não exige de", () => {
  const dir = mkdtempSync(join(tmpdir(), "nomes-formais-"));
  const arquivo = join(dir, "factory.jsonl");
  writeFileSync(arquivo, JSON.stringify({ tipo: "historia", numero: 232, nome: "Formal", de: "Orca" }) + "\n");
  vi.stubEnv("OBS_AGILE", dir);
  appendFileSync(arquivo, JSON.stringify({ tipo: "historia", numero: 232, nome: null }) + "\n");
  expect(lerRegistro().historias.get(232)?.nome).toBeNull();
});
