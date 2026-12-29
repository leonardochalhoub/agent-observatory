// A tarefa em andamento só com o SUPERVISOR não é etapa: fica em cartoes; a seta Pedido → Spec vem da conta de lugares (D3 da spec). Tudo inventado (Loja Aurora); relógio fixo.
import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import type { IdEtapa, RespostaFluxo } from "../../src/lib/fluxo";
import { factories, lerDeclaracao } from "../../src/server/factories";
import { fluxo } from "../../src/server/fluxo";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";
import { orcaStub } from "./tarefas-fixture";

// quinta, 2026-12-24 12:00 de São Paulo; a semana começa na segunda, 21
const AGORA = new Date("2026-12-24T12:00:00-03:00");
const M = "claude-sonnet-5-5";
const antes = (s: number) => new Date(AGORA.getTime() - s * 1000).toISOString();
const ms = (s: number) => AGORA.getTime() - s * 1000;
const vivos: ChildProcess[] = [];
// as etapas em que cai uma tarefa com passo; a tarefa só com o SUPERVISOR não é etapa (D3)
const ANDAMENTO: readonly IdEtapa[] = ["implementa", "verifica", "evidencia", "pr"];
beforeAll(() => { process.env.OBS_NOW = AGORA.toISOString(); });
afterAll(() => {
  for (const f of vivos) f.kill();
  delete process.env.OBS_NOW;
  vi.unstubAllEnvs();
});

/** Um passo vivo, como a Factory grava: o pid é de um processo de verdade. */
function passo(pasta: string, etapa: string, over: Record<string, unknown> = {}) {
  const filho = spawn(process.execPath, ["-e", "setTimeout(() => {}, 60000)"], { stdio: "ignore" });
  vivos.push(filho);
  const stat = readFileSync(`/proc/${filho.pid}/stat`, "utf8");
  const nasceu = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19]);
  writeFileSync(join(pasta, `${filho.pid}.json`), JSON.stringify({
    pid: filho.pid, nasceu, etapa, desde: antes(180), folha: "T-20261222-vitrine", titulo: "Vitrine", projeto: "loja-aurora", pasta: "/caminho/inventado",
    supervisor: "sup", worker: "Nina", especialista: "especialista-telas", ...over,
  }));
}

const item = (number: number, status: string, over: Record<string, unknown> = {}) => ({
  uid: `u${number}`, number, title: `Loja Aurora ${number}`, description: null, status, links: [], createdAt: AGORA.getTime() - 40 * 86_400_000, updatedAt: AGORA.getTime() - 7_200_000, closedAt: null, question: null, wait: null, ...over,
});
const despacho = (ref: string, startedAt: number, state: string) => ({ kind: "dispatch", ref, latest: null, title: "Vitrine", state, agent: "claude", host: null, startedAt, settledAt: null, report: null, reason: null, pr: null });

/**
 * Tarefa 7 (em andamento, da Factory Aurora pelo SUPERVISOR `sup`); 8 (em andamento, sem sessão nem Factory, mexida agora);
 * 3 (esperando o dono, pelo SUPERVISOR `sup3`); 1 e 2 planejadas; 4 concluída na terça; 5 concluída no dia 10; 6 cancelada.
 */
async function cena({ registro = true } = {}) {
  const dir = tmp();
  const agora = join(dir, "agora");
  if (registro) mkdirSync(agora, { recursive: true });
  const desempenho = join(dir, "desempenho");
  mkdirSync(desempenho, { recursive: true });
  const yaml = join(dir, "factories.yaml");
  writeFileSync(yaml, "- { id: aurora, nome: Factory Aurora, resumo: Loja, repos: [p] }\n- { id: boreal, nome: Factory Boreal, resumo: Outra, repos: [boreal] }\n");
  vi.stubEnv("FABRICA_AGORA_DIR", agora);
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", desempenho);
  vi.stubEnv("FACTORY_SPECS_DIR", join(dir, "specs"));
  vi.stubEnv("OBS_FACTORIES", yaml);
  writeLines(join(dir, "claude", "p", "sup.jsonl"), [
    userRow("sup", antes(3 * 3600), "You are working inside Orca. You are a dispatched worker.\n... --task-id task_1 --dispatch-id ctx_a10"),
    asstRow("sup", antes(3 * 3600 - 60), "sup-1", M, 5, 5),
  ]);
  writeLines(join(dir, "claude", "p", "sup3.jsonl"), [
    userRow("sup3", antes(3 * 3600), "You are working inside Orca. You are a dispatched worker.\n... --task-id task_3 --dispatch-id ctx_c30"),
    asstRow("sup3", antes(3 * 3600 - 60), "sup3-1", M, 5, 5),
  ]);
  const itens = [
    item(7, "in_progress", { links: [despacho("ctx_a10", ms(4 * 3600), "working")] }),
    item(8, "in_progress", { updatedAt: ms(60) }),
    item(1, "planned"), item(2, "planned"),
    item(3, "needs_you", { links: [despacho("ctx_c30", ms(2 * 3600), "waiting")] }),
    item(4, "done", { closedAt: Date.parse("2026-12-22T09:00:00-03:00") }),
    item(5, "done", { closedAt: Date.parse("2026-12-10T09:00:00-03:00") }),
    item(6, "canceled"),
  ];
  const pages = { "bot-a": { "": { items: itens } }, "bot-b": { "": { items: [] } } };
  const { db } = await ingest(config(dir, { orca_bin: orcaStub(dir, "orca", pages) }));
  return { db, agora };
}

