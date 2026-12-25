// Periodo finops-tokenomics (rotas): a entrada ruim da API de FinOps e da de camadas de Tokenomics dá 400 antes de tocar no banco,
// O padrão Semana sem período não cabe aqui (a rota abre o banco depois da entrada): fica no e2e PFI-1 e PT-1. Dados INVENTADOS.
import { describe, expect, it } from "vitest";
import { GET as finopsGET } from "@/app/api/finops/route";
import { GET as camadasGET } from "@/app/api/tokenomics/camadas/route";

describe("rota de FinOps: entrada (B-4, B-5)", async () => {
  it("FR-1: período que não existe (ano) dá 400", async () => {
    expect((await finopsGET(new Request("http://x/api/finops?period=ano"))).status).toBe(400);
  });

  it("FR-2: intervalo sem `from` ou sem `to` dá 400", async () => {
    expect((await finopsGET(new Request("http://x/api/finops?period=intervalo&from=2026-12-02"))).status).toBe(400);
    expect((await finopsGET(new Request("http://x/api/finops?period=intervalo&to=2026-12-02"))).status).toBe(400);
  });

  it("FR-3: data que não tem formato aaaa-mm-dd dá 400", async () => {
    expect((await finopsGET(new Request("http://x/api/finops?period=intervalo&from=02/12/2026&to=02/12/2026"))).status).toBe(400);
  });
});

describe("rota de camadas de Tokenomics: entrada (B-2)", async () => {
  it("TR-1: período que não existe (ano) dá 400", async () => {
    expect((await camadasGET(new Request("http://x/api/tokenomics/camadas?periodo=ano"))).status).toBe(400);
  });
});
