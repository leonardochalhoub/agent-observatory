// a resposta do fluxo traz os cartões das tarefas vivas, sem quadro(): só o banco e as contas que já existem. Dados inventados (Loja Aurora); relógio fixo.
import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { fluxo } from "../../src/server/fluxo";
import { quadro } from "../../src/server/quadro";
import { siglas } from "../../src/server/sigla";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";
import { orcaStub } from "./tarefas-fixture";

vi.mock("../../src/server/quadro", async (orig) => {
  const real = await orig<typeof import("../../src/server/quadro")>();
  return { ...real, quadro: vi.fn(real.quadro) };
});

// quinta, 2026-12-24 12:00 de São Paulo
const AGORA = new Date("2026-12-24T12:00:00-03:00");
const M = "claude-sonnet-5-5";
// modelo inventado, sem preço na tabela: o custo dele é falta
const SEM_PRECO = "modelo-sem-preco-inventado";
const antes = (s: number) => new Date(AGORA.getTime() - s * 1000).toISOString();
const ms = (s: number) => AGORA.getTime() - s * 1000;
const vivos: ChildProcess[] = [];

// O cartão da resposta. O tipo do servidor ainda não tem `cartoes` na base: o cast deixa o teste compilar sem mudar o que ele confere.
type Medida = { valor: unknown; motivo: string | null };
type Carta = {
  numero: number;
  titulo: string;
  sigla: string;
  lugar: string;
  desde: string | null;
  supervisor: Medida;
  workers: { nome: string; especialidade: Medida; modelo: Medida }[];
  custo: Medida;
  tempo: Medida;
  links: { tarefa: string; spec: string; pr: string | null };
};
const cartoes = (resposta: unknown): Carta[] => (resposta as unknown as { cartoes: Carta[] }).cartoes;
const cartoesDe = (db: Parameters<typeof fluxo>[0]): Carta[] => cartoes(fluxo(db, "semana", AGORA, { factory: null }));

beforeAll(() => {
  process.env.OBS_NOW = AGORA.toISOString();
});
afterAll(() => {
  for (const f of vivos) f.kill();
  delete process.env.OBS_NOW;
  vi.unstubAllEnvs();
});

const item = (number: number, status: string, over: Record<string, unknown> = {}) => ({
  uid: `u${number}`, number, title: `Loja Aurora ${number}`, description: null, status, links: [], createdAt: AGORA.getTime() - 40 * 86_400_000, updatedAt: AGORA.getTime() - 7_200_000, closedAt: null, question: null, wait: null, ...over,
});
const despacho = (ref: string, startedAt: number, state: string) => ({ kind: "dispatch", ref, latest: null, title: "Vitrine", state, agent: "claude", host: null, startedAt, settledAt: null, report: null, reason: null, pr: null });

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

/**
 * Tarefa 7 em andamento, com despacho do SUPERVISOR `sup` (modelo com preço); 9 em andamento, com despacho do modelo sem preço;
 * 10 em andamento, sem sessão (sem execução); 1 planejada; `extras` tarefas em andamento a mais (a partir da 11).
 */
async function cena({ extras = 0 } = {}) {
  const dir = tmp();
  const agora = join(dir, "agora");
  mkdirSync(agora, { recursive: true });
  const desempenho = join(dir, "desempenho");
  mkdirSync(desempenho, { recursive: true });
  const agile = join(dir, "agile");
  mkdirSync(agile, { recursive: true });
  const yaml = join(dir, "factories.yaml");
  writeFileSync(yaml, "- { id: aurora, nome: Factory Aurora, resumo: Loja, repos: [p] }\n");
  vi.stubEnv("FABRICA_AGORA_DIR", agora);
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", desempenho);
  vi.stubEnv("FACTORY_SPECS_DIR", join(dir, "specs"));
  vi.stubEnv("OBS_FACTORIES", yaml);
  vi.stubEnv("OBS_AGILE", agile);
  writeLines(join(dir, "claude", "p", "sup.jsonl"), [
    userRow("sup", antes(3 * 3600), "You are working inside Orca. You are a dispatched worker.\nYour Orca session ID is: orca_session_id:sup-7\n... --task-id task_1 --dispatch-id ctx_a10"),
    asstRow("sup", antes(3 * 3600 - 60), "sup-1", M, 5, 5),
  ]);
  writeLines(join(dir, "claude", "p", "sem-preco.jsonl"), [
    userRow("sem-preco", antes(3 * 3600), "You are working inside Orca. You are a dispatched worker.\n... --task-id task_9 --dispatch-id ctx_b90"),
    asstRow("sem-preco", antes(3 * 3600 - 60), "sem-preco-1", SEM_PRECO, 5, 5),
  ]);
  // worker da tarefa 7, ligado ao despacho pelo preâmbulo (coordenador = sup-7); a linha Papel dá o nome e o especialista
  writeLines(join(dir, "claude", "p", "nina.jsonl"), [
    userRow("nina", antes(3 * 3600 - 30), "You are working inside Orca. You are a dispatched worker.\nYour coordinator's Orca session ID is: orca_session_id:sup-7\n... --task-id task_1 --dispatch-id ctx_c71\n=== TASK ===\nPapel: worker Nina | especialista-telas\nEscreva a vitrine."),
    asstRow("nina", antes(3 * 3600 - 40), "nina-1", M, 5, 5),
  ]);
  const itens = [
    item(7, "in_progress", { links: [despacho("ctx_a10", ms(4 * 3600), "working")] }),
    item(9, "in_progress", { links: [despacho("ctx_b90", ms(4 * 3600), "working")] }),
    item(10, "in_progress"),
    item(1, "planned"),
    ...Array.from({ length: extras }, (_, i) => item(11 + i, "in_progress")),
  ];
  const pages = { "bot-a": { "": { items: itens } }, "bot-b": { "": { items: [] } } };
  const { db } = await ingest(config(dir, { orca_bin: orcaStub(dir, "orca", pages) }));
  return { db, agora };
}

