// Periodo base (item 243 v10, parte 1): /api/dashboard aceita periodo=intervalo com from e to, com as mesmas regras de /api/factories.
// /api/quadro já aceita (PR-2 e PR-3 são guardas: passam na base). O servidor vira espião: a conta de verdade fica em periodo-servidor.spec.ts.
// Mensagens esperadas na base: PR-1 "expected 400 to be 200" (intervalo é 400 hoje); PR-2 e PR-3 passam (guardas).
import { beforeEach, expect, test, vi } from "vitest";
import { GET as dashboardGET } from "../../src/app/api/dashboard/route";
import { GET as quadroGET } from "../../src/app/api/quadro/route";

const { dashboard, quadro } = vi.hoisted(() => ({
  dashboard: vi.fn((..._args: unknown[]) => ({ periodo: { chave: "intervalo" } })),
  quadro: vi.fn((..._args: unknown[]) => ({ colunas: [] })),
}));

vi.mock("../../src/server/dashboard", async (orig) => ({ ...(await orig<object>()), dashboard }));
vi.mock("../../src/server/quadro", async (orig) => ({ ...(await orig<object>()), quadro }));
vi.mock("../../src/server/factories", async (orig) => ({
  ...(await orig<object>()),
  donasDe: () => ({ dona: new Map() }),
  lerDeclaracao: () => ({ declaradas: [], avisos: [] }),
}));
// sem banco: a resposta é o que o servidor devolveria, e o servidor é o espião acima
vi.mock("../../src/server/runtime", async (orig) => ({
  ...(await orig<object>()),
  now: () => new Date("2026-12-25T18:00:00.000Z"),
  reply: (make: (db: null) => unknown) => Response.json(make(null)),
}));

const pede = (caminho: string) => new Request(`http://localhost${caminho}`);

beforeEach(() => {
  dashboard.mockClear();
  quadro.mockClear();
});

test("PR-1 /api/dashboard?periodo=intervalo&from&to responde 200 e entrega o intervalo ao servidor (B-8)", async () => {
  const r = await dashboardGET(pede("/api/dashboard?periodo=intervalo&from=2026-12-01&to=2026-12-10"));
  expect(r.status).toBe(200);
  expect(dashboard).toHaveBeenCalledTimes(1);
  expect(dashboard.mock.calls[0]).toContain("intervalo");
  expect(dashboard.mock.calls[0]).toContainEqual({ from: "2026-12-01", to: "2026-12-10" });
});

test("PR-2 /api/dashboard com intervalo sem from e to, com dia que não existe, de depois de até, ou período desconhecido: 400 e nada chega ao servidor (B-8, guarda)", async () => {
  const ruins = ["periodo=intervalo", "periodo=intervalo&from=2026-12-01", "periodo=intervalo&from=2026-02-30&to=2026-03-01", "periodo=intervalo&from=2026-12-10&to=2026-12-01", "periodo=ano"];
  for (const q of ruins) expect((await dashboardGET(pede(`/api/dashboard?${q}`))).status, q).toBe(400);
  expect(dashboard).not.toHaveBeenCalled();
});

test("PR-3 /api/quadro?periodo=intervalo&from&to entrega o intervalo ao quadro, e intervalo ruim é 400 (B-9, guarda: já vale na base)", async () => {
  const ok = await quadroGET(pede("/api/quadro?periodo=intervalo&from=2026-12-01&to=2026-12-10"));
  expect(ok.status).toBe(200);
  expect(quadro.mock.calls[0]).toContainEqual({ from: "2026-12-01", to: "2026-12-10" });
  expect((await quadroGET(pede("/api/quadro?periodo=intervalo&from=2026-12-10&to=2026-12-01"))).status).toBe(400);
});
