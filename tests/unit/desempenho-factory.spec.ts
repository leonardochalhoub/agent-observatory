// F58 desempenho-causas: o nome da factory na linha da tarefa. Factories, relógio e etapas de mentira; tudo inventado (Horta).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { openDb } from "../../src/server/db";
import { desempenho } from "../../src/server/desempenho";
import { tmp } from "./helpers";

const AGORA = new Date("2026-12-23T18:00:00.000Z");

vi.mock("../../src/server/factories", async (original) => ({
  ...(await original<typeof import("../../src/server/factories")>()),
  factoryDaTarefa: (t: { numero: number }) => ["horta", "padaria", "sem-factory"][t.numero - 1],
}));
vi.mock("../../src/server/etapas", async (real) => ({ ...(await real<object>()), etapasPorTarefa: () => new Map() }));
vi.mock("../../src/server/relogio", () => ({
  relogioPorTarefa: () => {
    const r = { inicio: Date.UTC(2026, 11, 23, 15), fim: Date.UTC(2026, 11, 23, 16), aberta: false, faixas: [], esperaRegistrada: true, vaga: [], juizes: [], repetidas: [] };
    return new Map([[1, r], [2, r], [3, r]]);
  },
}));
afterEach(() => void vi.unstubAllEnvs());

test("N-1 nome da declaração; id sem declaração repete o id; sem factory, nulo", () => {
  const dir = tmp();
  const db = openDb(join(dir, "obs.db"));
  const items = [1, 2, 3].map((number) => ({ uid: `u${number}`, number, title: `Horta ${number}`, description: null, status: "done", bot: "bot-a", createdAt: AGORA.toISOString(), updatedAt: AGORA.toISOString(), dispatches: [] }));
  db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items }));
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", dir);
  // a declaração vem do arquivo: a conta guardada (donasDe) lê por dentro do módulo, onde o dublê não chega
  writeFileSync(join(dir, "factories.yaml"), "- id: horta\n  nome: Factory Horta\n  resumo: A horta.\n  repos:\n    - horta-app\n");
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  const linhas = desempenho(db, { periodo: "mes", factory: null }, AGORA).tarefas;
  const por = Object.fromEntries(linhas.map((l) => [l.tarefa, [l.factory, l.factoryNome]]));
  expect(por).toEqual({ 1: ["horta", "Factory Horta"], 2: ["padaria", "padaria"], 3: [null, null] });
});
