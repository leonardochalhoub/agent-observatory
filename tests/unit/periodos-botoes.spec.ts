// Tarefa 327: os nove períodos como botões, na ordem pedida, e as rotas que usam a lista deles. O banco não é aberto. Dados inventados.
import { describe, expect, it, vi } from "vitest";
import { GET as dashboard } from "../../src/app/api/dashboard/route";
import { GET as desempenho } from "../../src/app/api/desempenho/route";
import { GET as factories } from "../../src/app/api/factories/route";
import { GET as fluxo } from "../../src/app/api/factories/fluxo/route";
import { GET as quadro } from "../../src/app/api/quadro/route";
import { GET as runs } from "../../src/app/api/runs/route";
import { GET as tipos } from "../../src/app/api/tipos/route";
import { doEndereco } from "../../src/components/tokenomics/filtro";
import { noPeriodo } from "../../src/lib/factories";
import { PERIODOS } from "../../src/lib/indicadores";

vi.mock("../../src/server/runtime", async (orig) => ({
  ...(await orig<object>()),
  now: () => new Date("2026-12-16T18:30:00.000Z"),
  runtime: () => ({ naHora: undefined }),
  reply: () => Response.json({}),
}));

const NOVOS = ["24h", "ontem", "12meses", "geral"];

describe("os nove períodos", () => {
  it("BT-1 a ordem pedida, com os nomes (o nono, Personalizado, é o botão do intervalo)", () => {
    expect(PERIODOS.map(([chave, nome]) => [chave, nome])).toEqual([
      ["24h", "24 h"], ["dia", "Hoje"], ["ontem", "Ontem"], ["semana", "Semana"],
      ["mes", "Mês"], ["6meses", "6 meses"], ["12meses", "12 meses"], ["geral", "Geral"],
    ]);
  });
  it("BT-2 o endereço aceita cada chave nova", () => {
    for (const p of NOVOS) expect(doEndereco(`?periodo=${p}`, []).p, p).toBe(p);
    expect(doEndereco("?periodo=ano", []).p).toBe("semana");
  });
  it("BT-3 o texto depois do número de cada período novo", () => {
    expect(NOVOS.map((p) => noPeriodo(p as never))).toEqual(["nas últimas 24 horas", "ontem", "em 12 meses", "desde o começo"]);
  });
  for (const [nome, get] of [["dashboard", dashboard], ["desempenho", desempenho], ["factories", factories], ["factories/fluxo", fluxo], ["quadro", quadro], ["runs", runs], ["tipos", tipos]] as const)
    it(`BT-4 /api/${nome} aceita os períodos novos`, async () => {
      for (const p of NOVOS) expect((await get(new Request(`http://localhost/api/${nome}?periodo=${p}`))).status, p).toBe(200);
      // /api/runs ignora o que não conhece e devolve a lista inteira
      expect((await get(new Request(`http://localhost/api/${nome}?periodo=ano`))).status).toBe(nome === "runs" ? 200 : 400);
    });
});
