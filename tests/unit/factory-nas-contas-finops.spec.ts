// F243 factory-nas-contas (FinOps): factory= corta a lista, as execuções e as tabelas; byFactory continua com todas.
import { afterEach, expect, test, vi } from "vitest";
import { GET } from "../../src/app/api/finops/route";
import { AGORA, cenaBase, prepara, SEM } from "./factory-nas-contas-cena";

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  const conexoes = new Map<string, any>();
  const db = (p: string) => conexoes.get(p) ?? conexoes.set(p, abre(p)).get(p);
  return { ...real, now: () => AGORA, reply: (make: any) => Response.json(make(db(process.env.OBS_DB!))) };
});
afterEach(() => vi.unstubAllEnvs());

const pede = async (q: string) => GET(new Request(`http://localhost/api/finops?period=dia${q}`));
const json = async (res: Response) => (await res.json()) as any;

test("NC-12 factory=horta corta o total, o agente e os projetos; byFactory segue com todas", async () => {
  cenaBase(prepara());
  const todas = await json(await pede(""));
  const d = await json(await pede("&factory=horta"));
  // conta: horta tem r2 (60 min) e r3 (10 min): 2 execuções; o total de todas é 4
  expect([todas.total.agents, d.total.agents]).toEqual([4, 2]);
  expect(d.byAgent.map((a: any) => a.key).sort()).toEqual(["r2", "r3"]);
  expect(d.byFactory.map((x: any) => x.key).sort()).toEqual(todas.byFactory.map((x: any) => x.key).sort());
  expect(d.byFactory).toEqual(todas.byFactory);
});

test("NC-13 com factory=horta, a lista de operações e a foto saem cortadas", async () => {
  cenaBase(prepara());
  const primeira = await json(await pede("&factory=horta"));
  const ops = await json(await GET(new Request(`http://localhost/api/finops?period=dia&factory=horta&more=operacoes&foto=${primeira.foto}`)));
  // conta: as duas execuções da horta, e nenhuma das outras
  expect(ops.rows.map((o: any) => o.agente).sort()).toEqual(["r2", "r3"]);
});

test("NC-14 factory desconhecida: 200 com zeros; id malformado: 400; sem o parâmetro, a conta é a de antes", async () => {
  cenaBase(prepara());
  const fantasma = await pede("&factory=ghost");
  expect(fantasma.status).toBe(200);
  expect((await json(fantasma)).total.agents).toBe(0);
  expect((await pede("&factory=Horta%20A")).status).toBe(400);
  // sem factory, o total é o de quatro execuções, como antes da troca
  expect((await json(await pede(""))).total.agents).toBe(4);
  expect((await json(await pede(""))).byFactory.map((x: any) => x.key)).toContain(SEM);
});
