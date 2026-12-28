import { beforeEach, expect, test, vi } from "vitest";

const deps = vi.hoisted(() => ({
  donasDe: vi.fn(() => ({ declaradas: [{ id: "errado" }] })),
  lerDeclaracao: vi.fn(() => ({ declaradas: [{ id: "aurora" }, { id: "boreal" }] })),
  aquece: vi.fn(),
  atualiza: vi.fn(async () => ({ status: 200, corpo: "" })),
  exit: vi.fn(),
}));

vi.mock("../../src/server/factories", () => ({ donasDe: deps.donasDe, lerDeclaracao: deps.lerDeclaracao }));
vi.mock("../../src/server/config", () => ({ loadConfig: () => ({}) }));
vi.mock("../../src/server/db", () => ({ openDb: () => ({}) }));
vi.mock("../../src/server/prontas", () => ({
  BASE: "http://local",
  criaProntas: () => ({ guardadas: () => [], semeia: vi.fn(), atualiza: deps.atualiza, mudou: vi.fn() }),
  aquece: deps.aquece,
}));
vi.mock("../../src/server/respostas-arquivo", () => ({
  caminhoDoArquivo: () => "/tmp/loja-aurora.json",
  versaoDoBuild: () => "v-teste",
  leArquivo: () => [],
  gravaArquivo: () => true,
}));
vi.mock("node:worker_threads", () => ({ Worker: class { on() { return this; } unref() {} } }));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  (globalThis as any).observatory = undefined;
  delete process.env.OBS_SO_CONTAS;
  process.env.OBS_DB = "/tmp/loja-aurora.db";
});

test("runtime usa IDs declarados na ordem para URLs, sem calcular donasDe", async () => {
  const { runtime } = await import("../../src/server/runtime");
  runtime();
  const alvos = deps.aquece.mock.calls[0][0].map((alvo: { url: string }) => alvo.url);
  expect(alvos.slice(-4)).toEqual([
    "http://local/api/tokenomics/camadas?periodo=semana&camada=faurora",
    "http://local/api/tokenomics/camadas?periodo=mes&camada=faurora",
    "http://local/api/tokenomics/camadas?periodo=semana&camada=fboreal",
    "http://local/api/tokenomics/camadas?periodo=mes&camada=fboreal",
  ]);
  expect(deps.donasDe).not.toHaveBeenCalled();
});

test("OBS_SO_CONTAS mantém a volta sem aquecer ou iniciar ingestão", async () => {
  process.env.OBS_SO_CONTAS = "1";
  const exit = vi.spyOn(process, "exit").mockImplementation((() => undefined) as never);
  const { runtime } = await import("../../src/server/runtime");
  runtime();
  await vi.waitFor(() => expect(exit).toHaveBeenCalledWith(1));
  expect(deps.aquece).not.toHaveBeenCalled();
});
