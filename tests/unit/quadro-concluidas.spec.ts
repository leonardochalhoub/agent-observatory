// Concluídas: período, marco mostrado e ordenação natural do quadro.
import { expect, test, vi } from "vitest";
import { orcaStub } from "./tarefas-fixture";
import { config, ingest, tmp } from "./helpers";

vi.mock("../../src/server/runtime", async (importOriginal) => {
  const real: any = await importOriginal();
  const { openDb } = await import("../../src/server/db");
  let db: any;
  return { ...real, now: () => new Date("2026-12-22T22:00:00.000Z"), reply: (make: any) => Response.json(make((db ??= openDb(process.env.OBS_DB!)))) };
});

const AGORA = new Date("2026-12-22T19:00:00-03:00");
const em = (dia: number, hora: string) => Date.parse(`2026-12-${String(dia).padStart(2, "0")}T${hora}:00-03:00`);
const iso = (ms: number) => new Date(ms).toISOString();
const item = (number: number, closedAt: number | null, updatedAt: number) => ({
  uid: `u${number}`, number, title: `Tarefa ${number}`, description: null, status: "done", links: [],
  createdAt: em(20, "08:00"), updatedAt, closedAt, question: null, wait: null,
});

async function quadroCom(items: unknown[]) {
  const dir = tmp();
  // Tanto a base quanto os dados Agile da fixture ficam no temporário.
  process.env.OBS_AGILE = dir;
  const metade = Math.ceil(items.length / 2);
  const pages = { "bot-a": { "": { items: items.slice(0, metade) } }, "bot-b": { "": { items: items.slice(metade) } } };
  const { db } = await ingest(config(dir, { orca_bin: orcaStub(dir, "orca", pages), orca_dados: dir }));
  const mod: any = await import("../../src/server/quadro");
  expect(typeof mod.quadro).toBe("function");
  return mod.quadro(db, "dia", AGORA);
}

test("A-2: concluídas no período preservam o marco; empate e ausência de fim têm ordem estável", async () => {
  const mesmoInstante = em(22, "09:30");
  const items = [
    item(31, mesmoInstante, em(22, "09:40")),
    item(32, mesmoInstante, em(22, "09:41")),
    item(33, null, em(22, "09:55")),
  ];
  const q = await quadroCom(items);
  expect(q.periodo).toMatchObject({ chave: "dia" });
  const concluida = q.colunas.find((c: any) => c.id === "concluida");
  expect(concluida.total).toBe(3);
  expect(concluida.cartoes.map((k: any) => k.numero)).toEqual([32, 31, 33]);
  expect(concluida.cartoes.slice(0, 2).map((k: any) => k.marco)).toEqual([
    { passo: "concluida", em: iso(mesmoInstante) },
    { passo: "concluida", em: iso(mesmoInstante) },
  ]);
  expect(concluida.cartoes[2].marco).toBeNull();
  const novaLeitura: any = await quadroCom(items);
  expect(novaLeitura.colunas.find((c: any) => c.id === "concluida").cartoes.map((k: any) => k.numero)).toEqual([32, 31, 33]);
});
