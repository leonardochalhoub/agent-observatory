// A varredura guardada: quem pede de novo não espera a nova, uma nova por vez, e a falha deixa a última boa.
// A linha à parte é trocada por uma falsa, que só responde quando o teste manda.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { tmp } from "./helpers";

const linhas = vi.hoisted(() => [] as { raizes: string[]; emite: (evento: string, valor?: unknown) => void }[]);
vi.mock("node:worker_threads", async (original) => {
  const { EventEmitter } = await import("node:events");
  class Worker extends EventEmitter {
    constructor(_url: URL, opcoes: { workerData: { raizes: string[] } }) {
      super();
      linhas.push({ raizes: opcoes.workerData.raizes, emite: (evento, valor) => void this.emit(evento, valor) });
    }
    unref() {}
  }
  return { ...(await original<typeof import("node:worker_threads")>()), Worker };
});

const { prepara, varredura } = await import("../../src/server/descoberta");

const projeto = (raiz: string, nome: string) => {
  mkdirSync(join(raiz, nome, "factory"), { recursive: true });
  writeFileSync(join(raiz, nome, "factory", "runs.jsonl"), "");
};
const nomes = (raiz: string) => varredura([raiz]).lista.map((a) => a.pasta);
const achado = (pasta: string) => ({ pasta, caminho: `/x/${pasta}`, temYaml: false, yaml: null, raiz: "" });
const passa = (ms: number) => vi.setSystemTime(Date.now() + ms);

beforeEach(() => {
  linhas.length = 0;
  vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => vi.useRealTimers());

test("VT-1 guarda vencida: responde a última na hora, com uma só varredura nova em curso, e depois entrega a nova", () => {
  const raiz = tmp();
  projeto(raiz, "loja-aurora");
  expect(nomes(raiz)).toEqual(["loja-aurora"]);
  passa(31_000);
  expect(nomes(raiz)).toEqual(["loja-aurora"]);
  expect(nomes(raiz)).toEqual(["loja-aurora"]);
  expect(linhas.map((l) => l.raizes)).toEqual([[raiz]]);
  linhas[0].emite("message", [achado("loja-boreal")]);
  expect(nomes(raiz)).toEqual(["loja-boreal"]);
  expect(linhas).toHaveLength(1);
});

test.each(["error", "exit"])("VT-2 a varredura nova falha (%s): fica a última boa, e só se tenta de novo depois de 30 s", (evento) => {
  const raiz = tmp();
  projeto(raiz, "loja-aurora");
  nomes(raiz);
  passa(31_000);
  nomes(raiz);
  linhas[0].emite(evento, evento === "error" ? new Error("falhou") : 1);
  expect(nomes(raiz)).toEqual(["loja-aurora"]);
  expect(linhas).toHaveLength(1);
  passa(31_000);
  expect(nomes(raiz)).toEqual(["loja-aurora"]);
  expect(linhas).toHaveLength(2);
});

test("VT-3 primeira subida: prepara() faz a varredura na linha à parte, uma só, e a leitura seguinte a usa", async () => {
  const raiz = tmp();
  const um = prepara([raiz]);
  const outro = prepara([raiz]);
  expect(linhas).toHaveLength(1);
  linhas[0].emite("message", [achado("loja-cedro")]);
  await Promise.all([um, outro]);
  expect(nomes(raiz)).toEqual(["loja-cedro"]);
});

test("VT-4 primeira subida com falha: prepara() termina sem erro, e a leitura varre na própria linha", async () => {
  const raiz = tmp();
  projeto(raiz, "loja-aurora");
  const pronta = prepara([raiz]);
  linhas[0].emite("error", new Error("falhou"));
  await expect(pronta).resolves.toBeUndefined();
  expect(nomes(raiz)).toEqual(["loja-aurora"]);
});
