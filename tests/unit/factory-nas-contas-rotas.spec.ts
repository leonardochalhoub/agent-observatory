// F243 factory-nas-contas (rotas): porFactory de /api/runs (com limit) e /api/traces, só sem `factory`; 400 e 200 com zeros.
import { afterEach, expect, test, vi } from "vitest";
import { GET as runs } from "../../src/app/api/runs/route";
import { GET as traces } from "../../src/app/api/traces/route";
import { AGORA, cenaBase, prepara, SEM } from "./factory-nas-contas-cena";

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  const conexoes = new Map<string, any>();
  const db = (p: string) => conexoes.get(p) ?? conexoes.set(p, abre(p)).get(p);
  // sem a tabela pronta (naHora), /api/traces lê o banco pela conta inteira
  return { ...real, now: () => AGORA, reply: (make: any) => Response.json(make(db(process.env.OBS_DB!))), runtime: () => ({ naHora: undefined }) };
});
afterEach(() => vi.unstubAllEnvs());

const url = (rota: string, q: string) => new Request(`http://localhost/api/${rota}${q}`);
const json = async (res: Response) => (await res.json()) as any;

test("NC-8 /api/runs com limit: porFactory conta a lista inteira filtrada, não só a página", async () => {
  cenaBase(prepara());
  const r = await json(await runs(url("runs", "?limit=2")));
  expect(r.runs).toHaveLength(2);
  // conta: aurora 1 + horta 2 + padaria 0 + sem factory 1 = 4, o total da lista (página de 2 não corta)
  expect(r.porFactory).toEqual({ aurora: 1, horta: 2, padaria: 0, [SEM]: 1 });
  expect(Object.values(r.porFactory).reduce((a: number, b: any) => a + b, 0)).toBe(r.count);
});

test("NC-9 /api/runs sem limit, e com factory, não têm porFactory", async () => {
  cenaBase(prepara());
  expect("porFactory" in (await json(await runs(url("runs", ""))))).toBe(false);
  const comFactory = await json(await runs(url("runs", "?limit=2&factory=horta")));
  expect("porFactory" in comFactory).toBe(false);
  // conta: a horta tem 2 execuções; a página de 2 traz as duas
  expect(comFactory.runs).toHaveLength(2);
});

test("NC-10 /api/traces: porFactory das sessões filtradas; com factory, não tem", async () => {
  cenaBase(prepara());
  const t = await json(await traces(url("traces", "")));
  // conta: uma sessão por execução principal: aurora 1, horta 2, padaria 0, sem factory 1
  expect(t.porFactory).toEqual({ aurora: 1, horta: 2, padaria: 0, [SEM]: 1 });
  const comFactory = await json(await traces(url("traces", "?factory=horta")));
  expect("porFactory" in comFactory).toBe(false);
  expect(comFactory.rows).toHaveLength(2);
});

test("NC-11 id malformado dá 400; factory desconhecida dá 200 vazio", async () => {
  cenaBase(prepara());
  // 400 com espaço, com caminho e com 65 letras (o limite é 64)
  for (const q of ["?limit=2&factory=Horta%20A", "?factory=../x", `?factory=${"a".repeat(65)}`]) {
    expect((await traces(url("traces", q))).status, q).toBe(400);
    expect((await runs(url("runs", q))).status, q).toBe(400);
  }
  const vazio = await runs(url("runs", "?limit=2&factory=ghost"));
  expect(vazio.status).toBe(200);
  expect((await json(vazio)).runs).toEqual([]);
});
