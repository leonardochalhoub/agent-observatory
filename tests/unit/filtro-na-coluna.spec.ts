// F63 (filtro-na-coluna): a conta do filtro (anexo B), o texto guardado e os dois campos novos do cartão. Tudo inventado.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { chaveDoFiltro, guardaTexto, leTexto, procura, type Campo } from "../../src/lib/filtro-quadro";
import { norma } from "../../src/lib/operacoes";
import { quadro } from "../../src/server/quadro";
import { orcaStub } from "./tarefas-fixture";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const campos = (numero: number, titulo: string, bot: string, factory: string, pontos: number, custo: string, tempo: string): Campo[] => [
  { id: "numero", texto: `tarefa ${numero}`, visivel: false },
  { id: "titulo", texto: titulo, visivel: true },
  { id: "bot", texto: bot, visivel: true },
  { id: "factory", texto: `factory ${factory}`, visivel: false },
  { id: "pontos", texto: `${pontos} pontos`, visivel: false },
  { id: "custo", texto: custo, visivel: true },
  { id: "tempo", texto: tempo, visivel: true },
];
const CARTOES = {
  A: campos(221, "Baixar a imagem em alta", "Ana", "Agenda", 8, "≈ US$ 22,10", "58 min"),
  B: campos(122, "Rodapé em todas as telas", "Bia", "Padaria", 5, "≈ US$ 12,70", "5 min"),
  C: campos(305, "Cardápio da semana", "Bia", "Agenda", 8, "≈ US$ 3,05", "5 min"),
};
const ficam = (digitado: string) => Object.entries(CARTOES).filter(([, c]) => procura(c, digitado) !== null).map(([n]) => n).join("");

test("F-1: cada linha da tabela do anexo B dá o resultado escrito, sem mudar a ordem", () => {
  const casos: [string, string][] = [
    ["22", "A"], ["rodape", "B"], ["5 pontos", "B"], ["bia cardapio", "C"], ["padaria", "B"],
    ["12,7", "B"], ["05", ""], ["   ", "ABC"], ["(.*", ""], ["agenda", "AC"], ["RODAPÉ", "B"],
  ];
  for (const [digitado, quer] of casos) expect(ficam(digitado), JSON.stringify(digitado)).toBe(quer);
});

test("F-2: o trecho achado vem na posição do texto original, com acento e maiúscula", () => {
  expect(procura(CARTOES.B, "rodape")!.marcas.titulo).toEqual([[0, 6]]);
  expect(procura(CARTOES.C, "apio")!.marcas.titulo).toEqual([[4, 8]]);
  expect(procura(CARTOES.A, "em alta")!.marcas.titulo).toEqual([[13, 15], [16, 18], [19, 23]]);
});

test("F-3: a linha que diz por que ficou só existe quando nenhum dado à vista tem o que se digitou", () => {
  expect(procura(CARTOES.B, "padaria")!.linha).toEqual(["factory"]);
  expect(procura(CARTOES.B, "5 pontos")!.linha).toEqual(["pontos"]);
  expect(procura(CARTOES.A, "22")!.linha, "o custo está à vista").toEqual([]);
  expect(procura(CARTOES.C, "305")!.linha).toEqual(["numero"]);
  expect(procura(CARTOES.A, "  ")).toEqual({ marcas: {}, linha: [] });
});

test("F-4: entrada: 200 letras e um título de 130 não quebram a conta, e a norma é a das operações", () => {
  expect(procura(CARTOES.A, "a".repeat(200))).toBeNull();
  const longo = campos(1, "Árvore ".repeat(19).slice(0, 130), "Ana", "Agenda", 1, "≈ US$ 1,00", "1 min");
  expect(procura(longo, "arvore arvore")).not.toBeNull();
  expect(norma("  Cardápio ")).toBe("cardapio");
});

test("F-5: legado: sem factory nem pontos, os outros dados continuam valendo", () => {
  const sem = CARTOES.A.filter((c) => c.id !== "factory" && c.id !== "pontos");
  expect(procura(sem, "agenda")).toBeNull();
  expect(procura(sem, "baixar")).not.toBeNull();
});

