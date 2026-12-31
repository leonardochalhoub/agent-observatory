// Quem gravou a linha do painel (`quem` de `painel.jsonl`): o épico e a troca de épico que um agente grava saem com `quem: "agente"`; sem o último argumento, segue `"dono"`. Nomes e números inventados (loja "Aurora", tarefa 501, épicos EP-n). Cada teste cria a sua pasta; nada toca a pasta real.
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { gravaEpico, gravaEpicoDaTarefa, lePainel, type EpicoNovo } from "../../src/server/painel-arquivo";

const EM = "2026-12-24T17:30:00.000Z";
const NOVO: EpicoNovo = { factory: "aurora", nome: "Boreal pronto", objetivo: "", cor: "ardosia" };

let dir = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "obs-painel-quem-"));
  vi.stubEnv("OBS_AGILE", dir);
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const arquivo = () => join(dir, "painel.jsonl");
/** As linhas gravadas no arquivo, como objetos, na ordem em que entraram. */
const linhas = (): Record<string, unknown>[] => readFileSync(arquivo(), "utf8").trim().split("\n").map((l) => JSON.parse(l));

test("QA-1 (B-1) épico gravado por agente: a linha sai com quem agente e lePainel() o lê como os outros", () => {
  expect(gravaEpico(NOVO, null, "agente")).toBe(1);
  expect(linhas()).toEqual([expect.objectContaining({ v: 1, tipo: "epico", chave: "EP-1", quem: "agente", nome: "Boreal pronto" })]);
  const p = lePainel();
  expect(p.epicos.get("EP-1")).toMatchObject({ chave: "EP-1", factory: "aurora", nome: "Boreal pronto", cor: "ardosia" });
  expect(p.versao).toBe(1);
});

test("QA-2 (B-1) troca de épico da tarefa gravada por agente: quem agente, e o mapa e as mudanças saem como os da pessoa", () => {
  gravaEpicoDaTarefa(501, "EP-7", null, "EP-7", "agente");
  expect(lePainel().epicoDaTarefa.get(501)).toMatchObject({ valor: "EP-7" });
  gravaEpicoDaTarefa(501, null, "EP-7", null, "agente");
  expect(linhas().map((l) => [l.tipo, l.quem])).toEqual([["epico-da-tarefa", "agente"], ["epico-da-tarefa", "agente"]]);
  const p = lePainel();
  expect(p.epicoDaTarefa.has(501)).toBe(false);
  expect(p.mudancas).toEqual([
    expect.objectContaining({ tipo: "epico-da-tarefa", tarefa: 501, valor: "EP-7", antes: null, depois: "EP-7" }),
    expect.objectContaining({ tipo: "epico-da-tarefa", tarefa: 501, valor: null, antes: "EP-7", depois: null }),
  ]);
  expect(p.versao).toBe(2);
});

test("QA-3 (B-2) sem o último argumento, as duas funções gravam quem dono, como as rotas de hoje", () => {
  gravaEpico(NOVO, null);
  gravaEpicoDaTarefa(501, "EP-1", null, "EP-1");
  expect(linhas().map((l) => l.quem)).toEqual(["dono", "dono"]);
});

test("QA-4 (legado) linha antiga de épico segue lida, com quem ou sem o campo; a do agente entra depois dela", () => {
  writeFileSync(arquivo(), [
    JSON.stringify({ v: 1, id: "00000000-0000-4000-8000-000000000401", em: EM, quem: "dono", tipo: "epico", chave: "EP-3", factory: "aurora", nome: "Horta pronta", objetivo: "", cor: "oliva" }),
    JSON.stringify({ v: 1, id: "00000000-0000-4000-8000-000000000402", em: EM, tipo: "epico-da-tarefa", tarefa: 501, valor: "EP-3", antes: null, depois: "EP-3" }),
  ].join("\n") + "\n");
  gravaEpicoDaTarefa(501, null, "EP-3", null, "agente");
  const p = lePainel();
  expect(p.epicos.get("EP-3")).toMatchObject({ nome: "Horta pronta", cor: "oliva" });
  expect(p.epicoDaTarefa.has(501)).toBe(false);
  expect(p.mudancas).toHaveLength(2);
  expect(linhas().at(-1)).toMatchObject({ tipo: "epico-da-tarefa", quem: "agente", valor: null });
});

test("QA-5 (colisão) a chave segue o maior EP-n do arquivo mais um, também para o épico do agente", () => {
  writeFileSync(arquivo(), JSON.stringify({ v: 1, id: "00000000-0000-4000-8000-000000000501", em: EM, quem: "dono", tipo: "epico", chave: "EP-40", factory: "aurora", nome: "Horta pronta", objetivo: "", cor: "oliva" }) + "\n");
  gravaEpico(NOVO, null, "agente");
  gravaEpico({ ...NOVO, nome: "Vitrine" }, null);
  expect(linhas().slice(1).map((l) => [l.chave, l.quem])).toEqual([["EP-41", "agente"], ["EP-42", "dono"]]);
});

test("QA-6 (falha) erro de escrita no painel: a gravação lança e não cria a pasta do destino", () => {
  // o arquivo aponta para uma pasta que não existe: a leitura dá vazio e a escrita falha
  symlinkSync(join(dir, "nao-existe", "destino.jsonl"), arquivo());
  expect(() => gravaEpico(NOVO, null, "agente")).toThrow();
  expect(() => gravaEpicoDaTarefa(501, "EP-1", null, "EP-1", "agente")).toThrow();
  expect(existsSync(join(dir, "nao-existe"))).toBe(false);
});