/** os cartões da resposta; a base ainda não tem o campo */
const cartoes = (f: RespostaFluxo) => (f as unknown as { cartoes: { numero: number; supervisor: unknown }[] }).cartoes;
/** os hrefs de todas as etapas: a tarefa que está em alguma etapa aparece aqui */
const emEtapa = (f: RespostaFluxo) => Object.values(f.etapas).flatMap((e) => e.itens.map((i) => i.href));

describe("tarefa em andamento com o SUPERVISOR", () => {
  test("sem passo gravado, não é etapa: vai para cartoes, com o SUPERVISOR", async () => {
    const { db } = await cena();
    const f = fluxo(db, "semana", AGORA, { factory: null });
    expect(f.etapas).not.toHaveProperty("supervisor");
    expect(emEtapa(f)).not.toContain("/tarefas/7");
    expect(emEtapa(f)).not.toContain("/tarefas/8");
    expect(cartoes(f).map((c) => c.numero)).toEqual(expect.arrayContaining([7, 8]));
    for (const id of ["implementa", "verifica", "evidencia", "pr"] as const) expect(f.etapas[id].n, id).toBe(0);
    // sem passagem no registro, o SUPERVISOR não tem prova: o bot do Orca não vira SUPERVISOR (B-2)
    expect(cartoes(f).find((c) => c.numero === 7)?.supervisor).toEqual({ valor: null, motivo: "sem dado" });
  });

  test("só passo de fila não prova etapa nenhuma: as duas seguem em cartoes", async () => {
    const { db, agora } = await cena();
    passo(agora, "fila");
    const f = fluxo(db, "semana", AGORA, { factory: null });
    expect(emEtapa(f)).not.toContain("/tarefas/7");
    expect(emEtapa(f)).not.toContain("/tarefas/8");
    expect(cartoes(f).map((c) => c.numero)).toEqual(expect.arrayContaining([7, 8]));
    expect(f.etapas.implementa.n).toBe(0);
  });

  test("duas folhas escrevendo e uma testando da mesma tarefa contam 1 em implementa e 0 nas outras", async () => {
    const { db, agora } = await cena();
    passo(agora, "escrevendo", { worker: "Nina", desde: antes(300) });
    passo(agora, "escrevendo", { worker: "Joana", desde: antes(200) });
    passo(agora, "escrevendo", { worker: "Nina", desde: antes(100) });
    passo(agora, "testando");
    const f = fluxo(db, "semana", AGORA, { factory: null });
    expect([f.etapas.implementa.n, f.etapas.verifica.n, f.etapas.evidencia.n, f.etapas.pr.n]).toEqual([1, 0, 0, 0]);
    // um item por tarefa; os nomes sem repetir, o `desde` mais antigo da etapa
    expect(f.etapas.implementa.itens[0]).toEqual({ texto: "Vitrine", href: "/tarefas/7", worker: "Nina, Joana", especialista: "especialista-telas", desde: antes(300) });
    expect(emEtapa(f)).not.toContain("/tarefas/8");
    expect(cartoes(f).map((c) => c.numero)).toContain(8);
  });

  test("a soma das etapas mais as tarefas só com o SUPERVISOR é o número de tarefas em andamento de factories()", async () => {
    const { db, agora } = await cena();
    passo(agora, "escrevendo");
    const f = fluxo(db, "semana", AGORA, { factory: null });
    const r = factories(db, "semana", AGORA, lerDeclaracao());
    const emAndamento = [...r.factories, r.sem].reduce((n, x) => n + x.tarefas.filter((t) => t.estado === "in_progress").length, 0);
    expect(emAndamento).toBe(2);
    // as em andamento da cena são 7 e 8; a 7 tem passo, a 8 só tem o SUPERVISOR
    const soSupervisor = [7, 8].filter((n) => !emEtapa(f).includes(`/tarefas/${n}`)).length;
    expect(ANDAMENTO.reduce((n, id) => n + (f.etapas[id].n ?? 0), 0) + soSupervisor).toBe(emAndamento);
  });

  test("com a pasta de passos ausente, as etapas seguem sem dado e as tarefas só com o SUPERVISOR vão para cartoes", async () => {
    const { db } = await cena({ registro: false });
    const f = fluxo(db, "semana", AGORA, { factory: null });
    expect(f.registro).toBe("ausente");
    for (const id of ["implementa", "verifica", "evidencia", "pr"] as const) expect(f.etapas[id].n, id).toBeNull();
    expect(f.etapas).not.toHaveProperty("supervisor");
    expect(emEtapa(f)).not.toContain("/tarefas/7");
    expect(cartoes(f).map((c) => c.numero)).toEqual(expect.arrayContaining([7, 8]));
  });

  test("A-1 sem a etapa supervisor: a resposta não traz a chave, e a tarefa só com o SUPERVISOR segue em cartoes", async () => {
    const { db } = await cena();
    const f = fluxo(db, "semana", AGORA, { factory: null });
    expect(f.etapas).not.toHaveProperty("supervisor");
    expect(cartoes(f).map((c) => c.numero)).toEqual(expect.arrayContaining([7, 8]));
  });

  test("passo de tarefa que espera o dono não conta", async () => {
    const { db, agora } = await cena();
    passo(agora, "testando", { supervisor: "sup3" });
    const f = fluxo(db, "semana", AGORA, { factory: null });
    expect(f.etapas.evidencia.n).toBe(0);
    expect(emEtapa(f)).not.toContain("/tarefas/3");
    expect(cartoes(f).map((c) => c.numero)).toEqual(expect.arrayContaining([7, 8]));
  });
});
