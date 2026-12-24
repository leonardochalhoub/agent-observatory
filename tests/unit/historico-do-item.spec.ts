// F58 historico-do-item: o adaptador traz a hora e o estado de cada mudança do item. `orca` de mentira; tudo inventado (Horta).
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { mergeOrca, type OrcaState } from "../../src/server/adapters/orca";
import { openDb } from "../../src/server/db";
import { ingestAll, leituraLeveDoOrca } from "../../src/server/ingest";
import { config, tmp } from "./helpers";

const T0 = Date.UTC(2026, 11, 20, 12);
const ms = (min: number) => T0 + min * 60_000;
const iso = (min: number) => new Date(ms(min)).toISOString();

const item = (number: number, atualizado = number, comDespacho = true) => ({
  uid: `u${number}`, number, title: `Horta ${number}`, description: null, status: "in_progress", createdAt: ms(0), updatedAt: ms(atualizado), closedAt: null,
  links: comDespacho ? [{ kind: "dispatch", ref: `ctx_${number}`, state: "working", startedAt: ms(0) }] : [],
});
const feito = (min: number) => ({ id: `e${min}`, at: ms(min), kind: "made", data: { status: "planned", title: "SEGREDO-titulo" } });
const virou = (min: number, to: string) => ({ id: `e${min}`, at: ms(min), kind: "status", data: { from: "x", to, note: "SEGREDO-nota" } });
const fala = (min: number) => ({ id: `e${min}`, at: ms(min), kind: "commented", data: { text: "SEGREDO-fala" } });
const SIMPLES = [[feito(0), virou(1, "in_progress")]];

interface Mundo {
  itens: ReturnType<typeof item>[];
  /** número → páginas de eventos (sem isso, SIMPLES) */
  paginas?: Record<number, unknown[][]>;
  falha?: "erro" | "recusa" | "sem-eventos" | "vazia" | "cursor-repetido";
  /** demora de cada `show`, em ms */
  demora?: number;
}

function cena(inicial: Mundo) {
  const dir = tmp();
  const [mundo, registro, bin] = ["mundo.json", "pedidos.log", "orca"].map((n) => join(dir, n)) as [string, string, string];
  let atual = inicial;
  const muda = (m: Partial<Mundo>) => writeFileSync(mundo, JSON.stringify((atual = { ...atual, ...m })));
  muda({});
  writeFileSync(registro, "");
  writeFileSync(
    bin,
    `#!/usr/bin/env node
const fs = require("node:fs");
const a = process.argv.slice(2);
const m = JSON.parse(fs.readFileSync(${JSON.stringify(mundo)}, "utf8"));
const log = (t) => fs.appendFileSync(${JSON.stringify(registro)}, t + "\\n");
const diz = (result, ok = true) => console.log(JSON.stringify({ ok, result }));
if (a[0] === "worktree") diz({ worktrees: [] });
else if (a[1] === "list") diz({ bots: [{ name: "bot-a" }] });
else if (a[1] === "chats") diz({ chats: [] });
else if (a[2] === "list") diz({ items: m.itens });
else if (a[2] === "show") {
  const after = a.includes("--after") ? a[a.indexOf("--after") + 1] : "p0";
  log("show " + a[3] + " " + after);
  setTimeout(() => {
    log("fim " + a[3]);
    if (m.falha === "erro") process.exit(1);
    const paginas = m.paginas?.[a[3]] ?? ${JSON.stringify(SIMPLES)};
    const n = Number(after.slice(1));
    const proxima = m.falha === "cursor-repetido" ? "p0" : n + 1 < paginas.length ? "p" + (n + 1) : undefined;
    diz(m.falha === "sem-eventos" ? {} : { events: m.falha === "vazia" ? [] : paginas[n], nextCursor: proxima }, m.falha !== "recusa");
  }, m.demora ?? 0);
} else diz({});
`,
  );
  chmodSync(bin, 0o755);
  const cfg = loadConfig(config(dir, { orca_bin: bin }));
  const db = openDb(join(dir, "obs.db"));
  const cru = () => (db.raw.prepare("SELECT value FROM meta WHERE key = 'orca'").get() as { value: string }).value;
  const log = () => readFileSync(registro, "utf8").split("\n").filter(Boolean);
  return {
    muda, cru, log,
    le: () => ingestAll(db, cfg),
    leve: () => leituraLeveDoOrca(db, bin, ms(10)),
    guardado: (n: number) => (JSON.parse(cru()).items as any[]).find((i) => i.number === n),
    /** os `show` pedidos desde a última chamada */
    shows: (() => {
      let visto = 0;
      return () => {
        const todos = log().filter((l) => l.startsWith("show "));
        const novos = todos.slice(visto).map((l) => l.slice(5));
        visto = todos.length;
        return novos;
      };
    })(),
  };
}

/** o primeiro par de um item é o da criação (`made`) só quando o estado é "planned" */
const h = (...pares: [number, string][]) => pares.map(([min, para]) => ({ tipo: para === "planned" ? "made" : "status", em: iso(min), para }));
const BASE = h([0, "planned"], [1, "in_progress"]);

