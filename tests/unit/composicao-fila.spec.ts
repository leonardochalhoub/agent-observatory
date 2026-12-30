// A Tempo e custo de uma tarefa (`/api/tarefas/<n>/composicao`) usa a fila da página da tarefa, não a comum: a conta em curso
// não segura as outras telas, e a linha à parte caída não deixa o pedido sem resposta. Servidor, banco e linhas de conta são de mentira;
// as filas (prontas.ts) são as de verdade.
import { beforeEach, expect, test, vi } from "vitest";

const cena = vi.hoisted(() => ({
  aquece: vi.fn(),
  /** endereços que as linhas à parte receberam, na ordem */
  pedidas: [] as string[],
  guardadas: [] as { url: string; status: number; corpo: string; em: number }[],
  /** endereços cuja conta nunca termina */
  presas: [] as string[],
  /** endereços cuja linha à parte cai */
  caidas: [] as string[],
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
    ouvintes = new Map<string, (valor?: unknown) => void>();
    on(tipo: string, f: (valor?: unknown) => void) {
      this.ouvintes.set(tipo, f);
      return this;
    }
    unref() {}
    postMessage({ id, url }: { id: number; url: string }) {
      cena.pedidas.push(url);
      if (cena.caidas.some((p) => url.includes(p))) queueMicrotask(() => this.ouvintes.get("error")?.(new Error("linha caída")));
      else if (!cena.presas.some((p) => url.includes(p))) queueMicrotask(() => this.ouvintes.get("message")?.({ id, status: 200, corpo: url }));
    }
  },
}));

const SITE = "http://127.0.0.1";
const BASE = "http://painel";
const COMPOSICAO = (n: number) => `/api/tarefas/${n}/composicao`;

/** Pede como a rota pede: com a Request, pela `reply`. `feita` é a resposta que a conta daria aqui, se a linha à parte falhar. */
async function liga() {
  const { reply } = await import("../../src/server/runtime");
  return async (alvo: string, feita: unknown = {}): Promise<Response> => reply(() => feita, new Request(SITE + alvo));
}

/** Diz se a resposta chegou: `demorou` quando o pedido fica parado por 500 ms. */
const logo = <T>(p: Promise<T>) => Promise.race([p, new Promise<"demorou">((ok) => setTimeout(() => ok("demorou"), 500))]);

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  (globalThis as { observatory?: unknown }).observatory = undefined;
  cena.pedidas.length = 0;
  cena.guardadas.length = 0;
  cena.presas = [];
  cena.caidas = [];
});

test("B-1: a Tempo e custo em curso não segura outra tela na fila comum", async () => {
  cena.presas = [COMPOSICAO(205)];
  const pede = await liga();
  void pede(COMPOSICAO(205));
  await vi.waitFor(() => expect(cena.pedidas).toContain(BASE + COMPOSICAO(205)));
  const outra = await logo(pede("/api/runs?limit=50"));
  expect(outra).not.toBe("demorou");
  expect(await (outra as Response).text()).toBe(`${BASE}/api/runs?limit=50`);
});

test("B-1: linha à parte caída: a Tempo e custo segue como antes, respondida aqui", async () => {
  cena.caidas = [COMPOSICAO(205)];
  const pede = await liga();
  const r = await logo(pede(COMPOSICAO(205), { feita: "aqui" }));
  expect(r).not.toBe("demorou");
  expect(await (r as Response).json()).toEqual({ feita: "aqui" });
});

test("B-2: a Tempo e custo e a página da mesma tarefa fazem uma conta por vez na fila das tarefas", async () => {
  cena.presas = [COMPOSICAO(205)];
  const pede = await liga();
  void pede(COMPOSICAO(205));
  // a conta de 205 já está na linha (em curso): a página e a de 206 esperam atrás dela
  await vi.waitFor(() => expect(cena.pedidas).toContain(BASE + COMPOSICAO(205)));
  expect(await logo(pede("/api/tarefas/205"))).toBe("demorou");
  expect(await logo(pede(COMPOSICAO(206)))).toBe("demorou");
});

test.each([
  ["/api/tarefas/205", "tarefas"],
  ["/api/tarefas/205/composicao", "tarefas"],
  ["/api/tarefas/205/spec", "leves"],
  ["/api/tarefas/205/comentarios", "comum"],
  ["/api/tarefas", "comum"],
])("B-2 roteamento: %s vai para a fila %s", async (caminho, fila) => {
  const { reply, runtime } = await import("../../src/server/runtime");
  const { prontas, tarefas, leves } = runtime();
  const filas = { tarefas: vi.spyOn(tarefas!, "pede"), comum: vi.spyOn(prontas!, "pede"), leves: vi.spyOn(leves!, "pede") };
  await reply(() => ({}), new Request(SITE + caminho));
  for (const [nome, pedida] of Object.entries(filas)) {
    if (nome === fila) expect(pedida).toHaveBeenCalledWith(BASE + caminho);
    else expect(pedida).not.toHaveBeenCalled();
  }
});
