// F15a folha 1b (spans-entrada-saida): entrada e saída literais de cada passo, por papel, com corte de 32 KiB, segredo tirado e fonte. Fixture sintética.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import * as spans from "../../src/server/spans";
import { tmp } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
const KIB32 = 32768;
// a função ainda não existe na base: a falha tem que ser a asserção, não TypeError
interface Msg { role: string; name: string | null; text: string; truncated: boolean; cutAtBytes: number | null; segredos: number; fonte: string }
interface Io { kind: string; input: Msg[]; output: Msg[]; veredito?: unknown; semLigacao?: true }
const spanIo = (db: any, root: number, passo: string): Io | undefined => {
  expect(typeof (spans as any).spanIo, "spanIo exportada").toBe("function");
  return (spans as any).spanIo(db, root, passo);
};

function scene() {
  const db = openDb(join(tmp(), "obs.db"));
  const run = (id: number, source: string, role: string | null) =>
    db.raw.prepare("INSERT INTO run (id, external_id, source, name, role, started_at, ended_at) VALUES (?,?,?,?,?,?,?)").run(id, `r${id}`, source, `agente ${id}`, role, at(0), at(100));
  run(1, "claude-code", null);
  run(2, "codex", null);
  run(4, "claude-code", "judge");
  db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (1,2,'spawn','x',0,'x'), (1,4,'participated','x',0,'x')").run();
  db.raw.prepare("INSERT INTO judgment (run_id, verdict, passes, judge_type, judge_temperature) VALUES (4,'UPHELD',2,'codigo',null)").run();
  let n = 0;
  const event = (id: number, runId: number, type: string, ts: string, name: string | null, ref: string | null, body: string | null, truncated = 0, line = 10) =>
    db.raw.prepare("INSERT INTO event (id, run_id, ts, type, name, ref, body, truncated, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,?,?,?,'t.jsonl',?,'x',?)").run(id, runId, ts, type, name, ref, body, truncated, line + id, String(n++));
  const use = (id: number, runId: number, ts: string, provider: string) =>
    db.raw
      .prepare("INSERT INTO usage (id, source, message_id, run_id, ts, provider, model, input, output, src_path, src_line, read_at, origins) VALUES (?,?,?,?,?,?,'claude-sonnet-5-5',1,1,'t.jsonl',1,'x','{}')")
      .run(id, provider === "codex" ? "codex" : "claude-code", `m${id}`, runId, ts, provider);
  // run 1: contexto, pedido, 1ª chamada (m1), resposta com ferramenta, resultado, 2ª chamada (m2), resposta final
  event(100, 1, "context", at(0), "system", null, "regras do sistema sinteticas");
  event(101, 1, "message", at(1), "user", null, "pedido sintetico <img src=x onerror=alert(1)> fim");
  use(1, 1, at(10), "anthropic");
  event(102, 1, "message", at(11), "thinking", null, "pensamento sintetico");
  event(103, 1, "tool_call", at(12), "Bash", "t1", '{"command":"echo sk-ant-sintetico0000000000"}');
  event(104, 1, "tool_result", at(13), null, "t1", "saida sintetica\n  com recuo");
  event(105, 1, "message", at(14), "user", null, "x".repeat(KIB32 + 4096));
  use(2, 1, at(20), "anthropic");
  event(106, 1, "message", at(21), "assistant", null, "resposta final sintetica");
  // run 2 (codex): sem ligação possível entre chamada e eventos
  use(3, 2, at(30), "codex");
  event(110, 2, "message", at(29), "user", null, "pedido do codex sintetico");
  // run 4 (juiz): pedido de avaliação e veredito
  event(120, 4, "message", at(91), "user", null, "avalie o trabalho sintetico");
  event(121, 4, "message", at(98), "assistant", null, "VERDICT: UPHELD sintetico");
  return db;
}

