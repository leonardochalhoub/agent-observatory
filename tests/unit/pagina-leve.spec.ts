// Página leve: spec e árvore da execução correm numa linha à parte, nunca na principal, e não esperam a conta presa de outra fila.
// Servidor, banco e linhas de conta são de mentira; as filas (prontas.ts) são as de verdade.
import { beforeEach, expect, test, vi } from "vitest";

const cena = vi.hoisted(() => ({ pedidas: [] as { linha: number; url: string }[], linhas: 0 }));

vi.mock("../../src/server/factories", () => ({ lerDeclaracao: () => ({ declaradas: [] }) }));
vi.mock("../../src/server/config", () => ({ loadConfig: () => ({ factory_repos: [] }) }));
// banco vazio de mentira: conta feita na linha principal quebraria e não traria o corpo da linha
vi.mock("../../src/server/db", () => ({ openDb: () => ({}) }));
vi.mock("../../src/server/prontas", async (original) => ({ ...(await original<object>()), aquece: vi.fn() }));
vi.mock("../../src/server/respostas-arquivo", async (original) => ({
  ...(await original<object>()),
  caminhoDoArquivo: () => "loja-aurora.json",
  versaoDoBuild: () => "v-teste",
  leArquivo: () => [],
  gravaArquivo: () => true,
}));
vi.mock("node:worker_threads", () => ({
  Worker: class {
    ouve?: (m: { id: number; status: number; corpo: string }) => void;
    linha = ++cena.linhas;
    on(tipo: string, f: never) {
      if (tipo === "message") this.ouve = f;
      return this;
    }
    unref() {}
    postMessage({ id, url }: { id: number; url: string }) {
      cena.pedidas.push({ linha: this.linha, url });
      if (url.includes("/api/quadro") || url.endsWith("/api/tarefas/0")) return;
      queueMicrotask(() => this.ouve!({ id, status: url.includes("/999/") ? 404 : 200, corpo: url }));
    }
  },
}));

const SITE = "http://127.0.0.1";
const logo = <T>(p: T | Promise<T>) => Promise.race([Promise.resolve(p), new Promise<"demorou">((ok) => setTimeout(() => ok("demorou"), 500))]);

beforeEach(() => {
  vi.resetModules();
  (globalThis as { observatory?: unknown }).observatory = undefined;
  delete process.env.OBS_SO_CONTAS;
  process.env.OBS_DB = "loja-aurora.db";
  cena.pedidas.length = 0;
});

test("B-1: spec e árvore saem da linha das leves, com a fila comum presa, e o status é o da conta", async () => {
  const { reply } = await import("../../src/server/runtime");
  const spec = await import("../../src/app/api/tarefas/[n]/spec/route");
  const tree = await import("../../src/app/api/runs/[id]/tree/route");
  void reply(() => ({}), new Request(`${SITE}/api/quadro?periodo=semana`));
  const pede = async (rota: typeof spec.GET | typeof tree.GET, caminho: string, params: object) =>
    logo((rota as (r: Request, c: unknown) => Promise<Response>)(new Request(SITE + caminho), { params: Promise.resolve(params) }));
  for (const [rota, caminho, params, status] of [
    [spec.GET, "/api/tarefas/205/spec", { n: "205" }, 200],
    [spec.GET, "/api/tarefas/999/spec", { n: "999" }, 404],
    [tree.GET, "/api/runs/6404/tree", { id: "6404" }, 200],
  ] as const) {
    const r = await pede(rota, caminho, params);
    expect(r).not.toBe("demorou");
    expect((r as Response).status).toBe(status);
    expect(await (r as Response).text()).toBe(`http://painel${caminho}`);
  }
  const linhaDe = (trecho: string) => cena.pedidas.find((p) => p.url.includes(trecho))!.linha;
  expect(linhaDe("/api/runs/6404/tree")).toBe(linhaDe("/205/spec"));
  expect(linhaDe("/205/spec")).not.toBe(linhaDe("/api/quadro"));
});
