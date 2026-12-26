// Tarefa 327: as rotas com lista própria de períodos aceitam as quatro chaves novas, e a série por hora vale em 24h e ontem.
// O banco não é aberto: `reply` é falso e só diz que a entrada passou. Dados inventados.
import { describe, expect, it, vi } from "vitest";
import { GET as agentes } from "../../src/app/api/agentes/route";
import { GET as finops } from "../../src/app/api/finops/route";
import { GET as finopsTarefas } from "../../src/app/api/finops/tarefas/route";
import { GET as provenance } from "../../src/app/api/provenance/route";
import { GET as camadas } from "../../src/app/api/tokenomics/camadas/route";
import { GET as traces } from "../../src/app/api/traces/route";
import { noTempo } from "../../src/server/camadas-tempo";
import { MEDIDAS } from "../../src/server/metrics";

vi.mock("../../src/server/runtime", async (orig) => ({
  ...(await orig<object>()),
  now: () => new Date("2026-12-16T18:30:00.000Z"),
  runtime: () => ({ naHora: undefined }),
  reply: () => Response.json({}),
}));

const ROTAS: [string, (r: Request) => Response | Promise<Response>, string][] = [
  ["agentes", agentes, "/api/agentes?period="],
  ["finops", finops, "/api/finops?period="],
  ["finops/tarefas", finopsTarefas, `/api/finops/tarefas?medida=${MEDIDAS[0]}&period=`],
  ["provenance", provenance, "/api/provenance?field=total&period="],
  ["tokenomics/camadas", camadas, "/api/tokenomics/camadas?periodo="],
  ["traces", traces, "/api/traces?periodo="],
];

describe("rotas aceitam os períodos novos", () => {
  for (const [nome, get, url] of ROTAS)
    it(`PR9-1 ${nome}: 24h, ontem, 12meses e geral dão 200, e o que não existe segue 400`, async () => {
      for (const p of ["24h", "ontem", "12meses", "geral"]) expect((await get(new Request(`http://localhost${url}${p}`))).status, p).toBe(200);
      expect((await get(new Request(`http://localhost${url}ano`))).status).toBe(400);
    });
});

describe("série no tempo", () => {
  // sem execução pedida, o banco não é lido: só os baldes saem
  const chaves = (periodo: string) => noTempo(null as never, { periodo, de: "2026-12-15T03:00:00.000Z", ate: "2026-12-16T03:00:00.000Z", runs: [] }).map((b) => b.chave);
  it("PR9-2 24h e ontem saem por hora, como hoje", () => {
    for (const p of ["24h", "ontem"]) {
      expect(chaves(p), p).toEqual(chaves("dia"));
      expect(chaves(p), p).toHaveLength(24); // 03:00Z a 03:00Z = um dia de São Paulo
    }
    expect(chaves("semana")).toEqual(["2026-12-15"]);
  });
  it("PR9-3 24h começa no meio de uma hora: a hora de agora também tem balde", () => {
    // 18:31Z da véspera (15h31 em São Paulo) a 18:31Z de hoje: de 15h de ontem a 15h de hoje, 25 baldes
    const b = noTempo(null as never, { periodo: "24h", de: "2026-12-15T18:31:00.000Z", ate: "2026-12-16T18:31:00.000Z", runs: [] }).map((x) => x.chave);
    expect(b).toHaveLength(25);
    expect([b[0], b.at(-1)]).toEqual(["2026-12-15T15", "2026-12-16T15"]);
  });
});
