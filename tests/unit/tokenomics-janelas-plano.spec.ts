// Folha tokenomics-janelas, plano de execução (B-1): a consulta das janelas de comando em `intervalosDasExecucoes`
// lê o `tool_result` pelo índice `event_ref` (não pelo `event_run`), e o primeiro `tool_result` com o mesmo `ref` decide a janela.
// Dados inventados (Loja Aurora). Nenhum dado real neste arquivo.
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { montaContas } from "../../src/server/tokenomics";
import { tmp } from "./helpers";

const MIN = 60_000;
// 15/12/2026 10:00 em São Paulo (UTC-3); o `agora` fixa o último dia da conta
const T0 = Date.parse("2026-12-15T10:00:00-03:00");
const AGORA = new Date("2026-12-16T12:00:00-03:00");
const ISO = (ms: number): string => new Date(ms).toISOString();

interface Linha {
  tipo: "tool_call" | "tool_result";
  ms: number;
  ref: string;
}

/** Um banco inventado: uma execução com uso no instante T0 e os eventos de comando dados. */
function bancoComComando(linhas: Linha[]): Db {
  const db = openDb(join(tmp(), "obs.db"));
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, project) VALUES (1, 'aurora-1', 'claude-code', 'main', 'loja-aurora')").run();
  db.raw
    .prepare("INSERT INTO usage (source, message_id, run_id, ts, provider, src_path, src_line, read_at, origins) VALUES ('claude-code', 'msg-1', 1, ?, 'anthropic', 'sessao.jsonl', 1, '2026-12-16T00:00:00Z', '[]')")
    .run(ISO(T0));
  const evento = db.raw.prepare("INSERT INTO event (run_id, ts, type, name, ref, src_path, src_line, read_at, key) VALUES (1, ?, ?, 'Bash', ?, 'sessao.jsonl', ?, '2026-12-16T00:00:00Z', ?)");
  linhas.forEach((l, i) => evento.run(ISO(l.ms), l.tipo, l.ref, i + 2, `ev-${i}`));
  return db;
}

/** Os minutos de agente na hora 10 de 15/12 (São Paulo), somados entre as factories. */
function minutosNaHora10(db: Db): number {
  const contas = montaContas(db, AGORA);
  return Object.values(contas.horasDoDia).reduce((soma, dias) => soma + (dias["2026-12-15"]?.[10] ?? 0), 0);
}

describe("tokenomics-janelas: plano da consulta e primeiro resultado (B-1)", () => {
  const antes = { desempenho: process.env.FABRICA_DESEMPENHO_DIR, factories: process.env.OBS_FACTORIES };
  beforeAll(() => {
    // sem ler o registro privado da Factory nem o de estimativas do dono
    process.env.FABRICA_DESEMPENHO_DIR = tmp();
    process.env.OBS_FACTORIES = join(tmp(), "sem-factories.yaml");
  });
  afterAll(() => {
    for (const [chave, valor] of [["FABRICA_DESEMPENHO_DIR", antes.desempenho], ["OBS_FACTORIES", antes.factories]] as const) {
      if (valor === undefined) delete process.env[chave];
      else process.env[chave] = valor;
    }
  });

  test("TK-P1 o SQL com tool_result usa o índice event_ref no lado tr (não event_run)", () => {
    const db = bancoComComando([
      { tipo: "tool_call", ms: T0, ref: "r-1" },
      { tipo: "tool_result", ms: T0 + 1 * MIN, ref: "r-1" },
    ]);
    const capturadas: string[] = [];
    const original = db.raw.prepare.bind(db.raw);
    const espiao = vi.spyOn(db.raw, "prepare").mockImplementation((sql: string) => {
      if (sql.includes("tool_result")) capturadas.push(sql);
      return original(sql);
    });
    montaContas(db, AGORA);
    espiao.mockRestore();

    const janelas = capturadas.find((sql) => sql.includes("tool_call"));
    expect(janelas, "a consulta das janelas de comando não foi preparada").toBeDefined();
    const plano = (db.raw.prepare(`EXPLAIN QUERY PLAN ${janelas}`).all(JSON.stringify([1])) as { detail: string }[]).map((r) => r.detail);
    // lado tr: a busca pelo ref (event_ref); event_run aqui é o plano quadrático de > 40 s no banco grande
    expect(plano.some((d) => /SEARCH tr USING (COVERING )?INDEX event_ref\b/.test(d)), plano.join(" | ")).toBe(true);
    db.raw.close();
  });

  test("TK-P2 o primeiro tool_result (1 min) decide a janela: o segundo, de 30 min, não vira janela", () => {
    // comando com resultado em 1 min e outro com o mesmo ref em 30 min: a janela é de 1 min, curta, e não conta
    // a pausa de 29 min. Com o segundo resultado, a janela de 30 min contaria: 30 minutos na hora 10.
    const db = bancoComComando([
      { tipo: "tool_call", ms: T0, ref: "r-1" },
      { tipo: "tool_result", ms: T0 + 1 * MIN, ref: "r-1" },
      { tipo: "tool_result", ms: T0 + 30 * MIN, ref: "r-1" },
    ]);
    // conta: 1 min de trabalho (T0 a T0+1 min) e nada depois; soma na hora 10 = 1
    expect(minutosNaHora10(db)).toBe(1);
    db.raw.close();
  });
});
