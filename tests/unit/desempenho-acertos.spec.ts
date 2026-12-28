// F58 desempenho-acertos: a causa principal (função pura), a rota com o começo de antes e os números que não mudam. Tudo inventado (Horta, Padaria).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { causaPrincipal } from "../../src/lib/desempenho";
import { desempenho } from "../../src/server/desempenho";
import type { Linha } from "../../src/server/desempenho";
import { openDb } from "../../src/server/db";
import { tmp } from "./helpers";

afterEach(() => void vi.unstubAllEnvs());

const T0 = Date.UTC(2026, 11, 22, 12);
const em = (min: number, base = T0) => base + min * 60_000;
const iso = (min: number, base = T0) => new Date(em(min, base)).toISOString();
const fato = (nome: string, tarefa: number, mais: Record<string, unknown> = {}, min = -60) => ({ fato: nome, projeto: "horta", tarefa, hora: iso(min), ...mais });
const estimativa = (tarefa: number, previsto: number, mais: Record<string, unknown> = {}, min = -60) =>
  fato("estimativa", tarefa, { quando: "antes", pontos: 3, previsto_min: previsto, teto_min: previsto * 2, parecidas: [], razao: "Horta pequena", ...mais }, min);
const linha = (r: ReturnType<typeof desempenho>, n: number): Linha => r.tarefas.find((t) => t.tarefa === n)!;
const causa = (nome: Linha["causas"][number]["causa"], minutos: number): Linha["causas"][number] => ({ causa: nome, minutos, de: null, ate: null, origem: "anotada" });

/** Banco de mentira: cada tarefa tem despachos em 0→2 e 100→102; `historico` vai ao item como vem do Orca. */
function mundo(itens: { numero: number; historico?: { em: string; para: string }[]; fatos: Record<string, unknown>[] }[]) {
  const dir = tmp();
  const db = openDb(join(dir, "obs.db"));
  const despachos = (n: number) => [0, 100].map((de) => ({ ref: `ctx_${n}a${de}`, latest: null, title: "", state: "completed", startedAt: iso(de), settledAt: iso(de + 2), pr: null }));
  const orca = itens.map(({ numero, historico }) => ({
    uid: `u${numero}`, number: numero, title: `Horta ${numero}`, description: null, status: "done", bot: "bot-a", createdAt: iso(0), updatedAt: iso(102),
    dispatches: despachos(numero),
    ...(historico === undefined ? {} : { historico }),
  }));
  db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ chats: {}, worktrees: [], items: orca }));
  const grava = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, 'message', ?, ?, 'x', 1, ?, ?)");
  for (const { ref, startedAt } of orca.flatMap((i) => i.dispatches)) {
    const run = Number(db.raw.prepare("INSERT INTO run (external_id, source) VALUES (?, 'claude-code')").run(ref).lastInsertRowid);
    const pedido = `You are working inside Orca. You are a dispatched worker.\n--task-id task_1 --dispatch-id ${ref}`;
    [["user", pedido], ["assistant", "ok"]].forEach(([nome, corpo], i) => grava.run(run, new Date(Date.parse(startedAt) + i * 60_000).toISOString(), nome, corpo, startedAt, `${ref}-${i}`));
  }
  writeFileSync(join(dir, "desempenho.jsonl"), itens.flatMap((i) => i.fatos).map((f) => JSON.stringify(f)).join("\n"));
  writeFileSync(join(dir, "factories.yaml"), "[]\n");
  vi.stubEnv("OBS_FACTORIES", join(dir, "factories.yaml"));
  vi.stubEnv("FABRICA_DESEMPENHO_DIR", dir);
  return desempenho(db, { periodo: "mes", factory: null }, new Date(em(500)));
}

describe("causaPrincipal (DA-1)", () => {
  test("as três tarefas do pedido: a causa maior, o resto maior que a causa e nenhuma causa", () => {
    // Horta 1: vaga de 40 e 10 sem explicação; Horta 2: juiz de 10 e 35 sem explicação; Horta 3: nada
    expect(causaPrincipal({ causas: [causa("vaga", 40)], semExplicacaoMin: 10 })).toEqual({ causa: "vaga", minutos: 40 });
    expect(causaPrincipal({ causas: [causa("juiz", 10)], semExplicacaoMin: 35 })).toEqual({ causa: null, minutos: 35 });
    expect(causaPrincipal({ causas: [], semExplicacaoMin: 40 })).toEqual({ causa: null, minutos: 40 });
  });

  test("a de mais minutos vence; empate fica a causa; sem causa e sem minutos é null", () => {
    expect(causaPrincipal({ causas: [causa("juiz", 10), causa("vaga", 30)], semExplicacaoMin: 0 })).toEqual({ causa: "vaga", minutos: 30 });
    expect(causaPrincipal({ causas: [causa("juiz", 20)], semExplicacaoMin: 20 })).toEqual({ causa: "juiz", minutos: 20 });
    expect(causaPrincipal({ causas: [], semExplicacaoMin: 0 })).toBeNull();
  });
});

describe("retomada (DA-2)", () => {
  test("estimada antes com 277 min de história: vale o primeiro in_progress, não o que vem depois", () => {
    const historico = [
      { em: iso(-300), para: "planned" },
      { em: iso(90 - 277), para: "in_progress" },
      { em: iso(-20), para: "waiting" },
      { em: iso(60), para: "in_progress" },
    ];
    const r = mundo([{ numero: 1, historico, fatos: [estimativa(1, 30, {}, 90)] }]);
    expect(linha(r, 1).retomada).toEqual({ desde: iso(90 - 277), minutos: 277 });
  });

  test("15 min exatos tem retomada; 14 min, estimada depois e sem histórico dão null", () => {
    const quinze = [{ em: iso(75), para: "in_progress" }];
    const r = mundo([
      { numero: 2, historico: quinze, fatos: [estimativa(2, 30, {}, 90)] },
      { numero: 3, historico: [{ em: iso(76), para: "in_progress" }], fatos: [estimativa(3, 30, {}, 90)] },
      { numero: 4, historico: [{ em: iso(-187), para: "in_progress" }], fatos: [estimativa(4, 30, { quando: "depois" }, 90)] },
      { numero: 5, fatos: [estimativa(5, 30, {}, 90)] },
    ]);
    expect(linha(r, 2).retomada).toEqual({ desde: iso(75), minutos: 15 });
    expect([3, 4, 5].map((n) => linha(r, n).retomada)).toEqual([null, null, null]);
  });
});

describe("a conta não muda com o histórico (DA-3)", () => {
  test("tempo real, resultado e os quatro números são iguais com e sem o histórico", () => {
    const com = mundo([{ numero: 1, historico: [{ em: iso(90 - 277), para: "in_progress" }], fatos: [estimativa(1, 30, {}, 90)] }]);
    const sem = mundo([{ numero: 1, fatos: [estimativa(1, 30, {}, 90)] }]);
    const parte = (r: typeof com) => {
      const l = linha(r, 1);
      return { inicio: l.inicio, relogioMin: l.relogioMin, realMin: l.realMin, vezes: l.vezes, resultado: l.resultado, causas: l.causas, numeros: r.numeros };
    };
    expect(parte(com)).toEqual(parte(sem));
  });
});
