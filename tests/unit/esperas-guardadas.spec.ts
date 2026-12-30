// Tarefa 414: a análise de esperas guardada em `esperas.jsonl`. Tudo inventado (Loja Aurora), em pasta temporária.
import { appendFileSync, existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CATALOGO } from "../../src/server/catalogo";
import { openDb } from "../../src/server/db";
import { encerradas, leEsperas, varreEsperas, VERSAO_DA_CONTA, type Varredura } from "../../src/server/esperas-guardadas";
import { tmp } from "./helpers";

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 20, 12);
const iso = (min: number) => new Date(T0 + min * MIN).toISOString();
const item = (number: number, mais: Record<string, unknown> = {}) => ({
  uid: `u${number}`, number, title: "Loja Aurora", description: null, status: "done", bot: "bot-a", createdAt: iso(0),
  updatedAt: iso(number), closedAt: iso(number), dispatches: [], historico: [{ em: iso(0), para: "planned" }, { em: iso(number), para: "done" }],
  ...mais,
});
function banco(itens: object[] | null) {
  const db = openDb(join(tmp(), "obs.db"));
  if (itens) poe(db, itens);
  return db;
}
const poe = (db: ReturnType<typeof openDb>, itens: object[]) =>
  db.raw.prepare("INSERT OR REPLACE INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items: itens }));

let dir: string;
beforeEach(() => {
  dir = join(tmp(), "agile");
  vi.stubEnv("OBS_AGILE", dir);
});
afterEach(() => void vi.unstubAllEnvs());

const arquivo = () => join(dir, "esperas.jsonl");
const linhas = () => readFileSync(arquivo(), "utf8").split("\n").filter(Boolean);
/** Antigas (subida depois de todos os fechos) e máquina livre, salvo se o teste disser outra coisa. */
const varre = (db: ReturnType<typeof openDb>, mais: Varredura = {}) =>
  [...varreEsperas(db, { agora: () => T0 + 1000 * MIN, carga: () => 0, subida: T0 + 900 * MIN, ...mais })];

describe("esperas guardadas", () => {
  test("B-1 grava uma linha só com números, horas e listas fechadas, e repetir não duplica", () => {
    const db = banco([item(60)]);
    expect(varre(db)).toEqual([60]);
    expect(varre(db)).toEqual([]);
    expect(linhas()).toHaveLength(1);
    expect(statSync(arquivo()).mode & 0o777).toBe(0o600);
    const l = leEsperas().get(60)!;
    expect([l.v, l.conta, l.fechadaEm, l.totalMs, l.nanoUsd]).toEqual([1, VERSAO_DA_CONTA, iso(60), 60 * MIN, 0]);
    expect(linhas()[0]).not.toContain("Aurora");
  });

  test("B-1 o catálogo tem um texto para cada campo da linha", () => {
    varre(banco([item(60, { historico: [{ em: iso(0), para: "needs_you" }, { em: iso(60), para: "done" }] })]));
    const caminhos = (v: unknown, antes = ""): string[] =>
      Array.isArray(v)
        ? v.flatMap((x) => caminhos(x, `${antes}[]`))
        : v && typeof v === "object"
          ? Object.entries(v).flatMap(([k, x]) => [antes ? `${antes}.${k}` : k, ...caminhos(x, antes ? `${antes}.${k}` : k)])
          : [];
    expect(Object.keys(CATALOGO.arquivos["esperas.jsonl"].tipos.linha).sort()).toEqual([...new Set(caminhos(leEsperas().get(60)))].sort());
  });

  test("B-2 linha cortada, estragada, de conta antiga ou de fechamento anterior é pulada e recalculada", () => {
    const db = banco([item(60)]);
    varre(db);
    const boa = linhas()[0]!;
    appendFileSync(arquivo(), `lixo\n{"v":1}\n${boa.replace(`"conta":${VERSAO_DA_CONTA}`, '"conta":0')}\n{"v":1,"conta`);
    expect(leEsperas().size).toBe(1);
    // reaberta e fechada de novo: a linha velha não vale, e a nova começa em linha própria
    poe(db, [item(60, { closedAt: iso(70) })]);
    expect(varre(db)).toEqual([60]);
    expect(leEsperas().get(60)!.fechadaEm).toBe(iso(70));
    expect(linhas().at(-2)).toBe('{"v":1,"conta');
  });

  test("B-3 antigas da mais nova para a mais antiga, parando quando a carga sobe", () => {
    const db = banco([item(10), item(30), item(20)]);
    let carga = 0;
    const passos = varreEsperas(db, { agora: () => T0 + 1000 * MIN, carga: () => carga, subida: T0 + 900 * MIN });
    expect(passos.next().value).toBe(30);
    expect(passos.next().value).toBe(20);
    carga = 8;
    expect(passos.next().done).toBe(true);
    expect(linhas()).toHaveLength(2);
  });

  test("B-3 fecho novo e tarefa pedida entram mesmo com carga alta", () => {
    const db = banco([item(10), item(30), item(20)]);
    const pedidas = new Set([10]);
    expect(varre(db, { carga: () => 50, subida: T0 + 25 * MIN, pedidas })).toEqual([10, 30]);
    expect(pedidas.size).toBe(0);
  });

  test("B-4 OBS_GRAVAR_ESPERAS=0 não grava nada", () => {
    vi.stubEnv("OBS_GRAVAR_ESPERAS", "0");
    expect(varre(banco([item(60)]))).toEqual([]);
    expect(existsSync(dir)).toBe(false);
  });

  test("aberta, sem closedAt, recém-fechada, sumida e banco sem Orca não gravam", () => {
    expect(varre(banco(null))).toEqual([]);
    const db = banco([item(60, { status: "in_progress" }), item(61, { closedAt: null }), item(999), item(62, { status: "canceled" })]);
    expect([...encerradas(db).keys()]).toEqual([999, 62]);
    expect(varre(db, { pedidas: new Set([5]) })).toEqual([62]);
  });

  test("conta que lança pula a tarefa e a varredura segue", () => {
    const db = banco([item(10), item(30)]);
    const calcula: Varredura["calcula"] = (_db, n) => {
      if (n === 30) throw new Error("estragada");
      return { tarefa: n, aberta: false, inicio: null, fim: null, totalMs: null, intervalos: [], porMotivo: {} as never, causaMaior: null, melhoria: null };
    };
    expect(varre(db, { calcula })).toEqual([10]);
  });
});
