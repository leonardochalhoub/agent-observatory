// A-1/A-2: leitura da máquina, sem depender de valores ao vivo.
import { beforeEach, expect, test, vi } from "vitest";

const os = vi.hoisted(() => ({ cpus: vi.fn(), platform: vi.fn(), freemem: vi.fn(), totalmem: vi.fn() }));
const fs = vi.hoisted(() => ({ readFile: vi.fn() }));
vi.mock("node:os", () => os);
vi.mock("node:fs/promises", () => fs);

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  os.platform.mockReturnValue("linux");
});

const modulo = async () => {
  const caminho = "../../src/server/uso-maquina";
  const mod: any = await import(caminho).catch(() => ({}));
  expect(typeof mod.leUsoMaquina, "src/server/uso-maquina.ts exporta leUsoMaquina").toBe("function");
  return mod.leUsoMaquina as () => Promise<{cpuPct?: number; ramPct?: number; ramTotalGb?: number} | undefined>;
};
const cpu = (idle: number, total: number) => [{ times: { user: total - idle, nice: 0, sys: 0, idle, irq: 0 } }];

test("A-1 primeira leitura sem delta não inventa CPU; segunda calcula delta", async () => {
  os.cpus.mockReturnValueOnce(cpu(100, 1000)).mockReturnValueOnce(cpu(150, 1200));
  fs.readFile.mockRejectedValue(new Error("fora do Linux"));
  const ler = await modulo();
  expect(await ler()).toBeUndefined();
  expect(await ler()).toEqual({ cpuPct: 75 });
});

test("A-2 Linux usa MemAvailable, GB decimal e mantém campos parciais", async () => {
  os.cpus.mockReturnValue(cpu(0, 100));
  fs.readFile.mockResolvedValue("MemTotal: 8000000 kB\nMemFree: 1 kB\nMemAvailable: 2000000 kB\n");
  const ler = await modulo();
  const valor = await ler();
  expect(valor?.ramTotalGb).toBe(8.192);
  expect(valor?.ramPct).toBe(75);
  expect(Object.keys(valor ?? {}).sort()).toEqual(["ramPct", "ramTotalGb"]);
});

test("A-2 Linux sem MemAvailable omite ramPct mesmo com MemFree e preserva total válido", async () => {
  os.cpus.mockReturnValue(cpu(0, 100));
  fs.readFile.mockResolvedValue("MemTotal: 4000000 kB\nMemFree: 1000000 kB\n");
  const ler = await modulo();
  expect(await ler()).toEqual({ ramTotalGb: 4.096 });
});

test("A-2 Linux com memória inválida ou erro não derruba a leitura", async () => {
  os.cpus.mockReturnValue(cpu(0, 100));
  fs.readFile.mockResolvedValueOnce("sem dados").mockRejectedValueOnce(new Error("indisponível"));
  const ler = await modulo();
  expect(await ler()).toBeUndefined();
  expect(await ler()).toBeUndefined();
});

test("A-2 zero é valor válido e erros de CPU/memória deixam só o campo disponível", async () => {
  os.cpus.mockReturnValueOnce(cpu(0, 100)).mockImplementation(() => { throw new Error("CPU indisponível"); });
  fs.readFile.mockResolvedValueOnce("MemTotal: 1000000 kB\nMemAvailable: 1000000 kB\n").mockRejectedValue(new Error("memória indisponível"));
  const ler = await modulo();
  expect(await ler()).toMatchObject({ ramPct: 0, ramTotalGb: 1.024 });
  expect(await ler()).toBeUndefined();
});

test("A-2 fora do Linux usa freemem e totalmem do node:os", async () => {
  os.platform.mockReturnValue("darwin");
  os.cpus.mockReturnValue(cpu(0, 100));
  os.freemem.mockReturnValue(2_000_000_000);
  os.totalmem.mockReturnValue(8_000_000_000);
  const ler = await modulo();
  expect(await ler()).toMatchObject({ ramPct: 75, ramTotalGb: 8 });
  expect(os.freemem).toHaveBeenCalled();
  expect(os.totalmem).toHaveBeenCalled();
});

test("A-3/A-4 worker atual integra sem timer ou rota nova", async () => {
  const real = await vi.importActual<typeof import("node:fs/promises")>("node:fs/promises");
  const fonte = await real.readFile(new URL("../../src/server/respostas-worker.ts", import.meta.url), "utf8");
  expect(fonte).toContain("uso-maquina");
  expect(fonte).toMatch(/leUsoMaquina/);
  expect(fonte).not.toMatch(/setInterval|setTimeout/);
  expect(fonte).not.toMatch(/\/api\/maquina|\/maquina/);
});