describe("cartões na resposta do fluxo", () => {
  test("B-1 a tarefa viva traz o cartão com numero, sigla, título, lugar, desde, SUPERVISOR, WORKERS, custo e tempo", async () => {
    const { db, agora } = await cena();
    // o especialista do passo não é o da execução: o cartão mostra o da execução ligada pelo despacho (P11)
    passo(agora, "escrevendo", { worker: "Nina", especialista: "especialista-do-passo" });
    passo(agora, "escrevendo", { worker: "Joana", especialista: "especialista-joana" });
    const carta = cartoesDe(db).find((c) => c.numero === 7);
    expect(carta).toMatchObject({ numero: 7, titulo: "Loja Aurora 7", lugar: "implementa", links: { tarefa: "/tarefas/7", spec: "/tarefas/7?aba=spec", pr: null } });
    // a sigla é a mesma conta de GET /api/siglas, não uma cópia dela
    expect(carta?.sigla).toBe(siglas(db).chaves["7"]);
    expect(Date.parse(carta?.desde ?? "")).toBe(Date.parse(antes(180)));
    // sem passagem no registro, o SUPERVISOR não tem prova: o bot do Orca não vira SUPERVISOR (B-2)
    expect(carta?.supervisor).toEqual({ valor: null, motivo: "sem dado" });
    expect(carta?.workers).toHaveLength(2);
    expect(carta?.workers).toEqual(expect.arrayContaining([
      { nome: "Nina", especialidade: { valor: "especialista-telas", motivo: null }, modelo: { valor: M, motivo: null } },
      // sem execução ligada com esse nome: 'sem dado' nos dois (P11)
      { nome: "Joana", especialidade: { valor: null, motivo: "sem dado" }, modelo: { valor: null, motivo: "sem dado" } },
    ]));
    expect(carta?.custo).toHaveProperty("valor");
    expect(carta?.tempo).toHaveProperty("motivo");
  });

  test("B-2 fluxo() não chama quadro(): a resposta sai sem a conta do quadro inteiro", async () => {
    const { db } = await cena();
    vi.mocked(quadro).mockClear();
    fluxo(db, "semana", AGORA, { factory: null });
    expect(vi.mocked(quadro)).not.toHaveBeenCalled();
  });

  test("B-3 tarefa só planejada não entra em cartoes", async () => {
    const { db } = await cena();
    expect(cartoesDe(db).map((c) => c.numero)).not.toContain(1);
  });

  test("B-4 custo sem preço e tarefa sem execução vêm como falta com motivo, nunca zero", async () => {
    const { db } = await cena();
    const cartas = cartoesDe(db);
    expect(cartas.find((c) => c.numero === 9)?.custo).toEqual({ valor: null, motivo: "custo não calculado" });
    const semExecucao = cartas.find((c) => c.numero === 10);
    expect(semExecucao?.custo).toEqual({ valor: null, motivo: "custo não calculado" });
    expect(semExecucao?.tempo).toEqual({ valor: null, motivo: "sem dado" });
  });

  test("B-5 com mais de 8 tarefas vivas, cartoes tem exatamente 8 cartões", async () => {
    const { db } = await cena({ extras: 9 });
    const resposta = fluxo(db, "semana", AGORA, { factory: null });
    expect(resposta.vivas.length).toBeGreaterThan(8);
    expect(cartoes(resposta)).toHaveLength(8);
  });
});
