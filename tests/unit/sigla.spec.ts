// A sigla no nome da tarefa (tarefa 333, folha 1): uma conta só, e tarefa sem factory mostra só o número.
// Tudo inventado ("Loja Aurora", "Factory Horta"). Nenhum arquivo real é lido: registro, declaração e specs em pasta temporária.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { REPO, tmp, walk } from "./helpers";

// as tarefas do Orca vêm desta lista: a leitura do Orca não entra no teste
const orca = vi.hoisted(() => ({ tarefas: [] as any[] }));
vi.mock("../../src/server/tarefas", async (importOriginal) => ({ ...(await importOriginal<any>()), tarefasDoOrca: () => orca.tarefas }));

// carregado sob demanda: o módulo que falta é um vermelho com o nome dele
const modulo = async (): Promise<any> => import("../../src/server/sigla" as string);

const tarefa = (numero: number): any => ({
  numero, titulo: `Cartão ${numero}`, estado: "planned", bot: "bot-a", criadaEm: null, atualizadaEm: null, terminadaEm: null,
  pergunta: null, espera: null, despachos: [], execucoes: [],
});
const registroLido = (siglas: [string, string][]) => ({ epicos: new Map(), historias: new Map(), factories: new Map(siglas.map(([id, sigla]) => [id, { id, sigla }])), avisos: [] });

let db: Db;
beforeEach(() => {
  const dir = tmp();
  db = openDb(join(dir, "obs.db"));
  writeFileSync(join(dir, "factory.jsonl"), [
    JSON.stringify({ tipo: "factory", id: "loja-aurora", sigla: "LAU" }),
    JSON.stringify({ tipo: "epico", chave: "EP-1", factory: "loja-aurora", nome: "Vitrines", objetivo: "o", pronto_quando: "p", cor: "ocre" }),
    JSON.stringify({ tipo: "historia", numero: 801, epico: "EP-1" }),
  ].map((l) => l + "\n").join(""));
  writeFileSync(join(dir, "factories.yaml"), "- id: loja-aurora\n  nome: Loja Aurora\n  resumo: Vitrines.\n  repos:\n    - loja-aurora-site\n");
  vi.stubEnv("OBS_AGILE", dir);
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  vi.stubEnv("FACTORY_SPECS_DIR", join(tmp(), "specs"));
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", tmp());
  orca.tarefas = [];
});
afterEach(() => vi.unstubAllEnvs());

describe("sigla no nome da tarefa", () => {
  test("SG-1 sigla do registro; sem ela, as três primeiras letras; sem factory, só o número", async () => {
    const { chaveDaTarefa } = await modulo();
    const registro = registroLido([["loja-aurora", "LAU"], ["sem-factory", "XXX"]]);
    expect(chaveDaTarefa("loja-aurora", 202, registro)).toBe("LAU-202");
    expect(chaveDaTarefa("horta", 7, registro)).toBe("HOR-7");
    expect(chaveDaTarefa("sem-factory", 9, registro), "nem uma linha do registro dá sigla a quem não tem factory").toBe("9");
  });

  test("SG-2 siglas(db): uma chave por tarefa do Orca, com a factory de factoryDaTarefa; sem tarefa, vazio", async () => {
    const { siglas } = await modulo();
    expect(siglas(db)).toEqual({ chaves: {} });
    const outro = openDb(join(tmp(), "obs.db"));
    orca.tarefas = [tarefa(801), tarefa(802)];
    expect(siglas(outro)).toEqual({ chaves: { "801": "LAU-801", "802": "802" } });
  });

  test("SG-3 a sigla AVU sai de src", () => {
    const comAvu = walk(join(REPO, "src")).filter((f) => /\.(ts|tsx|json|css)$/.test(f)).filter((f) => /\bAVU\b/.test(readFileSync(f, "utf8")));
    expect(comAvu).toEqual([]);
  });
});

describe("sigla nas telas da aba Agile", () => {
  test("SG-4 as seis telas desenham a sigla por Sigla.tsx", () => {
    const fora = ["Agile", "Backlog", "PaginaDoEpico", "Relatorios", "LinhaDoTempo", "MudaHistoria"]
      .filter((n) => !/from "\.\/Sigla"/.test(readFileSync(join(REPO, "src/components", `${n}.tsx`), "utf8")));
    expect(fora).toEqual([]);
  });
});