describe("histórico do item", () => {
  test("H-1 guarda só tipo, hora e estado, de todas as páginas, com o estado de criação; nunca o texto", async () => {
    const c = cena({ itens: [item(7, 40)], paginas: { 7: [[feito(0), virou(1, "in_progress"), fala(2)], [virou(10, "needs_you"), virou(30, "in_progress"), virou(40, "waiting")]] } });
    await c.le();
    expect(c.guardado(7)).toMatchObject({ historico: h([0, "planned"], [1, "in_progress"], [10, "needs_you"], [30, "in_progress"], [40, "waiting"]), historicoDe: iso(40) });
    expect(c.shows()).toEqual(["7 p0", "7 p1"]);
    expect(c.cru()).not.toContain("SEGREDO");
  });

  test("H-2 só item com despacho", async () => {
    const c = cena({ itens: [item(7), item(8, 8, false)] });
    await c.le();
    expect(c.shows()).toEqual(["7 p0"]);
    expect(c.guardado(8)).not.toHaveProperty("historico");
  });

  test("H-3 só relê quando o item mudou", async () => {
    const c = cena({ itens: [item(7, 1)] });
    await c.le();
    await c.le();
    expect(c.shows()).toEqual(["7 p0"]);
    c.muda({ itens: [item(7, 20)], paginas: { 7: [[...SIMPLES[0]!, virou(20, "needs_you")]] } });
    await c.le();
    expect(c.shows()).toEqual(["7 p0"]);
    expect(c.guardado(7).historico).toEqual([...BASE, ...h([20, "needs_you"])]);
  });

  test("H-4 leitura que falhou mantém o anterior e tenta de novo; nunca vira lista vazia", async () => {
    const c = cena({ itens: [item(7, 1)], falha: "erro" });
    await c.le();
    expect(c.shows()).toEqual(["7 p0"]);
    expect(c.guardado(7)).not.toHaveProperty("historico");
    c.muda({ falha: undefined });
    await c.le();
    expect(c.guardado(7).historico).toEqual(BASE);
    for (const falha of ["erro", "recusa", "sem-eventos", "vazia", "cursor-repetido"] as const) {
      c.shows();
      c.muda({ itens: [item(7, 20)], falha });
      await c.le();
      expect(c.shows().length, falha).toBeGreaterThan(0);
      expect(c.guardado(7), falha).toMatchObject({ historico: BASE, historicoDe: iso(1), updatedAt: iso(20) });
    }
  });

  test("H-5 no máximo 20 itens por leitura, os de mudança mais nova primeiro; os outros vêm na seguinte", async () => {
    const c = cena({ itens: Array.from({ length: 25 }, (_, i) => item(i + 1)) });
    const numeros = () => c.shows().map((s) => Number(s.split(" ")[0])).sort((a, b) => a - b);
    await c.le();
    expect(numeros()).toEqual(Array.from({ length: 20 }, (_, i) => i + 6));
    await c.le();
    expect(numeros()).toEqual([1, 2, 3, 4, 5]);
    await c.le();
    expect(numeros()).toEqual([]);
  });

  test("H-6 um de cada vez: nunca dois pedidos de histórico abertos", async () => {
    const c = cena({ itens: Array.from({ length: 5 }, (_, i) => item(i + 1)), demora: 150 });
    await c.le();
    let abertos = 0, pico = 0;
    for (const l of c.log()) pico = Math.max(pico, (abertos += l.startsWith("show ") ? 1 : -1));
    expect(pico).toBe(1);
  });

  test("H-7 quem sumiu do Orca conserva o histórico", async () => {
    const c = cena({ itens: [item(7)] });
    await c.le();
    c.muda({ itens: [] });
    await c.le();
    expect(c.guardado(7)).toMatchObject({ gone: true, historico: BASE });
  });

  test("H-8 a leitura leve conserva o histórico e não pede nenhum", async () => {
    const c = cena({ itens: [item(7, 1)] });
    await c.le();
    c.shows();
    c.muda({ itens: [{ ...item(7, 20), status: "needs_you" }] });
    await c.leve();
    expect(c.guardado(7)).toMatchObject({ status: "needs_you", historico: BASE, historicoDe: iso(1) });
    expect(c.shows()).toEqual([]);
  });

  test("H-10 mergeOrca conserva o histórico de quem é relido sem ele", () => {
    const base = { uid: "u7", number: 7, title: "Horta 7", description: null, status: "done", bot: "bot-a", createdAt: iso(0), updatedAt: iso(1), dispatches: [] };
    const estado = (mais: object) => ({ chats: {}, worktrees: [], items: [{ ...base, ...mais }] }) as OrcaState;
    const junto = mergeOrca(estado({ historico: BASE, historicoDe: iso(1) }), estado({ updatedAt: iso(20) }));
    expect(junto.items![0]).toMatchObject({ updatedAt: iso(20), historico: BASE, historicoDe: iso(1) });
  });

  test("H-9 leve no meio da completa: o histórico lido pela completa não se perde", async () => {
    const c = cena({ itens: [item(7)], falha: "erro" });
    await c.le();
    c.shows();
    c.muda({ falha: undefined, demora: 1500 });
    const completa = c.le();
    await expect.poll(() => c.log().filter((l) => l.startsWith("show ")).length, { timeout: 10_000 }).toBe(2);
    await c.leve();
    await completa;
    expect(c.guardado(7).historico).toEqual(BASE);
  });
});
