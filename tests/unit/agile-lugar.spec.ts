// Folha agile-lugar (SPEC_F84, item B): o servidor diz o lugar de cada história, o estado, o desde, a hora do pedido, a Revisão e a ordem.
// Dados inventados ("Loja Aurora"); relógio fixo. O quadro (`quadro`) é o oráculo: `arvore(db)` tem de dar o mesmo lugar, com a mesma entrada.
// Pastas do teste (OBS_AGILE, FABRICA_AGORA_DIR, FABRICA_DESEMPENHO_DIR) são temporárias: nada toca ~/.local/share/factory.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { arvore, montaArvore, type EntradaAgile } from "../../src/server/agile/arvore";
import { quadro } from "../../src/server/quadro";
import type { Tarefa } from "../../src/server/tarefas";
import { orcaStub } from "./tarefas-fixture";
import { config, ingest, tmp } from "./helpers";

const AGORA = new Date("2026-12-22T19:00:00-03:00"); // terça-feira, 19h em São Paulo (22h em UTC)
const em = (dia: number, hora: string) => Date.parse(`2026-12-${String(dia).padStart(2, "0")}T${hora}:00-03:00`);
const item = (number: number, status: string, over: Record<string, unknown> = {}) => ({
  uid: `u${number}`, number, title: `Loja Aurora ${number}`, description: null, status, links: [], createdAt: em(12, "11:00"), updatedAt: em(22, "10:00"), closedAt: null, question: null, wait: null, ...over,
});
// 101, 102, 103 e 105 planejadas (atualizadas em dias diferentes); 104 cancelada; 106 concluída na semana
const TUDO = [
  item(101, "planned", { updatedAt: em(20, "10:00") }),
  item(102, "planned", { updatedAt: em(21, "10:00") }),
  item(103, "planned", { updatedAt: em(22, "10:00") }),
  item(104, "canceled"),
  item(105, "planned", { updatedAt: em(21, "11:00") }),
  item(106, "done", { closedAt: em(22, "09:30") }),
];

let dir = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "obs-agile-lugar-"));
  vi.stubEnv("OBS_AGILE", dir);
  vi.stubEnv("FABRICA_AGORA_DIR", join(dir, "agora"));
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", join(dir, "desempenho"));
  vi.stubEnv("OBS_NOW", "2026-12-22T22:00:00.000Z"); // o mesmo instante de AGORA, para `arvore(db)`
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

/** Uma linha de ordem ou de tag no arquivo do painel (como em ordem-quadro.spec.ts). */
const linha = (o: object) => JSON.stringify({ v: 1, id: crypto.randomUUID(), quem: "dono", ...o }) + "\n";
const arquivo = () => join(dir, "painel.jsonl");

/** Número da tarefa → posição no cartão da coluna do quadro (1 = a primeira); quem não tem cartão fica de fora. */
const lugaresDoQuadro = (q: any): Map<number, number> => new Map(q.colunas.flatMap((c: any) => c.cartoes.map((k: any, i: number) => [k.numero, i + 1])));
const historia = (r: any, numero: number): any => r.historias.find((h: any) => h.numero === numero);

test("L-1 (B) o lugar de cada história é a posição do cartão no quadro, com a mesma entrada", async () => {
  const db = await cena(TUDO);
  const doQuadro = lugaresDoQuadro(quadro(db, "semana", AGORA));
  const r = arvore(db);
  expect(doQuadro.size, "o quadro tem cartões").toBeGreaterThan(0);
  // conta: o quadro põe 1, 2, 3... em cada coluna; 104 (cancelada) não tem cartão, então o lugar é null
  for (const h of r.historias) expect(h.lugar, `tarefa ${h.numero}`).toBe(doQuadro.get(h.numero) ?? null);
});

test("L-2 (B) cancelada e em Revisão não têm lugar; a Revisão continua na árvore, com revisao = true", async () => {
  const db = await cena(TUDO);
  writeFileSync(arquivo(), linha({ em: "2026-12-23T23:10:00.000Z", tipo: "tag", tarefa: 105, tag: "revisao", posta: true }));
  const r = arvore(db);
  const doQuadro = lugaresDoQuadro(quadro(db, "semana", AGORA));
  // conta: 105 saiu dos cartões, então o quadro não a põe em lugar nenhum; 104 é cancelada (sem coluna)
  expect(doQuadro.has(105)).toBe(false);
  expect(historia(r, 104)).toMatchObject({ coluna: null, lugar: null, revisao: false });
  expect(historia(r, 105)).toMatchObject({ revisao: true, lugar: null });
  // conta: 101 e 103 seguem com o lugar que o quadro lhes dá, sem contar 105 (que saiu dos cartões)
  expect(historia(r, 101)).toMatchObject({ revisao: false, lugar: doQuadro.get(101) });
  expect(historia(r, 103)).toMatchObject({ revisao: false, lugar: doQuadro.get(103) });
});

