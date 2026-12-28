// F58 desempenho-relogio: o relógio de cada tarefa, dividido em faixas. Tudo inventado (Horta, Padaria).
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { relogioPorTarefa, type Relogio } from "../../src/server/relogio";
import { tmp } from "./helpers";

const T0 = Date.UTC(2026, 11, 20, 12);
const ms = (min: number) => T0 + min * 60_000;
const iso = (min: number) => new Date(ms(min)).toISOString();

const despacho = (ref: string, de: number, ate: number | null, latest: string | null = null) => ({
  ref, latest, title: "", state: "completed", startedAt: iso(de), settledAt: ate === null ? null : iso(ate), pr: null,
});
const item = (number: number, dispatches: ReturnType<typeof despacho>[], mais: { status?: string; historico?: { em: string; para: string }[] } = {}) => ({
  uid: `u${number}`, number, title: `Horta ${number}`, description: null, status: "done", bot: "bot-a", createdAt: iso(-300), updatedAt: iso(300), dispatches, ...mais,
});

type Passo = { min: number; type: string; name: string; body: string; ref?: string };
/** um registro qualquer da sessão, em cada minuto */
const r = (...mins: number[]): Passo[] => mins.map((min) => ({ min, type: "message", name: "assistant", body: "ok" }));
let chamada = 0;
function cmd(de: number, ate: number, command: string, saida = "ok", name = "Bash"): Passo[] {
  const ref = `toolu${++chamada}`;
  return [{ min: de, type: "tool_call", name, body: JSON.stringify({ command }), ref }, { min: ate, type: "tool_result", name, body: saida, ref }];
}
/** comando em segundo plano: a resposta volta na hora e o fim chega num aviso que cita a chamada */
function fundo(de: number, ate: number, command: string): Passo[] {
  const passos = cmd(de, de, command, "em segundo plano");
  return [...passos, { min: ate, type: "message", name: "user", body: `<task-notification><tool-use-id>${passos[0]!.ref}</tool-use-id></task-notification>` }];
}

interface Sessao { ctx?: string; role?: string; passos: Passo[] }
function cena(sessoes: Record<string, Sessao>, items?: ReturnType<typeof item>[], arestas: [string, string][] = []) {
  const db = openDb(join(tmp(), "obs.db"));
  if (items) db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items }));
  const id = new Map<string, number>();
  for (const [nome, s] of Object.entries(sessoes)) {
    const n = Number(db.raw.prepare("INSERT INTO run (external_id, source, role) VALUES (?, 'claude-code', ?)").run(nome, s.role ?? null).lastInsertRowid);
    id.set(nome, n);
    const pedido: Passo[] = s.ctx
      ? [{ min: s.passos[0]!.min, type: "message", name: "user", body: `You are working inside Orca. You are a dispatched worker.\n--task-id task_1 --dispatch-id ${s.ctx}` }]
      : [];
    [...pedido, ...s.passos].forEach((p, i) => grava(db, n, p, `${nome}-${i}`));
  }
  for (const [de, para] of arestas) db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'teste', 0, 'fabrica')").run(id.get(de)!, id.get(para)!);
  return db;
}
function grava(db: ReturnType<typeof openDb>, run: number, p: Passo, chave: string) {
  db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, ref, src_path, src_line, read_at, key) VALUES (?, ?, ?, ?, ?, ?, 'x', 1, ?, ?)")
    .run(run, iso(p.min), p.type, p.name, p.body, p.ref ?? null, iso(p.min), chave);
}

const emMin = (t: number) => (t - T0) / 60_000;
const faixas = (x: Relogio) => x.faixas.map((f) => [f.parte, emMin(f.de), emMin(f.ate)]);
const pontas = (x: Relogio) => [emMin(x.inicio), emMin(x.fim)];
const trechos = (l: [number, number][]) => l.map(([a, b]) => [emMin(a), emMin(b)]);
const um = (m: Map<number, Relogio>, n = 7) => m.get(n)!;

