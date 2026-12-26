// F330: quantas vagas há, desde quando cada uma está livre e o motivo que a fila escreveu no registro dela. Tudo inventado.
// O painel só lê: o registro da fila é um arquivo de texto que outro programa grava (`OBS_FILA`).
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { quadro } from "../../src/server/quadro";

// 22:00 de 25/12 em São Paulo = 01:00Z de 26/12
const AGORA = new Date("2026-12-25T22:00:00-03:00");
/** Hora de São Paulo de 25/12 como o banco a guarda (ISO em UTC). */
const em = (hora: string) => new Date(`2026-12-25T${hora}-03:00`).toISOString();

let dir = "";
let log = "";
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "obs-fila-"));
  log = join(dir, "vaga-cheia.log");
  for (const nome of ["OBS_AGILE", "FABRICA_DESEMPENHO_DIR", "FABRICA_AGORA_DIR"]) vi.stubEnv(nome, dir);
  vi.stubEnv("OBS_FILA", log);
  // sem a variável vale o padrão, 7
  vi.stubEnv("OBS_VAGAS", undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

const item = (number: number, status: string, over: Record<string, unknown> = {}) => ({
  uid: `u${number}`, number, title: `Loja Aurora ${number}`, description: null, status, bot: "horta", createdAt: em("09:00:00"), updatedAt: em("21:00:00"), dispatches: [], ...over,
});
type Passo = [numero: number, nova: string, hora: string];

/** Banco com as tarefas que o Orca mostra agora e o histórico de mudanças delas. */
function banco(items: unknown[] | null, passos: Passo[] = []): Db {
  const db = openDb(join(dir, "obs.db"));
  if (items) db.raw.prepare("INSERT INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items }));
  if (passos.length) {
    const ins = db.raw.prepare("INSERT INTO mudanca_situacao (item, numero, evento, anterior, nova, em, origem) VALUES (?, ?, ?, ?, ?, ?, 'owner')");
    const ultima = new Map<number, string>();
    passos.forEach(([numero, nova, hora], k) => {
      ins.run(`u${numero}`, numero, `e${k}`, ultima.get(numero) ?? null, nova, em(hora));
      ultima.set(numero, nova);
    });
  }
  return db;
}
const vagas = (db: Db) => (quadro(db, "semana", AGORA) as any).vagas;

// Sete entram das 21:00 às 21:06 (cheio). A 106 sai às 21:10 e volta às 21:12 (não conta: a vaga fechou de novo).
// A 107 sai às 21:20 (7 para 6), a 105 às 21:38 (6 para 5) e a 106 às 21:52 (5 para 4).
const PASSOS: Passo[] = [
  ...[101, 102, 103, 104, 105, 106, 107].map((n, k): Passo => [n, "in_progress", `21:0${k}:00`]),
  [106, "waiting", "21:10:00"],
  [106, "in_progress", "21:12:00"],
  [107, "planned", "21:20:00"],
  [105, "done", "21:38:00"],
  [106, "needs_you", "21:52:00"],
];
// 4 em andamento (101 a 104); a 105, a 106, a 107 (planejada) e a que o Orca já não mostra não ocupam vaga
const ITENS = [
  ...[101, 102, 103, 104].map((n) => item(n, "in_progress")),
  item(105, "done"),
  item(106, "needs_you"),
  item(107, "planned"),
  item(108, "in_progress", { gone: true }),
];
/** Uma linha do registro da fila: `dd/mm hh:mm:ss N em andamento [..]: motivo`, na hora de São Paulo. */
const registro = (hora: string, n: number, motivo: string) => `25/12 ${hora} ${n} em andamento [${Array.from({ length: n }, (_, k) => 101 + k).join(", ")}]: ${motivo}\n`;

describe("VG vagas", () => {
  test("VG-1 (B-4) 7 vagas, as ocupadas, e cada vazia com a hora em que ficou livre, a mais antiga primeiro", () => {
    const v = vagas(banco(ITENS, PASSOS));
    expect(v).toMatchObject({ limite: 7, ocupadas: 4 });
    // 7 - 4 = 3 vazias
    expect(v.vazias.map((x: any) => x.desde)).toEqual([em("21:20:00"), em("21:38:00"), em("21:52:00")]);
  });

  test("VG-2 (B-4) histórico que não bate com o que o Orca mostra não vira hora inventada", () => {
    const v = vagas(banco(ITENS, PASSOS.slice(0, 2)));
    // 7 - 4 = 3 vazias
    expect(v.vazias).toEqual(Array(3).fill({ desde: null, atrasada: false }));
  });

  test("VG-3 (B-4) cheio ou acima do limite não tem vazia; sem Orca não há conta", () => {
    const oito = [101, 102, 103, 104, 105, 106, 107, 108].map((n) => item(n, "in_progress"));
    expect(vagas(banco(oito))).toMatchObject({ limite: 7, ocupadas: 8, vazias: [] });
    rmSync(join(dir, "obs.db"));
    expect(vagas(banco(null))).toBeNull();
  });

  test("VG-8 (B-4) OBS_VAGAS muda o limite e a conta das vazias", () => {
    vi.stubEnv("OBS_VAGAS", "6");
    const v = vagas(banco(ITENS, PASSOS));
    // 6 - 4 = 2 vazias: a contagem cai de 6 para 5 às 21:38 e de 5 para 4 às 21:52
    expect(v).toMatchObject({ limite: 6, ocupadas: 4 });
    expect(v.vazias.map((x: any) => x.desde)).toEqual([em("21:38:00"), em("21:52:00")]);
  });

  test.each(["", "0", "-1", "2.5", "abc"])("VG-9 (B-4) OBS_VAGAS inválida (%j) vale 7", (valor) => {
    vi.stubEnv("OBS_VAGAS", valor);
    expect(vagas(banco(ITENS, PASSOS))).toMatchObject({ limite: 7, ocupadas: 4 });
  });

  test.each([
    ["fila vazia", "fila-vazia"],
    ["memória", "memoria"],
    // o nome do outro projeto não sai do registro
    ["a vaga que falta é a do Loja Aurora", "reservada"],
    ["todas esperam a trilha", "espera-outra"],
    ["abre", "abrindo"],
    ["texto que o painel não conhece", null],
  ])("VG-4 (B-5) o motivo %s vira %s", (escrito, codigo) => {
    writeFileSync(log, registro("21:52:10", 4, escrito));
    const v = vagas(banco(ITENS, PASSOS));
    expect(v.motivo).toBe(codigo);
    expect(v.motivoDesde).toBe(codigo === null ? null : em("21:52:10"));
    expect(JSON.stringify(v)).not.toContain("Loja Aurora");
  });

  test("VG-5 (B-5) vale a última linha de estado; as linhas de abertura e de erro não contam", () => {
    writeFileSync(log, registro("21:40:00", 4, "fila vazia") + registro("21:53:00", 4, "todas esperam a trilha"));
    appendFileSync(log, "25/12 21:53:30 ABRIU a 109, Loja Aurora: ctx_inventado\n25/12 21:54:00 erro: falha inventada\n");
    expect(vagas(banco(ITENS, PASSOS))).toMatchObject({ motivo: "espera-outra", motivoDesde: em("21:53:00") });
  });

  test("VG-6 (B-5) registro de outra contagem, ou registro nenhum, deixa o motivo sem prova", () => {
    // a última linha fala de 5 em andamento e o Orca mostra 4
    writeFileSync(log, registro("21:40:00", 4, "fila vazia") + registro("21:53:00", 5, "todas esperam a trilha"));
    const db = banco(ITENS, PASSOS);
    expect(vagas(db)).toMatchObject({ motivo: null, motivoDesde: null });
    rmSync(log);
    expect(vagas(db)).toMatchObject({ ocupadas: 4, motivo: null, motivoDesde: null });
  });

  test("VG-7 (B-6) atrasada só com a fila dizendo que há o que abrir e a vaga livre há mais de 1 minuto", () => {
    // simulação: a 107 sai às 21:20 (40 min antes das 22:00), a 105 às 21:38 (22 min) e a 106 às 21:59:30 (30 s)
    const passos: Passo[] = [...PASSOS.slice(0, -1), [106, "needs_you", "21:59:30"]];
    writeFileSync(log, registro("21:59:40", 4, "abre"));
    const db = banco(ITENS, passos);
    expect(vagas(db).vazias.map((x: any) => x.atrasada)).toEqual([true, true, false]);
    writeFileSync(log, registro("21:59:40", 4, "todas esperam a trilha"));
    expect(vagas(db).vazias.map((x: any) => x.atrasada)).toEqual([false, false, false]);
  });
});
