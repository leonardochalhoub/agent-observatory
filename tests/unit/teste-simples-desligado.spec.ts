import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const synthetic = vi.hoisted(() => ({ run: vi.fn() }));
vi.mock("../../src/server/teste-simples", () => ({ executaPergunta: synthetic.run }));

const ORIGEM = "http://127.0.0.1:4317";
let dir = "";
let arquivo = "";
const rota = async () => {
  const path = "../../src/app/api/teste-simples/route";
  return import(path) as Promise<{
  GET?: (request: Request) => Promise<Response>;
  POST?: (request: Request) => Promise<Response>;
  }>;
};
const pedido = (body: unknown, origin: string | null = ORIGEM) => {
  const headers = new Headers({ "content-type": "application/json" });
  if (origin !== null) headers.set("origin", origin);
  return new Request(`${ORIGEM}/api/teste-simples`, { method: "POST", headers, body: JSON.stringify(body) });
};
const registro = (pergunta: string, extra: Record<string, unknown> = {}) => ({
  id: "sintetico-1", em: "2026-12-26T15:00:00-03:00", pergunta, resposta: "Resposta sintética",
  estado: "concluido", motivo: null,
  supervisor: { dispatch: "dispatch-supervisor-sintetico", especialista: "agentspec:architect:genai-architect" },
  worker: { dispatch: "dispatch-worker-sintetico", especialista: "agentspec:python:python-developer" },
  tempos: { supervisorMs: 120, primeiroWorkerMs: 430, respostaMs: 980 }, ...extra,
});

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "obs-teste-simples-"));
  arquivo = join(dir, "registros.jsonl");
  vi.stubEnv("OBS_TESTE_SIMPLES_REGISTRO", arquivo);
  vi.stubEnv("PORT", "4317");
  synthetic.run.mockReset();
});
afterEach(() => { vi.unstubAllEnvs(); rmSync(dir, { recursive: true, force: true }); });

test("TSD-U1: pergunta local entra como dado, usa fluxo sintético com especialistas e persiste os três tempos", async () => {
  const answer = registro("Texto inventado: $(touch /tmp/nao-executar)");
  synthetic.run.mockResolvedValue(answer);
  const { POST, GET } = await rota();
  expect(POST).toBeTypeOf("function"); expect(GET).toBeTypeOf("function");
  const response = await POST!(pedido({ pergunta: answer.pergunta }));
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ registro: answer });
  expect(synthetic.run).toHaveBeenCalledTimes(1);
  expect(synthetic.run).toHaveBeenCalledWith(expect.objectContaining({ pergunta: answer.pergunta }));
  expect(readFileSync(arquivo, "utf8")).toContain('"primeiroWorkerMs":430');

  vi.resetModules();
  const reopened = await rota();
  const history = await (await reopened.GET!(new Request(`${ORIGEM}/api/teste-simples`))).json();
  expect(history.registros).toContainEqual(expect.objectContaining({ id: answer.id, estado: "concluido", worker: answer.worker }));
  expect(existsSync(arquivo)).toBe(true);
});

test("TSD-U2: Origin ausente ou externo recusa antes do executor e antes de gravar", async () => {
  const { POST } = await rota();
  expect(POST).toBeTypeOf("function");
  for (const origin of ["https://fora.invalid", null]) {
    expect((await POST!(pedido({ pergunta: "Pergunta sintética" }, origin))).status).toBe(403);
  }
  expect(synthetic.run).not.toHaveBeenCalled();
  expect(existsSync(arquivo)).toBe(false);
});

test("TSD-U3: timeout do supervisor mantém falha e motivo no histórico sem retry", async () => {
  synthetic.run.mockRejectedValue(new Error("timeout sintético aguardando supervisor"));
  const { POST } = await rota();
  expect(POST).toBeTypeOf("function");
  const response = await POST!(pedido({ pergunta: "Pergunta de timeout inventada" }));
  expect(response.status).toBeGreaterThanOrEqual(200);
  const body = await response.json();
  expect(body.registro).toMatchObject({
    pergunta: "Pergunta de timeout inventada", estado: "timeout",
    motivo: expect.stringMatching(/timeout sintético aguardando supervisor/),
    tempos: { supervisorMs: null, primeiroWorkerMs: null, respostaMs: null },
  });
  expect(synthetic.run).toHaveBeenCalledTimes(1);
  expect(readFileSync(arquivo, "utf8")).toContain("timeout sintético aguardando supervisor");
});
