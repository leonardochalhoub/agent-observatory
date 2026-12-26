// Tarefa 354, parte 1b (nada-segura-o-site-tarefa-lista): /api/lista e /api/tarefas/[n] passam a entregar a Request a reply, e a
// linha à parte conhece os dois endereços (o [n] chega por caminho). 400 continua na linha principal, sem conta. Reply e o banco são de mentira.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as lista } from "../../src/app/api/lista/route";
import { GET as tarefa } from "../../src/app/api/tarefas/[n]/route";
import { reply } from "../../src/server/runtime";

const cena = vi.hoisted(() => ({ pedidoNulo: false }));

vi.mock("../../src/server/runtime", async (importOriginal) => ({
  ...(await importOriginal<any>()),
  reply: vi.fn(() => new Response("{}")),
  runtime: () => ({ db: {}, config: {} }),
  now: () => new Date(0),
}));
vi.mock("../../src/server/lista", async (importOriginal) => ({
  ...(await importOriginal<any>()),
  lePedido: () => (cena.pedidoNulo ? null : { tipo: "x" }),
  lista: () => ({}),
}));
vi.mock("../../src/server/factories", async (importOriginal) => ({
  ...(await importOriginal<any>()),
  lerDeclaracao: () => ({ declaradas: [] }),
}));
vi.mock("../../src/server/quem-esta", async (importOriginal) => ({
  ...(await importOriginal<any>()),
  paginaDaTarefa: () => undefined,
}));

type Rota = (request: Request, contexto?: unknown) => Response | Promise<Response>;
// A base ainda tem GET sem o parâmetro de contexto da Request: o tipo aceita os dois casos, para o teste compilar antes e depois.
const chama = (rota: unknown) => rota as Rota;

const raiz = join(__dirname, "..", "..");
const ler = (arquivo: string) => readFileSync(join(raiz, arquivo), "utf8");
const contexto = (n: string) => ({ params: Promise.resolve({ n }) });

beforeEach(() => {
  vi.clearAllMocks();
  cena.pedidoNulo = false;
});

describe("NT: lista e tarefa/[n] entregam a Request à linha à parte", () => {
  it("NT-1: /api/lista passa a Request para reply, e a conta sai da linha principal", async () => {
    const q = new Request("http://127.0.0.1:4317/api/lista?tipo=x");
    await chama(lista)(q);
    expect(reply).toHaveBeenCalledWith(expect.any(Function), q);
  });

  it("NT-2: /api/tarefas/[n] passa a Request para reply, e a conta sai da linha principal", async () => {
    const q = new Request("http://127.0.0.1:4317/api/tarefas/12");
    await chama(tarefa)(q, contexto("12"));
    expect(reply).toHaveBeenCalledWith(expect.any(Function), q);
  });

  it("NT-3: a linha à parte conhece /api/lista e /api/tarefas/[n] (o [n] vira a chave da rota no mapa)", () => {
    const worker = ler("src/server/respostas-worker.ts");
    expect(worker).toMatch(/\["\/api\/lista",/);
    expect(worker).toMatch(/\["\/api\/tarefas\/\[n\]",/);
  });

  it("NT-4 (guarda): n que não são dígitos dão 400 na linha principal, sem conta", async () => {
    const r = await chama(tarefa)(new Request("http://127.0.0.1:4317/api/tarefas/abc"), contexto("abc"));
    expect(r.status).toBe(400);
    expect(reply).not.toHaveBeenCalled();
  });

  it("NT-5 (guarda): pedido de lista inválido dá 400 na linha principal, sem conta", async () => {
    cena.pedidoNulo = true;
    const r = await chama(lista)(new Request("http://127.0.0.1:4317/api/lista?tipo=nada"));
    expect(r.status).toBe(400);
    expect(reply).not.toHaveBeenCalled();
  });

  it.each(["src/app/api/lista/route.ts", "src/app/api/tarefas/[n]/route.ts"])("NT-6 %s: a rota não lê o banco na linha principal; a leitura só acontece dentro de reply, com a Request", (rota) => {
    const texto = ler(rota);
    expect(texto).not.toMatch(/runtime\(\)\.db|\.raw\.prepare/);
    expect(texto).toMatch(/reply\([\s\S]*?,\s*request\s*\)/);
  });
});
