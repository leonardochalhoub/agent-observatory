// O quadro e a lista de Tarefas leem a ordem e a Revisão do arquivo do painel. Dados inventados (tarefas 101 a 103); relógio fixo.
// A cena é montada como em quadro.spec.ts: o Orca de mentira lista as tarefas, e o arquivo do painel vai na pasta de OBS_AGILE.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { quadro } from "../../src/server/quadro";
import { tarefasComTotais } from "../../src/server/tarefas";
import { orcaStub } from "./tarefas-fixture";
import { config, ingest, tmp } from "./helpers";

const AGORA = new Date("2026-12-22T19:00:00-03:00"); // terça-feira, 19h em São Paulo
const em = (dia: number, hora: string) => Date.parse(`2026-12-${String(dia).padStart(2, "0")}T${hora}:00-03:00`);
const item = (number: number, status: string, over: Record<string, unknown> = {}) => ({
  uid: `u${number}`, number, title: `Loja Aurora ${number}`, description: null, status, links: [], createdAt: em(12, "11:00"), updatedAt: em(22, "10:00"), closedAt: null, question: null, wait: null, ...over,
});

let dir = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "obs-quadro-ordem-"));
  vi.stubEnv("OBS_AGILE", dir);
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

async function cena(items: unknown[]) {
  const pasta = tmp();
  const metade = Math.ceil(items.length / 2);
  const pages = { "bot-a": { "": { items: items.slice(0, metade) } }, "bot-b": { "": { items: items.slice(metade) } } };
  const { db } = await ingest(config(pasta, { orca_bin: orcaStub(pasta, "orca", pages) }));
  return db;
}

/** Uma linha de ordem ou de tag no arquivo do painel, com a hora dada (23:10Z = 20:10 em São Paulo). */
const linha = (o: object) => JSON.stringify({ v: 1, id: crypto.randomUUID(), quem: "dono", ...o }) + "\n";
const arquivo = () => join(dir, "painel.jsonl");

const TRES = [item(101, "planned"), item(102, "planned"), item(103, "planned")];
const planejada = (q: any) => q.colunas.find((c: any) => c.id === "planejada");

test("Q-1 (B-10) tarefa em Revisão sai dos cartões e do total da coluna, e a coluna diz quantas há em Revisão", async () => {
  const db = await cena(TRES);
  writeFileSync(arquivo(), linha({ em: "2026-12-23T23:10:00.000Z", tipo: "tag", tarefa: 101, tag: "revisao", posta: true }));
  const q = quadro(db, "semana", AGORA);
  const col = planejada(q);
  expect(col.cartoes.map((k: any) => k.numero).sort()).toEqual([102, 103]);
  expect(col.total).toBe(2);
  expect(col.revisao).toBe(1);
  expect(q.ordem).toEqual({ versao: 1, lista: [] });
});

test("Q-2 (B-11) a ordem guardada manda nos cartões; quem volta da Revisão cai no lugar que tinha", async () => {
  const db = await cena(TRES);
  // 20:05 de 23/12 em São Paulo = 23:05Z: a lista põe 103 e 101 na frente
  writeFileSync(arquivo(), linha({ em: "2026-12-23T23:05:00.000Z", tipo: "ordem", moveu: 101, lista: [103, 101] }));
  expect(planejada(quadro(db, "semana", AGORA)).cartoes.map((k: any) => k.numero).slice(0, 2)).toEqual([103, 101]);
  // 20:10 de 23/12 = 23:10Z: 101 vai para a Revisão, e some dos cartões
  writeFileSync(arquivo(), readArquivo() + linha({ em: "2026-12-23T23:10:00.000Z", tipo: "tag", tarefa: 101, tag: "revisao", posta: true }));
  expect(planejada(quadro(db, "semana", AGORA)).cartoes.map((k: any) => k.numero)).toEqual([103, 102]);
  // 20:40 de 23/12 = 23:40Z: volta, e volta para o lugar 2 da ordem
  writeFileSync(arquivo(), readArquivo() + linha({ em: "2026-12-23T23:40:00.000Z", tipo: "tag", tarefa: 101, tag: "revisao", posta: false }));
  expect(planejada(quadro(db, "semana", AGORA)).cartoes.map((k: any) => k.numero)).toEqual([103, 101, 102]);
});