describe("relogioPorTarefa", () => {
  test("R-1 as faixas cobrem o relógio e o trabalho em paralelo conta uma vez", () => {
    const db = cena(
      { sup: { ctx: "ctx_a1", passos: r(0, 8, 16, 24, 30) }, w1: { passos: r(5, 12, 20) }, w2: { passos: r(10, 18, 25) } },
      [item(7, [despacho("ctx_a1", 0, 40)])],
      [["sup", "w1"], ["sup", "w2"]],
    );
    const x = um(relogioPorTarefa(db, ms(500)));
    expect(faixas(x)).toEqual([["preparando", 0, 5], ["escrevendo", 5, 25], ["preparando", 25, 30]]);
    expect(x.faixas.reduce((s, f) => s + f.ate - f.de, 0)).toBe(x.fim - x.inicio);
    expect([x.aberta, x.esperaRegistrada]).toEqual([false, false]);
  });

  test("R-2 conferência: comando de fundo vale até o aviso de fim; comando comum só se durar 60 s ou mais", () => {
    const db = cena(
      { sup: { ctx: "ctx_a1", passos: [...r(0), ...fundo(2, 40, "npm test"), ...cmd(42, 42.5, "ls horta"), ...cmd(44, 46, "make horta"), ...r(48)] } },
      [item(7, [despacho("ctx_a1", 0, 50)])],
    );
    expect(faixas(um(relogioPorTarefa(db, ms(500))))).toEqual([["preparando", 0, 2], ["conferindo", 2, 40], ["preparando", 40, 44], ["conferindo", 44, 46], ["preparando", 46, 48]]);
  });

  test("R-3 parada só acima de 10 min sem registro", () => {
    const db = cena({ sup: { ctx: "ctx_a1", passos: r(0, 10, 22) } }, [item(7, [despacho("ctx_a1", 0, 30)])]);
    expect(faixas(um(relogioPorTarefa(db, ms(500))))).toEqual([["preparando", 0, 10], ["parada", 10, 22]]);
  });

  test("R-4 sessão alcançada que começou antes da SUPERVISORA não puxa o início nem conta", () => {
    const db = cena({ sup: { ctx: "ctx_a1", passos: r(0, 5) }, velha: { passos: r(-120, 1, 4) } }, [item(7, [despacho("ctx_a1", -200, 30)])], [["sup", "velha"]]);
    const x = um(relogioPorTarefa(db, ms(500)));
    expect(pontas(x)).toEqual([0, 5]);
    expect(faixas(x)).toEqual([["preparando", 0, 5]]);
  });

  test("R-5 sessão de duas tarefas: cada uma só conta dentro da janela do seu despacho", () => {
    const db = cena(
      { sup: { ctx: "ctx_a1", passos: r(-30, 0, 10, 20, 40, 60, 70, 80, 100) } },
      [item(7, [despacho("ctx_a1", 0, 20)]), item(8, [despacho("ctx_b2", 60, 80, "ctx_a1")])],
    );
    const m = relogioPorTarefa(db, ms(500));
    expect(pontas(um(m, 7))).toEqual([0, 20]);
    expect(pontas(um(m, 8))).toEqual([60, 80]);
  });

  test("R-6 entre dois despachos da mesma tarefa, o que a sessão fez não conta", () => {
    const db = cena({ sup: { ctx: "ctx_a1", passos: [...r(0, 10), ...cmd(30, 35, "npm test"), ...r(60, 70)] } }, [item(7, [despacho("ctx_a1", 0, 10), despacho("ctx_b2", 60, 70, "ctx_a1")])]);
    expect(faixas(um(relogioPorTarefa(db, ms(500))))).toEqual([["preparando", 0, 10], ["parada", 10, 60], ["preparando", 60, 70]]);
  });

  test("R-7 dois itens no mesmo despacho: só o mais novo; no empate, o número maior", () => {
    const db = cena({ sup: { ctx: "ctx_a1", passos: r(0, 5) } }, [item(12, [despacho("ctx_a1", 0, 10)]), item(11, [despacho("ctx_a1", 0, 10)])]);
    expect([...relogioPorTarefa(db, ms(500)).keys()]).toEqual([12]);
  });

  test("R-8 tarefa aberta vai até agora; item fechado com despacho sem fim acaba no último registro", () => {
    const cenaDe = (status: string) => cena({ sup: { ctx: "ctx_a1", passos: r(0, 5) } }, [item(7, [despacho("ctx_a1", 0, null)], { status })]);
    const aberta = um(relogioPorTarefa(cenaDe("in_progress"), ms(60)));
    expect([aberta.aberta, ...pontas(aberta)]).toEqual([true, 0, 60]);
    expect(faixas(aberta)).toEqual([["preparando", 0, 5], ["parada", 5, 60]]);
    const fechada = um(relogioPorTarefa(cenaDe("done"), ms(60)));
    expect([fechada.aberta, ...pontas(fechada)]).toEqual([false, 0, 5]);
  });

  test("R-9 esperando vem do histórico do item; sem histórico não é medido", () => {
    const sessoes = { sup: { ctx: "ctx_a1", passos: r(0, 5, 35, 36) } };
    const historico = [{ em: iso(5), para: "needs_you" }, { em: iso(35), para: "in_progress" }];
    const com = um(relogioPorTarefa(cena(sessoes, [item(7, [despacho("ctx_a1", 0, 40)], { historico })]), ms(500)));
    expect(com.esperaRegistrada).toBe(true);
    expect(faixas(com)).toEqual([["preparando", 0, 5], ["esperando", 5, 35], ["preparando", 35, 36]]);
    const sem = um(relogioPorTarefa(cena(sessoes, [item(7, [despacho("ctx_a1", 0, 40)])]), ms(500)));
    expect(sem.esperaRegistrada).toBe(false);
    expect(faixas(sem)).toEqual([["preparando", 0, 5], ["parada", 5, 35], ["preparando", 35, 36]]);
  });

  test("R-10 item em waiting com comando de fundo aberto não está conferindo", () => {
    const historico = [{ em: iso(2), para: "waiting" }, { em: iso(38), para: "in_progress" }];
    const db = cena({ sup: { ctx: "ctx_a1", passos: [...r(0), ...fundo(1, 40, "npm test"), ...r(41)] } }, [item(7, [despacho("ctx_a1", 0, 50)], { historico })]);
    expect(faixas(um(relogioPorTarefa(db, ms(500))))).toEqual([["preparando", 0, 1], ["conferindo", 1, 2], ["parada", 2, 38], ["conferindo", 38, 40], ["preparando", 40, 41]]);
  });

  test("R-11 vaga, juiz e conferência repetida só sem mudança no meio", () => {
    const db = cena(
      {
        sup: {
          ctx: "ctx_a1",
          passos: [...r(0), ...cmd(1, 3, "npm test"), ...cmd(5, 7, "npm test"), ...cmd(8, 8, "src/horta.ts", "ok", "Edit"), ...cmd(9, 11, "npm test"), ...cmd(12, 14, "python vaga.py", "ESPERANDO VAGA"), ...r(20)],
        },
        juiz: { role: "judge", passos: r(15, 18) },
      },
      [item(7, [despacho("ctx_a1", 0, 30)])],
      [["sup", "juiz"]],
    );
    const x = um(relogioPorTarefa(db, ms(500)));
    expect(trechos(x.repetidas)).toEqual([[5, 7]]);
    expect(trechos(x.vaga)).toEqual([[12, 14]]);
    expect(trechos(x.juizes)).toEqual([[15, 18]]);
    expect(faixas(x)).toContainEqual(["conferindo", 15, 18]);
  });

  test("R-12 a segunda chamada vê o registro novo e um banco não empresta a memória de outro", () => {
    const um7 = [item(7, [despacho("ctx_a1", 0, 30)])];
    const db = cena({ sup: { ctx: "ctx_a1", passos: r(0, 5) } }, um7);
    expect(pontas(um(relogioPorTarefa(db, ms(500))))).toEqual([0, 5]);
    grava(db, 1, r(9)[0]!, "novo");
    expect(pontas(um(relogioPorTarefa(db, ms(500))))).toEqual([0, 9]);
    const outro = cena({ sup: { ctx: "ctx_a1", passos: r(0, 7) } }, um7);
    expect(pontas(um(relogioPorTarefa(outro, ms(500))))).toEqual([0, 7]);
  });

  test("R-13 sem sessão ou sem registro a tarefa não aparece; sem Orca, nada", () => {
    const db = cena({ sup: { ctx: "ctx_a1", passos: r(0, 5) } }, [item(7, [despacho("ctx_a1", 0, 30)]), item(8, [despacho("ctx_b2", 0, 30)]), item(9, [despacho("ctx_c3", 100, 200, "ctx_a1")])]);
    expect([...relogioPorTarefa(db, ms(500)).keys()]).toEqual([7]);
    expect(relogioPorTarefa(cena({}), ms(500)).size).toBe(0);
  });
});

