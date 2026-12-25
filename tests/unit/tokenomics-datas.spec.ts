// Folha tokenomics-horas, B-4 e B-5: /api/factories e /api/quadro aceitam periodo=intervalo com de e ate (R-12, R-15 em dados).
// Dias de São Paulo, `ate` incluído (como o FinOps). Dados inventados (Loja Aurora). Relógio fixo.
import { join } from "node:path";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { tmp } from "./helpers";

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb } = await import("../../src/server/db");
  let db: any;
  return { ...real, now: () => new Date("2026-12-24T21:00:00.000Z"), reply: (make: any) => Response.json(make((db ??= openDb(process.env.OBS_DB!)))) };
});

const pede = async (rota: "factories" | "quadro", query: string) => {
  const mod: any = await import(`../../src/app/api/${rota}/route`);
  const r: Response = await mod.GET(new Request(`http://127.0.0.1/api/${rota}${query}`));
  return { status: r.status, corpo: r.status === 200 ? await r.json() : null };
};

beforeEach(() => {
  process.env.OBS_DB = join(tmp(), "obs.db");
});

describe("tokenomics-horas: datas à escolha nas rotas (B-4, B-5)", () => {
  test("TK-R5 /api/factories com intervalo: 200 e o rótulo do intervalo incluído nos dois dias", async () => {
    // de 14/12 a 20/12 (ate incluído) = 7 dias: rótulo "14/12/2026 a 20/12/2026"
    const r = await pede("factories", "?periodo=intervalo&from=2026-12-14&to=2026-12-20");
    expect(r.status).toBe(200);
    expect(r.corpo.periodo).toEqual({ chave: "intervalo", rotulo: "14/12/2026 a 20/12/2026" });
  });

  test("TK-R6 /api/quadro com intervalo: 200 e o mesmo rótulo", async () => {
    const r = await pede("quadro", "?periodo=intervalo&from=2026-12-14&to=2026-12-20");
    expect(r.status).toBe(200);
    expect(r.corpo.periodo).toEqual({ chave: "intervalo", rotulo: "14/12/2026 a 20/12/2026" });
  });

  test("TK-R7 intervalo sem de ou ate, data inválida ou de depois de ate: 400 nas duas rotas", async () => {
    for (const rota of ["factories", "quadro"] as const) {
      expect((await pede(rota, "?periodo=intervalo")).status, `${rota} sem datas`).toBe(400);
      expect((await pede(rota, "?periodo=intervalo&from=2026-12-14")).status, `${rota} sem ate`).toBe(400);
      expect((await pede(rota, "?periodo=intervalo&from=2026-13-01&to=2026-12-20")).status, `${rota} mes 13`).toBe(400);
      expect((await pede(rota, "?periodo=intervalo&from=2026-12-20&to=2026-12-14")).status, `${rota} de depois de ate`).toBe(400);
    }
  });

  test("TK-R8 os quatro períodos de antes respondem como antes: periodo.chave é o pedido", async () => {
    for (const p of ["dia", "semana", "mes", "6meses"]) {
      expect((await pede("factories", `?periodo=${p}`)).corpo.periodo.chave, `factories ${p}`).toBe(p);
      expect((await pede("quadro", `?periodo=${p}`)).corpo.periodo.chave, `quadro ${p}`).toBe(p);
    }
  });

  test("TK-R9 periodo=ano continua 400 (fora da lista)", async () => {
    expect((await pede("factories", "?periodo=ano")).status).toBe(400);
    expect((await pede("quadro", "?periodo=ano")).status).toBe(400);
  });
});