test("L-3 (B) a ordem do dono manda no lugar, e a árvore devolve a mesma ordem que o quadro", async () => {
  const db = await cena(TUDO);
  // 20:05 de 23/12 em São Paulo = 23:05Z: o dono põe 103 e 101 na frente da coluna
  writeFileSync(arquivo(), linha({ em: "2026-12-23T23:05:00.000Z", tipo: "ordem", moveu: 101, lista: [103, 101] }));
  const q = quadro(db, "semana", AGORA);
  const r = arvore(db);
  expect(r.ordem).toEqual(q.ordem);
  expect(r.ordem.lista).toEqual([103, 101]);
  // conta: a lista põe 103 em 1 e 101 em 2; o resto da coluna vem depois, como no quadro
  expect(historia(r, 103).lugar).toBe(1);
  expect(historia(r, 101).lugar).toBe(2);
});

test("L-4 (B) estado é o do cartão: 'Sem ninguém agora' quando a falha deixou a tarefa sozinha; 'Esperando o teste do GitHub' com a hora da espera", () => {
  const TRABALHANDO = [{ estado: "working", execucoes: [] }];
  const r = montaArvore(entrada({
    tarefas: [
      tarefa(401, { estado: "in_progress", despachos: TRABALHANDO }),
      tarefa(402, { estado: "in_progress", despachos: TRABALHANDO }),
      tarefa(403, { estado: "in_progress", despachos: TRABALHANDO }),
      tarefa(404, { estado: "needs_you" }),
      tarefa(405),
    ],
    emAndamento: new Map([
      [401, { workers: 0, semNinguem: true, github: null }],
      [402, { workers: 0, semNinguem: false, github: Date.parse("2026-12-22T10:00:00-03:00") }],
      [403, { workers: 1, semNinguem: false, github: null }],
    ]),
  }));
  // conta: 401 ninguém trabalha e a falha a deixou sozinha: o código do cartão sem-sinal
  expect(historia(r, 401).estado).toEqual({ codigo: "sem-sinal", texto: "Sem ninguém agora" });
  // conta: 402 espera o teste do GitHub desde 10:00 de São Paulo = 13:00Z; o desde é essa hora
  expect(historia(r, 402).estado).toEqual({ codigo: "andamento", texto: "Esperando o teste do GitHub" });
  expect(historia(r, 402).desde).toBe("2026-12-22T13:00:00.000Z");
  // conta: 403 tem um worker vivo: o cartão diz Em andamento
  expect(historia(r, 403).estado).toEqual({ codigo: "andamento", texto: "Em andamento" });
  // conta: needs_you é Esperando você; planejada é Planejada
  expect(historia(r, 404).estado).toEqual({ codigo: "esperando", texto: "Esperando você" });
  expect(historia(r, 405).estado).toEqual({ codigo: "criado", texto: "Planejada" });
});

test("L-5 (B) pedidaEm é a criação da tarefa (ou null), revisao vem da tag, e a história sem Revisão ganha o lugar pela ordem do Dashboard", () => {
  const r = montaArvore(entrada({
    tarefas: [
      tarefa(501, { criadaEm: "2026-12-01T10:00:00Z", atualizadaEm: "2026-12-21T10:00:00Z" }),
      tarefa(502, { criadaEm: null, atualizadaEm: "2026-12-20T10:00:00Z" }),
      tarefa(503, { revisao: "2026-12-23T23:10:00.000Z" }),
    ],
  }));
  // conta: pedidaEm é t.criadaEm tal qual; 502 não tem criação, então null
  expect(historia(r, 501).pedidaEm).toBe("2026-12-01T10:00:00Z");
  expect(historia(r, 502).pedidaEm).toBeNull();
  // conta: 503 tem a tag Revisão (a hora em que saiu do quadro), então revisao true e sem lugar
  expect(historia(r, 503)).toMatchObject({ revisao: true, lugar: null });
  // conta: 501 foi atualizada em 21/12 e 502 em 20/12; a mais recente vem primeiro: 501 é 1 e 502 é 2
  expect(historia(r, 501)).toMatchObject({ revisao: false, lugar: 1 });
  expect(historia(r, 502)).toMatchObject({ revisao: false, lugar: 2 });
  expect(r.ordem).toEqual({ versao: 0, lista: [] });
});

// --- entradas inventadas para a conta pura (sem banco) ---

const DECL = [{ id: "loja-aurora", nome: "Loja Aurora" }];
const tarefa = (numero: number, over: Record<string, unknown> = {}): Tarefa =>
  ({ numero, titulo: `Loja Aurora ${numero}`, estado: "planned", bot: "bot-a", criadaEm: "2026-12-01T10:00:00Z", atualizadaEm: "2026-12-20T10:00:00Z", terminadaEm: null, pergunta: null, espera: null, despachos: [], execucoes: [], revisao: null, ...over }) as unknown as Tarefa;
function entrada(over: Record<string, unknown> = {}): EntradaAgile {
  return {
    tarefas: [], etapas: new Map(), fatos: [], eventos: [], registro: { epicos: new Map(), historias: new Map(), factories: new Map(), avisos: [] }, declaradas: DECL,
    factoryDe: () => "loja-aurora", agora: AGORA, painel: { versao: 0, lista: [] }, emAndamento: new Map(), ...over,
  } as unknown as EntradaAgile;
}