// relogio-ate-concluir: a estimativa feita antes diz de onde o relógio conta
describe("relogioPorTarefa: desde a estimativa", () => {
  const roda = (despachos: ReturnType<typeof despacho>[], sessoes: Record<string, Sessao>, comeco?: number) =>
    um(relogioPorTarefa(cena(sessoes, [item(7, despachos)]), ms(5000), comeco === undefined ? undefined : new Map([[7, ms(comeco)]])));

  test("F-5 o despacho encerrado antes dela fica de fora e o relógio começa nela", () => {
    const despachos = [despacho("ctx_a1", 0, 1), despacho("ctx_b2", 3012, 3013)];
    const sessoes = { velha: { ctx: "ctx_a1", passos: r(0, 1) }, nova: { ctx: "ctx_b2", passos: r(3012, 3013) } };
    expect(pontas(roda(despachos, sessoes))).toEqual([0, 3013]);
    const x = roda(despachos, sessoes, 3000);
    expect(pontas(x)).toEqual([3000, 3013]);
    expect(faixas(x)).toEqual([["parada", 3000, 3012], ["preparando", 3012, 3013]]);
  });

  test("F-6 despacho já aberto conta do começo dele; se nenhum chega até ela, como hoje", () => {
    const despachos = [despacho("ctx_a1", 0, 10), despacho("ctx_b2", 100, 140)];
    const sessoes = { velha: { ctx: "ctx_a1", passos: r(0, 8) }, nova: { ctx: "ctx_b2", passos: r(100, 108, 116, 124, 132, 140) } };
    expect(pontas(roda(despachos, sessoes, 120))).toEqual([100, 140]);
    expect(pontas(roda(despachos, sessoes, 10))).toEqual([0, 140]);
    expect(pontas(roda(despachos, sessoes, 300))).toEqual([0, 140]);
    // o despacho que chega até ela ainda não tem sessão: a tarefa não some
    expect(pontas(roda([...despachos, despacho("ctx_c3", 310, null)], sessoes, 300))).toEqual([0, 140]);
  });
});

