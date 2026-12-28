// F15b folha saida-do-juiz: as chamadas ao modelo de uma sessão do Codex (o juiz) ligam entrada e saída pelo instante; instante repetido segue "sem ligação". Fixture sintética.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { openDb } from "../../src/server/db";
import { tmp } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
const spans: any = Object.values((import.meta as any).glob("../../src/server/spans.ts", { eager: true }) as Record<string, any>)[0] ?? {};
const io = (db: any, root: number, passo: string): any => {
  expect(typeof spans.spanIo, "spanIo exportada").toBe("function");
  return spans.spanIo(db, root, passo);
};

function scene(calls: { id: number; ts: string }[]) {
  const db = openDb(join(tmp(), "obs.db"));
  db.raw.prepare("INSERT INTO run (id, external_id, source, kind, name, role, started_at, ended_at, project) VALUES (1,'codex-1','codex','main','judge','judge',?,?,'proj-a')").run(at(0), at(60));
  let n = 0;
  const event = (type: string, ts: string, name: string | null, body: string, ref: string | null = null) =>
    db.raw.prepare("INSERT INTO event (run_id, ts, type, name, ref, body, src_path, src_line, read_at, key) VALUES (1,?,?,?,?,?,'/tmp/codex.jsonl',?, 'x', ?)").run(ts, type, name, ref, body, ++n, String(n));
  const use = (id: number, ts: string) =>
    db.raw.prepare("INSERT INTO usage (id, source, message_id, run_id, ts, provider, model, input, output, cache_write_short, cache_write_long, cache_read, src_path, src_line, read_at, origins) VALUES (?,'codex',?,1,?,'codex','gpt-5-codex',1,1,0,0,0,'/tmp/codex.jsonl',1,'x','{}')").run(id, `c${id}`, ts);
  return { db, event, use, calls: () => calls.forEach((c) => use(c.id, c.ts)) };
}

describe("span-io-codex", () => {
  test("SJ-1 uma chamada: a entrada é o pedido e a saída é a resposta do juiz", () => {
    const s = scene([{ id: 31, ts: at(11) }]);
    s.event("message", at(1), "user", "Pedido do juiz sintético");
    s.event("message", at(10), "assistant", "Veredito sintético");
    s.calls();
    const r = io(s.db, 1, "m31");
    expect(r.semLigacao).toBeUndefined();
    expect(r.input.map((m: any) => m.text)).toEqual(["Pedido do juiz sintético"]);
    expect(r.output.map((m: any) => m.text)).toEqual(["Veredito sintético"]);
    expect(r.output[0].fonte).toMatch(/codex\.jsonl:\d+$/);
  });

  test("SJ-2 duas chamadas: cada uma recebe só o que está na sua janela", () => {
    const s = scene([{ id: 31, ts: at(11) }, { id: 32, ts: at(21) }]);
    s.event("message", at(1), "user", "Pedido do juiz sintético");
    s.event("message", at(8), "assistant", "primeira resposta");
    s.event("tool_call", at(9), "Bash", '{"command":"ls"}', "k1");
    s.event("tool_result", at(14), null, "resultado da ferramenta", "k1");
    s.event("message", at(19), "assistant", "resposta final");
    s.calls();
    const a = io(s.db, 1, "m31");
    expect(a.input.map((m: any) => m.text)).toEqual(["Pedido do juiz sintético"]);
    expect(a.output.map((m: any) => m.text)).toEqual(["primeira resposta", '{"command":"ls"}']);
    const b = io(s.db, 1, "m32");
    expect(b.input.map((m: any) => m.text)).toEqual(["resultado da ferramenta"]);
    expect(b.output.map((m: any) => m.text)).toEqual(["resposta final"]);
  });

  test("SJ-3 duas chamadas no mesmo instante: sem ligação, nada inventado", () => {
    const s = scene([{ id: 31, ts: at(11) }, { id: 32, ts: at(11) }]);
    s.event("message", at(1), "user", "Pedido do juiz sintético");
    s.event("message", at(10), "assistant", "Veredito sintético");
    s.calls();
    expect(io(s.db, 1, "m31")).toMatchObject({ input: [], output: [], semLigacao: true });
  });

  test("SJ-4 sem nenhuma mensagem na janela a saída fica vazia, sem inventar", () => {
    const s = scene([{ id: 31, ts: at(11) }]);
    s.event("message", at(1), "user", "Pedido do juiz sintético");
    s.calls();
    const r = io(s.db, 1, "m31");
    expect(r.output).toEqual([]);
    expect(r.input.map((m: any) => m.text)).toEqual(["Pedido do juiz sintético"]);
  });
});