test("F-6: o texto fica guardado por quadro e coluna", () => {
  const guardado = new Map<string, string>();
  vi.stubGlobal("sessionStorage", { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) });
  const chave = chaveDoFiltro("dashboard", "planejada");
  expect(chave).not.toBe(chaveDoFiltro("dashboard", "concluida"));
  expect(chave).not.toBe(chaveDoFiltro("agile", "planejada"));
  expect(leTexto(chave)).toBe("");
  guardaTexto(chave, "rodape");
  expect(leTexto(chave)).toBe("rodape");
  guardaTexto(chave, "");
  expect([leTexto(chave), guardado.size]).toEqual(["", 0]);
});

test("F-7: falha: sem sessionStorage, ler dá vazio e guardar não lança", () => {
  const nega = () => {
    throw new Error("sem armazenamento");
  };
  vi.stubGlobal("sessionStorage", { getItem: nega, setItem: nega, removeItem: nega });
  expect(leTexto("x")).toBe("");
  expect(() => guardaTexto("x", "a")).not.toThrow();
});

test("F-8: cada cartão do quadro traz factory e pontos, ou null; sem dado novo, a factory não é refeita", async () => {
  const AGORA = new Date("2026-12-22T19:00:00-03:00");
  const em = (hora: string) => Date.parse(`2026-12-22T${hora}:00-03:00`);
  const item = (number: number, links: unknown[] = []) => ({ uid: `u${number}`, number, title: `Tarefa ${number}`, description: null, status: "in_progress", links, createdAt: em("08:00"), updatedAt: em("10:00"), closedAt: null, question: null, wait: null });
  const despacho = { kind: "dispatch", ref: "ctx_a10", latest: null, title: "Despacho", state: "working", agent: "claude", host: null, startedAt: em("18:00"), settledAt: null, report: null, reason: null, pr: null };
  const dir = tmp();
  writeFileSync(join(dir, "factories.yaml"), "- { id: agenda, nome: Agenda, resumo: a, repos: [p] }\n");
  const fato = (hora: string, previsto_min: number, pontos: number) => JSON.stringify({ fato: "estimativa", projeto: "p", tarefa: 1, hora: `2026-12-22T${hora}:00Z`, previsto_min, pontos });
  writeFileSync(join(dir, "desempenho.jsonl"), `${fato("10:00", 0, 3)}\n${fato("11:00", 20, 8)}\n`);
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", dir);
  const t = (s: number) => new Date(em("18:00") + s * 1000).toISOString();
  writeLines(join(dir, "claude", "p", "sup1.jsonl"), [
    userRow("sup1", t(0), "You are working inside Orca. You are a dispatched worker.\n... --task-id task_1 --dispatch-id ctx_a10"),
    asstRow("sup1", t(60), "m1", "claude-sonnet-5-5", 5, 5),
  ]);
  const pages = { "bot-a": { "": { items: [item(1, [despacho]), item(2)] } }, "bot-b": { "": { items: [] } } };
  const { db } = await ingest(config(dir, { orca_bin: orcaStub(dir, "orca", pages) }));
  let refeitas = 0;
  const prepara = db.raw.prepare.bind(db.raw);
  db.raw.prepare = ((sql: string) => (/FROM edge ORDER BY rowid/.test(sql) && refeitas++, prepara(sql))) as typeof db.raw.prepare;
  const le = () => new Map(quadro(db, "semana", AGORA).colunas.flatMap((c) => c.cartoes.map((k): [number, [string | null, number | null]] => [k.numero, [k.factory, k.pontos]])));
  const primeira = le();
  expect(primeira.get(1)).toEqual(["Agenda", 8]);
  expect(primeira.get(2)).toEqual([null, null]);
  expect(refeitas).toBe(1);
  expect(le()).toEqual(primeira);
  expect(refeitas, "nada mudou: a segunda leitura não refaz").toBe(1);
});
