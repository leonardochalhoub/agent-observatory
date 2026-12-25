// Periodo base (item 243 v10, parte 1): o servidor conta o intervalo inteiro (from e to inclusivos, dia civil de São Paulo).
// PS-1 é a forma do período do Dashboard; PS-2 prova que, no quadro, só a coluna Concluída segue o período (R-5). Dados sintéticos; relógio fixo.
// Mensagens esperadas na base: PS-1 "intervalo exige from e to" (RangeError de periodRange); PS-2 falha no mesmo RangeError ao chamar com "intervalo".
import { join } from "node:path";
import { expect, test } from "vitest";
import { dashboard } from "../../src/server/dashboard";
import { openDb } from "../../src/server/db";
import { quadro } from "../../src/server/quadro";
import { orcaStub } from "./tarefas-fixture";
import { config, ingest, tmp } from "./helpers";

const AGORA = new Date("2026-12-22T19:00:00-03:00");
const DECLARACAO = { declaradas: [], avisos: [] } as any;
const INTERVALO = { from: "2026-12-01", to: "2026-12-10" };
const em = (dia: number, hora: string, mes = 12) => Date.parse(`2026-${mes}-${String(dia).padStart(2, "0")}T${hora}:00-03:00`);

const item = (number: number, status: string | null, over: Record<string, unknown> = {}) => ({
  uid: `u${number}`, number, title: `Tarefa ${number}`, description: null, status, links: [], createdAt: em(12, "11:00"), updatedAt: em(22, "10:00"), closedAt: null, question: null, wait: null, ...over,
});

test("PS-1 o Dashboard aceita o intervalo: periodo com de e ate do dia de São Paulo (até o fim do último dia) e o rótulo dele; sem comparação com o anterior (B-8)", () => {
  const db = openDb(join(tmp(), "obs.db"));
  // 01/12 00:00 de São Paulo é 03:00Z; o fim é 11/12 00:00 de São Paulo (o último dia entra inteiro)
  const p: any = dashboard(db, "intervalo" as any, AGORA, DECLARACAO, new Map(), INTERVALO as any);
  expect(p.periodo).toMatchObject({ chave: "intervalo", de: "2026-12-01T03:00:00.000Z", ate: "2026-12-11T03:00:00.000Z", rotulo: "01/12/2026 a 10/12/2026" });
  expect(p.anterior).toBeNull();
});

test("PS-2 o quadro: com o intervalo, só a coluna Concluída muda; Planejada, Em andamento, Esperando e Com erro têm os mesmos cartões (B-9, R-5)", async () => {
  const dir = tmp();
  // uma tarefa concluída em 22/12 (na semana) e duas abertas, que não dependem do período
  const pages = {
    "bot-a": { "": { items: [item(1, "done", { closedAt: em(22, "09:30") }), item(2, "planned")] } },
    "bot-b": { "": { items: [item(3, "needs_you", { question: { eventId: "e1", text: "Qual das duas cores?", decisions: [] } })] } },
  };
  const { db } = (await ingest(config(dir, { orca_bin: orcaStub(dir, "orca", pages) }))) as any;
  const numeros = (q: any, id: string) => q.colunas.find((c: any) => c.id === id).cartoes.map((k: any) => k.numero);

  const semana = quadro(db, "semana", AGORA);
  const intervalo = quadro(db, "intervalo" as any, AGORA, INTERVALO as any);
  expect(numeros(semana, "concluida")).toEqual([1]);
  expect(numeros(intervalo, "concluida")).toEqual([]);
  for (const id of ["planejada", "andamento", "esperando", "erro"]) expect(numeros(intervalo, id), id).toEqual(numeros(semana, id));
});
