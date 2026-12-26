// Tarefa 354, parte 1a (nada-segura-o-site-linha): /api/ingest e /api/siglas passam a entregar a Request a reply, e a linha à parte
// conhece os dois endereços. Hoje a conta roda na linha principal e o site inteiro espera por ela. Reply e o banco são de mentira.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as ingest } from "../../src/app/api/ingest/route";
import { GET as siglas } from "../../src/app/api/siglas/route";
import { reply } from "../../src/server/runtime";

vi.mock("../../src/server/runtime", async (importOriginal) => ({
  ...(await importOriginal<any>()),
  reply: vi.fn(() => new Response("{}")),
  runtime: () => ({ db: {}, config: {} }),
}));

type Rota = (request: Request, contexto?: unknown) => Response | Promise<Response>;
// A base ainda tem GET sem parâmetro: o tipo aceita a Request nos dois casos, para o teste compilar antes e depois da mudança.
const chama = (rota: unknown) => rota as Rota;

const raiz = join(__dirname, "..", "..");
const ler = (arquivo: string) => readFileSync(join(raiz, arquivo), "utf8");
const pedido = () => new Request("http://127.0.0.1:4317/api/ingest");

beforeEach(() => vi.clearAllMocks());

describe("NS: ingest e siglas entregam a Request à linha à parte", () => {
  it("NS-1: /api/ingest passa a Request para reply, e a conta sai da linha principal", async () => {
    const q = pedido();
    await chama(ingest)(q);
    expect(reply).toHaveBeenCalledWith(expect.any(Function), q);
  });

  it("NS-2: /api/siglas passa a Request para reply, e a conta sai da linha principal", async () => {
    const q = new Request("http://127.0.0.1:4317/api/siglas");
    await chama(siglas)(q);
    expect(reply).toHaveBeenCalledWith(expect.any(Function), q);
  });

  it("NS-3: a linha à parte conhece /api/ingest e /api/siglas (sem a entrada, a linha responde 'rota desconhecida' e o site recebe 500)", () => {
    const worker = ler("src/server/respostas-worker.ts");
    expect(worker).toMatch(/\["\/api\/ingest",/);
    expect(worker).toMatch(/\["\/api\/siglas",/);
  });

  it.each(["src/app/api/ingest/route.ts", "src/app/api/siglas/route.ts"])("NS-4 %s: a rota não lê o banco na linha principal; a leitura só acontece dentro de reply, com a Request", (rota) => {
    const texto = ler(rota);
    expect(texto).not.toMatch(/runtime\(\)\.db|\.raw\.prepare/);
    expect(texto).toMatch(/reply\([\s\S]*?,\s*request\s*\)/);
  });
});