// relogio-ate-concluir: o relógio de uma tarefa terminada vai até a conclusão
describe("relogioPorTarefa: até a conclusão", () => {
  type Mudou = [min: number, para: string];
  const historico = (...m: Mudou[]) => m.map(([min, para]) => ({ em: iso(min), para }));
  const sup = { sup: { ctx: "ctx_a1", passos: r(0, 8, 16, 24, 30) } };
  const roda = (status: string, hist?: { em: string; para: string }[], sessoes: Record<string, Sessao> = sup, arestas: [string, string][] = []) =>
    um(relogioPorTarefa(cena(sessoes, [item(7, [despacho("ctx_a1", 0, 30)], { status, ...(hist ? { historico: hist } : {}) })], arestas), ms(500)));

  test("F-1 terminada (done ou canceled) vai até a última mudança para esse estado", () => {
    for (const fim of ["done", "canceled"]) {
      const x = roda(fim, historico([0, "in_progress"], [200, fim]));
      expect(pontas(x), fim).toEqual([0, 200]);
      expect(faixas(x), fim).toEqual([["preparando", 0, 30], ["parada", 30, 200]]);
    }
  });

  test("F-2 no trecho acrescentado, a espera pelo dono é esperando e a pausa é parada", () => {
    const x = roda("done", historico([0, "in_progress"], [50, "needs_you"], [80, "in_progress"], [90, "waiting"], [200, "done"]));
    expect(faixas(x)).toEqual([["preparando", 0, 30], ["parada", 30, 50], ["esperando", 50, 80], ["parada", 80, 200]]);
    expect(faixas(roda("done", historico([0, "in_progress"], [38, "done"])))).toEqual([["preparando", 0, 38]]);
  });

  test("F-3 reaberta usa a última conclusão; sem prova de conclusão depois, fica como era", () => {
    expect(pontas(roda("done", historico([40, "done"], [120, "in_progress"], [300, "done"])))).toEqual([0, 300]);
    expect(pontas(roda("done"))).toEqual([0, 30]);
    expect(pontas(roda("done", historico([0, "in_progress"], [20, "done"])))).toEqual([0, 30]);
    expect(pontas(roda("done", [{ em: "ontem", para: "done" }]))).toEqual([0, 30]);
    expect(pontas(roda("in_progress", historico([100, "done"], [120, "in_progress"])))).toEqual([0, 30]);
    // histórico lido antes de concluir: a conclusão ainda não está lá
    expect(pontas(roda("done", historico([0, "in_progress"], [100, "canceled"])))).toEqual([0, 30]);
  });

  test("F-4 vaga, juízes e repetidas não mudam, e as faixas somam o relógio", () => {
    const sessoes = {
      sup: { ctx: "ctx_a1", passos: [...r(0), ...cmd(2, 5, "npm test"), ...cmd(8, 9, "npm test", "ESPERANDO VAGA"), ...cmd(25, 45, "npm test")] },
      juiz: { role: "judge", passos: r(10, 15) },
    };
    const arestas: [string, string][] = [["sup", "juiz"]];
    const antes = roda("done", undefined, sessoes, arestas);
    const x = roda("done", historico([0, "in_progress"], [200, "done"]), sessoes, arestas);
    expect(pontas(x)).toEqual([0, 200]);
    expect([x.vaga, x.juizes, x.repetidas]).toEqual([antes.vaga, antes.juizes, antes.repetidas]);
    expect(x.faixas.reduce((s, f) => s + f.ate - f.de, 0)).toBe(x.fim - x.inicio);
  });
});