test("Q-3 (B-12) a lista de Tarefas traz a hora em que saiu do quadro, ou null", async () => {
  const db = await cena(TRES);
  writeFileSync(arquivo(), linha({ em: "2026-12-23T23:10:00.000Z", tipo: "tag", tarefa: 101, tag: "revisao", posta: true }));
  const tarefas = tarefasComTotais(db) as any[];
  expect(tarefas.find((t) => t.numero === 101)?.revisao).toBe("2026-12-23T23:10:00.000Z");
  expect(tarefas.find((t) => t.numero === 102)?.revisao).toBeNull();
});

test("Q-4 (legado) sem arquivo, a ordem é vazia, a versão é 0, nenhuma coluna tem Revisão, e todos os cartões seguem", async () => {
  const db = await cena(TRES);
  const q = quadro(db, "semana", AGORA);
  expect(q.ordem).toEqual({ versao: 0, lista: [] });
  expect(q.colunas.every((c: any) => c.revisao === 0)).toBe(true);
  expect(planejada(q).cartoes.map((k: any) => k.numero).sort()).toEqual([101, 102, 103]);
});

/** O que o arquivo já tem (vazio se ainda não existe), para somar uma linha nova. */
const readArquivo = (): string => (existsSync(arquivo()) ? readFileSync(arquivo(), "utf8") : "");

test("Q-5 (T375-B-1/B-5) chegada automática mantém ordem natural na coluna andamento nunca tocada", async () => {
  const db = await cena([item(101, "planned"), item(102, "planned"),
    item(103, "in_progress", { links: [{ kind: "dispatch", ref: "d103", latest: null, title: "Despacho", state: "working", agent: "claude", host: null, startedAt: em(22, "08:00"), settledAt: null, report: null, reason: null, pr: null }] }),
    item(104, "in_progress", { links: [{ kind: "dispatch", ref: "d104", latest: null, title: "Despacho", state: "working", agent: "claude", host: null, startedAt: em(22, "09:00"), settledAt: null, report: null, reason: null, pr: null }] })]);
  const inicial = quadro(db, "semana", AGORA);
  const naturalPlanejada = planejada(inicial).cartoes.map((k: any) => k.numero);
  const naturalAndamento = inicial.colunas.find((c: any) => c.id === "andamento")!.cartoes.map((k: any) => k.numero);
  const prioritarioPlanejada = naturalPlanejada[naturalPlanejada.length - 1];
  const prioritarioAndamento = naturalAndamento[naturalAndamento.length - 1];
  writeFileSync(arquivo(), linha({ tipo: "ordem", moveu: prioritarioPlanejada, lista: [prioritarioPlanejada, prioritarioAndamento], coluna: "planejada" }));
  const q = quadro(db, "semana", AGORA);
  expect(planejada(q).cartoes.map((k: any) => k.numero)[0]).toBe(prioritarioPlanejada);
  expect(q.colunas.find((c: any) => c.id === "andamento")!.cartoes.map((k: any) => k.numero)).toEqual(naturalAndamento);
});

test("Q-6 (T375-B-5) ação automática restaura ordem natural mesmo após ordem manual legada", async () => {
  const db = await cena(TRES);
  const natural = planejada(quadro(db, "semana", AGORA)).cartoes.map((k: any) => k.numero);
  const manual = [...natural].reverse();
  writeFileSync(arquivo(), linha({ tipo: "ordem", moveu: manual[0], lista: manual }));
  expect(planejada(quadro(db, "semana", AGORA)).cartoes.map((k: any) => k.numero)).toEqual(manual);
  writeFileSync(arquivo(), readArquivo() + linha({ tipo: "ordem", moveu: null, lista: natural.slice(1), coluna: "planejada" }));
  const q = quadro(db, "semana", AGORA);
  expect(planejada(q).cartoes.map((k: any) => k.numero)).toEqual(natural);
  expect(q.ordem.lista).toEqual(natural.slice(1));
});
