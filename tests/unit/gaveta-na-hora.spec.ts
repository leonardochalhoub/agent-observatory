// Folha gaveta-na-hora (R-1, R-2, R-3): a gaveta da história lê a página da tarefa pela resposta pronta de uma URL só.
// A página não depende do número, então `?tarefa=<n>` com n válido usa a chave `/api/agile?tarefa=0`. Testes do supervisor, commitados antes do bind.
// Dados inventados ("Loja Aurora"). A pasta do registro é nova a cada caso.
import { rmSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET } from "../../src/app/api/agile/route";
import { BASE } from "../../src/server/prontas";
import { config, tmp } from "./helpers";

// a árvore é trocada por um fake que conta as chamadas; a fila da hora e a comum são fakes que dizem quem foi pedido
const fakes = vi.hoisted(() => ({ arvore: vi.fn(), naHora: undefined as any, prontas: undefined as any }));

vi.mock("../../src/server/agile/arvore", async (importOriginal) => {
  const real: any = await importOriginal();
  return { ...real, arvore: (...a: unknown[]) => fakes.arvore(...a) };
});

const loja = globalThis as any;
const ORIGEM = "http://127.0.0.1:4317";
const CANONICA = `${BASE}/api/agile?tarefa=0`;
const FABRICA = "loja-aurora";

// a história 101 é da Loja Aurora; as outras só dão forma à árvore
const ARVORE = {
  factories: [],
  epicos: [],
  avisos: [],
  ordem: { versao: 0, lista: {} },
  faixas: {},
  historias: [
    { numero: 101, factory: FABRICA, coluna: "planejada", pontos: null },
    { numero: 102, factory: FABRICA, coluna: "andamento", pontos: null },
  ],
};

const pronta = (arvore: unknown) => ({ status: 200, corpo: JSON.stringify(arvore), em: Date.now(), versao: 1 });
const pagina = (n: string) => new Request(`${ORIGEM}/api/agile?tarefa=${n}`);

let dir = "";
beforeEach(() => {
  dir = tmp();
  vi.stubEnv("OBS_NOW", "2026-12-26T15:00:00-03:00");
  fakes.arvore.mockReset();
  fakes.arvore.mockReturnValue(ARVORE);
  fakes.naHora = { pede: vi.fn(async () => pronta(ARVORE)) };
  fakes.prontas = { pede: vi.fn(async () => pronta(ARVORE)) };
  // o banco e a fila vêm do fake: nada de SQLite nem de linha à parte
  loja.observatory = { db: {}, config: {}, listeners: new Set(), prontas: fakes.prontas, naHora: fakes.naHora };
});
afterEach(() => {
  delete loja.observatory;
  vi.unstubAllEnvs();
  vi.doUnmock("node:worker_threads");
  vi.doUnmock("../../src/server/prontas");
  rmSync(dir, { recursive: true, force: true });
});

// GT-1 (B-1, R-1): dois números de tarefa diferentes pedem a mesma resposta pronta; a árvore não é montada por nenhum deles.
test("GT-1 B-1 dois números de tarefa usam a mesma resposta pronta, e a árvore não é montada", async () => {
  const a = await GET(pagina("101"));
  const b = await GET(pagina("102"));
  expect(a.status).toBe(200);
  expect(b.status).toBe(200);
  expect(fakes.naHora.pede.mock.calls.map((c: unknown[]) => c[0])).toEqual([CANONICA, CANONICA]);
  expect(fakes.arvore).not.toHaveBeenCalled();
});

// GT-2 (B-2, R-2): ao ligar, a URL canônica entra no aquecimento, na fila da hora, sem depender da tarefa.
test("GT-2 B-2 ao ligar, a URL canônica entra no aquecimento, na fila da hora", async () => {
  delete loja.observatory;
  vi.stubEnv("OBS_CONFIG", config(dir));
  vi.stubEnv("OBS_DB", join(dir, "obs.db"));
  vi.stubEnv("OBS_FACTORIES", join(dir, "sem-factories.yaml"));
  const aquecidas: { url: string; fila: unknown }[] = [];
  vi.resetModules();
  vi.doMock("node:worker_threads", () => ({ Worker: class { on() {} unref() {} postMessage() {} } }));
  vi.doMock("../../src/server/prontas", async (original) => ({ ...(await original<object>()), aquece: (itens: typeof aquecidas) => aquecidas.push(...itens) }));
  const { runtime } = await import("../../src/server/runtime");
  const r = runtime();
  const canonica = aquecidas.find((a) => a.url === CANONICA);
  expect(canonica, "a URL canônica no aquecimento").toBeDefined();
  expect(canonica!.fila, "a mesma fila da hora que a rota usa").toBe(r.naHora);
});

// GT-3 (B-3, entrada): valor que não é número de tarefa segue 400, antes de ler o banco ou a resposta pronta.
test("GT-3 B-3 valor que não é número de tarefa segue 400, sem conta e sem resposta pronta", async () => {
  for (const n of ["abc", "7x", "", "1234567890123456"]) {
    expect((await GET(pagina(n))).status, `tarefa=${n}`).toBe(400);
  }
  expect(fakes.arvore).not.toHaveBeenCalled();
  expect(fakes.naHora.pede).not.toHaveBeenCalled();
});

// GT-4 (B-1, falha): sem a resposta pronta, a gaveta monta a página aqui, como hoje, com 200.
test("GT-4 B-1 falha: se a resposta pronta não sai, a página da tarefa é montada aqui e responde 200", async () => {
  fakes.naHora = { pede: vi.fn(async () => { throw new Error("linha saiu"); }) };
  loja.observatory.naHora = fakes.naHora;
  const r = await GET(pagina("101"));
  expect(r.status).toBe(200);
  expect(fakes.arvore).toHaveBeenCalledTimes(1);
});