describe("spans-io", () => {
  test("SIO-1 chamada de modelo: entrada por papel (contexto, usuário) e saída (pensamento, chamada de ferramenta), com fonte", () => {
    const io = spanIo(scene(), 1, "m1")!;
    expect(io.kind).toBe("modelo");
    expect(io.input.map((m) => [m.role, m.name, m.text, m.fonte])).toEqual([
      ["system", "system", "regras do sistema sinteticas", "t.jsonl:110"],
      ["user", "user", "pedido sintetico <img src=x onerror=alert(1)> fim", "t.jsonl:111"],
    ]);
    expect(io.output.map((m) => [m.role, m.name])).toEqual([
      ["thinking", "thinking"],
      ["tool_call", "Bash"],
    ]);
  });

  test("SIO-2 a injeção de HTML vai como texto, byte a byte", () => {
    const io = spanIo(scene(), 1, "m1")!;
    expect(io.input[1]!.text).toBe("pedido sintetico <img src=x onerror=alert(1)> fim");
  });

  test("SIO-3 ferramenta: a chamada com o segredo tirado e o resultado, com a contagem de segredos", () => {
    const io = spanIo(scene(), 1, "f103")!;
    expect(io.kind).toBe("ferramenta");
    expect(io.input).toEqual([{ role: "tool_call", name: "Bash", text: '{"command":"echo [REDIGIDO:anthropic]"}', truncated: false, cutAtBytes: null, segredos: 1, fonte: "t.jsonl:113" }]);
    expect(io.output).toEqual([{ role: "tool", name: null, text: "saida sintetica\n  com recuo", truncated: false, cutAtBytes: null, segredos: 0, fonte: "t.jsonl:114" }]);
  });

  test("SIO-4 mensagem acima de 32 KiB é cortada em 32768 bytes e marcada", () => {
    const io = spanIo(scene(), 1, "m2")!;
    const big = io.input.find((m) => m.fonte === "t.jsonl:115")!;
    expect(big.text.length).toBe(KIB32);
    expect([big.truncated, big.cutAtBytes]).toEqual([true, KIB32]);
    const small = io.input.find((m) => m.fonte !== "t.jsonl:115");
    expect([small?.truncated, small?.cutAtBytes]).toEqual([false, null]);
  });

  test("SIO-5 agente: 1º pedido e última resposta; juiz: pedido e veredito com os critérios que a fonte tem", () => {
    const db = scene();
    const sup = spanIo(db, 1, "a1")!;
    expect([sup.kind, sup.input.map((m) => m.text), sup.output.map((m) => m.text)]).toEqual(["agente", ["pedido sintetico <img src=x onerror=alert(1)> fim"], ["resposta final sintetica"]]);
    expect(sup.veredito).toBeUndefined();
    const juiz = spanIo(db, 1, "a4")!;
    expect(juiz.input.map((m) => m.text)).toEqual(["avalie o trabalho sintetico"]);
    expect(juiz.output.map((m) => m.text)).toEqual(["VERDICT: UPHELD sintetico"]);
    expect(juiz.veredito).toEqual({ verdict: "UPHELD", passes: 2, judgeType: "codigo" });
    const julg = spanIo(db, 1, "j4")!;
    expect([julg.kind, julg.input.map((m) => m.text), julg.veredito]).toEqual(["julgamento", ["avalie o trabalho sintetico"], { verdict: "UPHELD", passes: 2, judgeType: "codigo" }]);
  });

  test("SIO-6 contexto: o conteúdo carregado e a origem", () => {
    const io = spanIo(scene(), 1, "e100")!;
    expect(io.kind).toBe("contexto");
    expect(io.input).toEqual([]);
    expect(io.output.map((m) => [m.role, m.text, m.fonte])).toEqual([["system", "regras do sistema sinteticas", "t.jsonl:110"]]);
  });

  test("SIO-7 Codex liga pelo instante (a chamada vem depois da resposta): só a Entrada achada, a Saída vazia sem inventar", () => {
    const io = spanIo(scene(), 1, "m3")!;
    expect([io.input.map((m) => m.text), io.output, io.semLigacao]).toEqual([["pedido do codex sintetico"], [], undefined]);
  });

  test("SIO-8 passo inexistente, fora da árvore ou malformado não existe", () => {
    const db = scene();
    for (const passo of ["m999", "f999", "e999", "a999", "j999", "x1", "m01", "", "m1x"]) expect(spanIo(db, 1, passo), passo).toBeUndefined();
    expect(spanIo(db, 4, "m1")).toBeUndefined();
  });
});
