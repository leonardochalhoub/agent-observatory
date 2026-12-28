// F243 factory-nas-contas (dashboard): porFactory do alto da página, com a conta do FinOps por factory. Dados inventados.
import { afterEach, expect, test, vi } from "vitest";
import { GET } from "../../src/app/api/dashboard/route";
import { factoryDasExecucoes, lerDeclaracao } from "../../src/server/factories";
import { finops, repositorios } from "../../src/server/metrics";
import { AGORA, cenaAceite, cenaBase, prepara, SEM } from "./factory-nas-contas-cena";

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  // uma conexão por banco: a conta guardada é por conexão, como no servidor
  const conexoes = new Map<string, any>();
  const db = (p: string) => conexoes.get(p) ?? conexoes.set(p, abre(p)).get(p);
  return { ...real, now: () => AGORA, reply: (make: any) => Response.json(make(db(process.env.OBS_DB!))) };
});
// conta quantas vezes a conta das donas lê os repositórios (factories.ts chama este export)
vi.mock("../../src/server/metrics", async (importOriginal) => {
  const real: any = await importOriginal();
  return { ...real, repositorios: vi.fn(real.repositorios) };
});
afterEach(() => vi.unstubAllEnvs());

const pede = async () => (await GET(new Request("http://localhost/api/dashboard?periodo=dia")).json()) as any;

test("NC-1 cada factory declarada e sem-factory têm entrada; execuções somam o total", async () => {
  const db = prepara();
  cenaBase(db);
  const d = await pede();
  expect(Object.keys(d.porFactory).sort()).toEqual(["aurora", "horta", "padaria", SEM]);
  // conta: aurora 1 (r1); horta 2 (r2, r3); padaria 0; sem factory 1 (r4); 1 + 2 + 0 + 1 = 4 = total
  expect([d.porFactory.aurora.execucoes.total, d.porFactory.horta.execucoes.total, d.porFactory.padaria.execucoes.total, d.porFactory[SEM].execucoes.total]).toEqual([1, 2, 0, 1]);
  expect(d.execucoes.total).toBe(4);
});

test("NC-2 custo de cada factory é o byFactory do FinOps; sem preço vira null e conta a chamada", async () => {
  const db = prepara();
  cenaBase(db);
  const d = await pede();
  // o oráculo é o FinOps com a mesma conta de factory que a rota usa
  const porFactory = (repos: Map<number, string>) => factoryDasExecucoes(db, lerDeclaracao().declaradas, repos);
  const oraculo = new Map(finops(db, { period: "dia", now: AGORA }, porFactory).byFactory.map((x: any) => [x.key, x.metric.nanoUsd]));
  // aurora e horta têm chamada com preço; sem factory só tem modelo sem preço (null, 1 chamada sem preço)
  expect(d.porFactory.aurora.custo.nanoUsd).toBe(oraculo.get("aurora"));
  expect(d.porFactory.horta.custo.nanoUsd).toBe(oraculo.get("horta"));
  expect([d.porFactory[SEM].custo.nanoUsd, d.porFactory[SEM].custo.semPreco]).toEqual([null, 1]);
  // padaria não tem execução: custo null, nunca zero (a tela não inventa zero)
  expect([d.porFactory.padaria.custo.nanoUsd, d.porFactory.padaria.custo.semPreco]).toEqual([null, 0]);
  // conta: aurora + horta = total (sem factory não soma preço)
  expect(d.porFactory.aurora.custo.nanoUsd + d.porFactory.horta.custo.nanoUsd).toBe(d.custo.nanoUsd);
});

test("NC-3 tempo de parede por factory; soma igual ao total", async () => {
  const db = prepara();
  cenaBase(db);
  const d = await pede();
  // conta: aurora 120→100 = 20 min = 1.200.000 ms; horta 60 + 10 min = 4.200.000 ms; sem factory 10 min = 600.000 ms; padaria sem uso = null
  expect([d.porFactory.aurora.tempo.ms, d.porFactory.horta.tempo.ms, d.porFactory[SEM].tempo.ms, d.porFactory.padaria.tempo.ms]).toEqual([1_200_000, 4_200_000, 600_000, null]);
  // conta: 1.200.000 + 4.200.000 + 600.000 = 6.000.000 = total
  expect(d.tempo.ms).toBe(6_000_000);
});

test("NC-4 aceite de cada folha vai para a factory da execução da primeira linha de gate", async () => {
  const db = prepara();
  cenaBase(db);
  cenaAceite(db);
  const d = await pede();
  // conta: T-1 (horta) aceita; T-2 (aurora) não aceita; cada folha conta uma vez
  expect([d.porFactory.horta.aceite.aceitas, d.porFactory.horta.aceite.total]).toEqual([1, 1]);
  expect([d.porFactory.aurora.aceite.aceitas, d.porFactory.aurora.aceite.total]).toEqual([0, 1]);
  expect([d.porFactory.padaria.aceite.total, d.porFactory[SEM].aceite.total]).toEqual([0, 0]);
  // conta: 1 + 1 + 0 + 0 = 2 = total do aceite
  expect(d.aceite.total).toBe(2);
});

test("NC-5 sem comparação, o antes de cada factory é null, como no total", async () => {
  const db = prepara();
  cenaBase(db);
  const d = await pede();
  // os dados começam em 22/12, depois do início do dia anterior: não há comparação
  expect(d.semComparacao).toEqual(expect.any(String));
  expect([d.porFactory.horta.custo.antes, d.porFactory.horta.execucoes.antes, d.porFactory.horta.aceite.antes]).toEqual([null, null, null]);
});

test("NC-6 sem factories.yaml: só sem-factory, com as quatro execuções", async () => {
  const db = prepara(null);
  cenaBase(db);
  const d = await pede();
  expect(Object.keys(d.porFactory)).toEqual([SEM]);
  // conta: sem declaração, tudo cai em sem-factory: 4 execuções
  expect(d.porFactory[SEM].execucoes.total).toBe(4);
});

test("NC-7 o segundo pedido seguido não lê os repositórios de novo (a conta das donas fica guardada)", async () => {
  cenaBase(prepara());
  vi.mocked(repositorios).mockClear();
  await pede();
  const depois1 = vi.mocked(repositorios).mock.calls.length;
  // a 1ª conta lê os repositórios pelo menos uma vez; a 2ª, dentro de 10 s, não lê de novo
  expect(depois1).toBeGreaterThan(0);
  await pede();
  expect(vi.mocked(repositorios).mock.calls.length).toBe(depois1);
});
