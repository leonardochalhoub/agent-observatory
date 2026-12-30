// A Tokenomics tem fila própria: conta presa na fila comum não a segura, e a resposta guardada sai na hora.
// Servidor, banco e linhas de conta são de mentira; as filas (prontas.ts) são as de verdade.
import { beforeEach, expect, test, vi } from "vitest";

const cena = vi.hoisted(() => ({
  aquece: vi.fn(),
  pedidas: [] as string[],
  guardadas: [] as { url: string; status: number; corpo: string; em: number }[],
  /** endereços cuja conta nunca termina */
  presas: [] as string[],
}));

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
    on(tipo: string, f: never) {
      if (tipo === "message") this.ouve = f;
      return this;
    }
    unref() {}
    postMessage({ id, url }: { id: number; url: string }) {
      cena.pedidas.push(url);
      if (!cena.presas.some((p) => url.includes(p))) queueMicrotask(() => this.ouve!({ id, status: 200, corpo: url }));
    }
  },
}));

const SITE = "http://127.0.0.1";
const TK = "/api/tokenomics?periodo=semana&recorte=1";
const FAB = "/api/factories?periodo=semana";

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
  cena.pedidas.length = 0;
  cena.guardadas.length = 0;
  cena.presas = ["/api/quadro", "/api/tarefas/0"];
});

test("B-1: conta presa na fila comum não segura a Tokenomics nem as factories dela", async () => {
  const pede = await liga();
  void pede("/api/quadro?periodo=semana");
  const [tk, fab] = await Promise.all([logo(pede(TK)), logo(pede(FAB))]);
  expect(tk).not.toBe("demorou");
  expect(fab).not.toBe("demorou");
});

test("B-1: resposta guardada de 20 min sai na hora, sem esperar a conta nova", async () => {
  cena.guardadas.push({ url: `http://painel${TK}`, status: 200, corpo: "guardada", em: Date.now() - 20 * 60_000 });
  cena.presas.push("/api/tokenomics");
  const pede = await liga();
  const r = await logo(pede(TK));
  expect(r).not.toBe("demorou");
  expect(await (r as Response).text()).toBe("guardada");
});

test("B-2: o aquecimento começa pelos endereços que a página pede", async () => {
  const { runtime } = await import("../../src/server/runtime");
  runtime();
  const alvos = (cena.aquece.mock.calls[0]![0] as { url: string }[]).map((a) => a.url.replace("http://painel", ""));
  const daPagina = ["semana", "dia", "mes"].flatMap((p) => [`/api/tokenomics?periodo=${p}&recorte=1`, `/api/factories?periodo=${p}`]);
  expect(alvos.slice(0, daPagina.length).sort()).toEqual(daPagina.sort());
});

test("B-3: cada factory e período tem a sua resposta", async () => {
  const pede = await liga();
  for (const alvo of [`${TK}&factory=loja-aurora`, `${TK}&factory=loja-boreal`, "/api/tokenomics?periodo=mes&recorte=1"]) {
    expect(await (await pede(alvo)).text()).toBe(`http://painel${alvo}`);
  }
});
