// T-20261222-factory-no-painel: o quadro manda o id da factory em cada cartão e o pé de Revisão por factory.
// Dados sintéticos (Factory Aurora e Factory Brisa, inventadas); relógio fixo. Antes da mudança, os campos não existem: o teste falha por eles.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { orcaStub } from "./tarefas-fixture";
import { config, ingest, tmp } from "./helpers";

// o vigia do runtime apagaria dados sintéticos: a rota roda com o banco aberto direto e o relógio fixo
vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb: abre } = await import("../../src/server/db");
  let db: any;
  return { ...real, now: () => new Date("2026-12-22T22:00:00.000Z"), reply: (make: any) => Response.json(make((db ??= abre(process.env.OBS_DB!)))) };
});

const AGORA = new Date("2026-12-22T19:00:00-03:00"); // terça-feira
const em = (dia: number, hora: string, mes = 12) => Date.parse(`2026-${mes}-${String(dia).padStart(2, "0")}T${hora}:00-03:00`);
const iso = (ms: number) => new Date(ms).toISOString();

const despacho = (ref: string, state: string, startedAt: number, settledAt: number | null, reason: string | null = null) => ({
  kind: "dispatch", ref, latest: null, title: `Despacho ${ref}`, state, agent: "claude", host: null, startedAt, settledAt, report: null, reason, pr: null,
});
const item = (number: number, status: string | null, over: Record<string, unknown> = {}) => ({
  uid: `u${number}`, number, title: `Tarefa ${number}`, description: null, status, links: [], createdAt: em(12, "11:00"), updatedAt: em(22, "10:00"), closedAt: null, question: null, wait: null, ...over,
});

const modulo = async () => {
  const mod: any = await import("../../src/server/quadro").catch(() => ({}));
  expect(typeof mod.quadro, "src/server/quadro.ts exporta quadro").toBe("function");
  return mod.quadro as (db: any, periodo: string, agora: Date) => any;
};

/** Duas factories declaradas e tarefas espalhadas por colunas; a factory sem repositório cai em "sem-factory". */
async function cena(items: unknown[]) {
  const dir = tmp();
  writeFileSync(join(dir, "factories.yaml"), "- id: aurora\n  nome: Factory Aurora\n  resumo: Inventada.\n  repos: [f-tree]\n- id: brisa\n  nome: Factory Brisa\n  resumo: Inventada.\n  repos: [f-brisa]\n");
  process.env.OBS_FACTORIES = join(dir, "factories.yaml");
  const metade = Math.ceil(items.length / 2);
  const pages = { "bot-a": { "": { items: items.slice(0, metade) } }, "bot-b": { "": { items: items.slice(metade) } } };
  return ingest(config(dir, { orca_bin: orcaStub(dir, "orca", pages) }));
}

const CASOS = [
  item(1, "done", { closedAt: em(22, "09:30") }),
  item(2, "in_progress", { links: [despacho("d2", "working", em(22, "09:00"), null)] }),
  item(3, "needs_you", { question: { eventId: "e3", text: "Qual das duas cores?", decisions: [] } }),
  item(4, "planned"),
];

test("QF-1 cada cartão traz `factoryId`, e ele casa com o nome da factory que o cartão já mostra", async () => {
  const quadro = await modulo();
  const { db } = await cena(CASOS);
  const q = quadro(db, "semana", AGORA);
  const cartoes = q.colunas.flatMap((c: any) => c.cartoes);
  expect(cartoes.length, "há cartões no quadro").toBeGreaterThan(0);
  for (const c of cartoes) {
    // `factoryId` é o id declarado (aurora, brisa) ou "sem-factory"; hoje o cartão não tem o campo
    expect(["aurora", "brisa", "sem-factory"], `cartão ${c.numero}`).toContain(c.factoryId);
    // o nome continua o mesmo: nulo na factory de "sem-factory", e o nome declarado no resto
    if (c.factory === null) expect(c.factoryId, `cartão ${c.numero} sem nome`).toBe("sem-factory");
    else expect(c.factoryId, `cartão ${c.numero} com nome ${c.factory}`).toBe(c.factory === "Factory Aurora" ? "aurora" : "brisa");
  }
});

test("QF-2 a soma dos cartões por `factoryId` é o total do quadro, e cada coluna traz `revisaoDe` com as contas por factory", async () => {
  const quadro = await modulo();
  const { db } = await cena(CASOS);
  const q = quadro(db, "semana", AGORA);
  // conta: cada tarefa do quadro cai em uma factory; a soma por factoryId é o total (4 tarefas inventadas, nenhuma em Revisão)
  const porId: Record<string, number> = {};
  for (const c of q.colunas.flatMap((c: any) => c.cartoes)) porId[c.factoryId] = (porId[c.factoryId] ?? 0) + 1;
  expect(Object.values(porId).reduce((a, b) => a + b, 0), "soma por factoryId = total do quadro").toBe(q.total);
  for (const col of q.colunas) {
    // o pé de Revisão é um objeto por factory (hoje a coluna não traz o campo)
    expect(typeof col.revisaoDe, `coluna ${col.id} traz revisaoDe`).toBe("object");
    expect(Object.values(col.revisaoDe as Record<string, number>).every((n) => Number.isInteger(n) && n >= 0), `coluna ${col.id}`).toBe(true);
  }
});
