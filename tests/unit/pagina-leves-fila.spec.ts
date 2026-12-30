// Caminho não espera a fila comum, e a comparação de tempo (conta pesada) não segura as leves; a faixa guardada sai na hora e é calculada ao ligar.
// Servidor, banco e linhas de conta são de mentira; as filas (prontas.ts) são as de verdade.
import { beforeEach, expect, test, vi } from "vitest";

const cena = vi.hoisted(() => ({ aquece: vi.fn(), guardadas: [] as { url: string; status: number; corpo: string; em: number }[], presas: [] as string[] }));

vi.mock("../../src/server/factories", () => ({ lerDeclaracao: () => ({ declaradas: [] }) }));
vi.mock("../../src/server/config", () => ({ loadConfig: () => ({}) }));
vi.mock("../../src/server/db", () => ({ openDb: () => ({}) }));
vi.mock("../../src/server/prontas", async (original) => ({ ...(await original<object>()), aquece: cena.aquece }));
vi.mock("../../src/server/respostas-arquivo", async (original) => ({
  ...(await original<object>()),
  caminhoDoArquivo: () => "loja-aurora.json",
  versaoDoBuild: () => "v-teste",
  leArquivo: () => cena.guardadas,
  gravaArquivo: () => true,
}));
vi.mock("node:worker_threads", () => ({
  Worker: class {
    ouve?: (m: { id: number; status: number; corpo: string }) => void;
    presa = false;
    on(tipo: string, f: never) {
      if (tipo === "message") this.ouve = f;
      return this;
    }
    unref() {}
    // como a linha de verdade: uma conta presa segura tudo o que vem depois nela
    postMessage({ id, url }: { id: number; url: string }) {
      this.presa ||= cena.presas.some((p) => url.includes(p));
      if (!this.presa) queueMicrotask(() => this.ouve!({ id, status: 200, corpo: url }));
    }
  },
}));

const SITE = "http://127.0.0.1";
async function liga() {
  const { reply } = await import("../../src/server/runtime");
  return (alvo: string) => Promise.resolve(reply(() => ({}), new Request(SITE + alvo))) as Promise<Response>;
}
const logo = <T>(p: Promise<T>) => Promise.race([p, new Promise<"demorou">((ok) => setTimeout(() => ok("demorou"), 500))]);

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  (globalThis as { observatory?: unknown }).observatory = undefined;
  delete process.env.OBS_SO_CONTAS;
  process.env.OBS_DB = "loja-aurora.db";
  cena.guardadas.length = 0;
  cena.presas = ["/api/quadro", "/api/tarefas/0"];
});

test("B-1: com a fila comum presa, o caminho responde", async () => {
  const pede = await liga();
  void pede("/api/quadro?periodo=semana");
  const alvo = "/api/caminho?tarefa=205&periodo=semana";
  const r = await logo(pede(alvo));
  expect(r).not.toBe("demorou");
  expect(await (r as Response).text()).toBe(`http://painel${alvo}`);
});

test("B-1: a comparação de tempo presa não segura o caminho", async () => {
  cena.presas.push("/api/comparacao-tempo");
  const pede = await liga();
  void pede("/api/comparacao-tempo?tarefa=205");
  expect(await logo(pede("/api/caminho?tarefa=205&periodo=semana"))).not.toBe("demorou");
});

test("B-1: a faixa guardada há 20 min sai na hora, com a conta nova presa", async () => {
  cena.guardadas.push({ url: "http://painel/api/faixa", status: 200, corpo: "guardada", em: Date.now() - 20 * 60_000 });
  cena.presas.push("/api/faixa");
  const pede = await liga();
  const r = await logo(pede("/api/faixa"));
  expect(r).not.toBe("demorou");
  expect(await (r as Response).text()).toBe("guardada");
});

test("B-1: a faixa é calculada no aquecimento", async () => {
  const { runtime } = await import("../../src/server/runtime");
  runtime();
  expect((cena.aquece.mock.calls[0]![0] as { url: string }[]).map((a) => a.url)).toContain("http://painel/api/faixa");
});
