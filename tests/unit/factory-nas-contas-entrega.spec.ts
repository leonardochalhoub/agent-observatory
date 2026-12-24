// F243 factory-nas-contas (Desempenho): porFactory só sem `factory`, e "Do pedido à entrega" só com tarefa que teve trabalho.
// Relógio, etapas e factory de tarefa de mentira; tudo inventado (Aurora, Horta, sem factory).
import { afterEach, expect, test, vi } from "vitest";
import { GET } from "../../src/app/api/desempenho/route";
import { AGORA, min, prepara, SEM } from "./factory-nas-contas-cena";

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  return { ...real, now: () => new Date("2026-12-22T22:00:00.000Z"), reply: (make: any) => Response.json(make(abre(process.env.OBS_DB!))) };
});
vi.mock("../../src/server/etapas", async (importOriginal) => ({ ...(await importOriginal<object>()), etapasPorTarefa: () => new Map() }));
// tarefa 1 é de aurora, 2 de horta, 3 sem factory (a factory da tarefa é a da regra de cada tarefa, aqui fixa)
vi.mock("../../src/server/factories", async (importOriginal) => {
  const real: any = await importOriginal();
  return { ...real, factoryDaTarefa: (t: { numero: number }) => ["aurora", "horta", "sem-factory"][t.numero - 1] ?? "sem-factory" };
});
vi.mock("../../src/server/relogio", () => {
  const AGORA_MS = Date.parse("2026-12-22T22:00:00.000Z");
  // 1: escreveu 60 min; 2: conferiu 120 min; 3: sem nenhuma faixa de trabalho (criada já pronta)
  const faixas: Record<number, any[]> = {
    1: [{ parte: "escrevendo", de: 0, ate: 60 * 60_000 }],
    2: [{ parte: "conferindo", de: 0, ate: 120 * 60_000 }],
    3: [],
  };
  const relogio = (f: any[]) => ({ inicio: AGORA_MS - 240 * 60_000, fim: AGORA_MS - 60 * 60_000, aberta: false, faixas: f, esperaRegistrada: true, vaga: [], juizes: [], repetidas: [] });
  return { relogioPorTarefa: () => new Map(Object.entries(faixas).map(([n, f]) => [Number(n), relogio(f)])) };
});
afterEach(() => vi.unstubAllEnvs());

/** Um despacho começado: é a prova de que houve trabalho. A tarefa 3, criada já pronta, não tem nenhum. */
const despacho = (ref: string) => [{ ref, latest: null, title: "", state: "completed", startedAt: min(230), settledAt: min(180), pr: null }];

/** Três tarefas concluídas na semana: 1 em 60 min com trabalho, 2 em 120 min com trabalho, 3 criada já pronta (1 min) sem trabalho. */
function cena() {
  const db = prepara();
  const itens = [
    { uid: "u1", number: 1, title: "Aurora 1", description: null, status: "done", bot: "bot-a", createdAt: min(240), updatedAt: min(180), dispatches: despacho("u1"), historico: [{ em: min(180), para: "done" }] },
    { uid: "u2", number: 2, title: "Horta 2", description: null, status: "done", bot: "bot-a", createdAt: min(300), updatedAt: min(180), dispatches: despacho("u2"), historico: [{ em: min(180), para: "done" }] },
    { uid: "u3", number: 3, title: "Sem 3", description: null, status: "done", bot: "bot-a", createdAt: min(61), updatedAt: min(60), dispatches: [], historico: [] },
  ];
  db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items: itens }));
  return db;
}
const pede = async (q = "") => (await (await GET(new Request(`http://localhost/api/desempenho${q}`))).json()) as any;

test("NC-15 porFactory de Desempenho conta as tarefas da resposta; com factory, não tem", async () => {
  cena();
  const d = await pede("?periodo=semana");
  // conta: aurora 1 (tarefa 1), horta 1 (tarefa 2), padaria 0, sem factory 1 (tarefa 3); 1 + 1 + 0 + 1 = 3 = tarefas
  expect(d.porFactory).toEqual({ aurora: 1, horta: 1, padaria: 0, [SEM]: 1 });
  expect(d.tarefas).toHaveLength(3);
  const com = await pede("?periodo=semana&factory=horta");
  expect("porFactory" in com).toBe(false);
  expect(com.tarefas.map((t: any) => t.tarefa)).toEqual([2]);
});

test("NC-16 Do pedido à entrega: só tarefa com trabalho; a 3ª (1 min, sem trabalho) sai da mediana", async () => {
  cena();
  // conta: com trabalho, 60 e 120 min; a mediana de [60, 120] é 90 min. Com a 3ª (1 min) seria 60.
  expect((await pede("?periodo=semana")).pedidoEntrega.atual).toBe(90);
});

test("NC-17 Do pedido à entrega com factory escolhida: a mesma regra dentro da factory", async () => {
  cena();
  // conta: horta tem só a tarefa 2, com trabalho, de 120 min; aurora só a 1, de 60 min
  expect((await pede("?periodo=semana&factory=horta")).pedidoEntrega.atual).toBe(120);
  expect((await pede("?periodo=semana&factory=aurora")).pedidoEntrega.atual).toBe(60);
  // sem-factory só tem a tarefa 3, sem trabalho: nenhuma entrega conta, e o número é null (não zero)
  expect((await pede("?periodo=semana&factory=sem-factory")).pedidoEntrega.atual).toBeNull();
});
