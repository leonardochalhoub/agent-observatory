// Decisões estruturais do agente (folha detalhe-decisoes): uma linha por caso da tabela do spec.
import { join } from "node:path";
import { expect, test } from "vitest";
import { decisoesDoAgente } from "../../src/server/detail";
import { openDb } from "../../src/server/db";
import { tmp } from "./helpers";

function banco() {
  const db = openDb(join(tmp(), "obs.db"));
  let next = 1;
  let seq = 1000;
  const run = (external: string, o: { title?: string | null; role?: string | null; at?: string | null } = {}) => {
    const id = next++;
    db.raw.prepare("INSERT INTO run (id, external_id, source, kind, title, role, started_at, src_path, src_line) VALUES (?,?,'claude-code','main',?,?,?,?,1)")
      .run(id, external, o.title ?? null, o.role ?? null, o.at === undefined ? "2026-12-14T12:00:00Z" : o.at, `${external}.jsonl`);
    return id;
  };
  const edge = (from: number, to: number, kind = "spawn", evidence = "pai.jsonl:4") =>
    db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,?,0,'x')").run(from, to, kind, evidence);
  const judgment = (id: number, verdict: string | null) => db.raw.prepare("INSERT INTO judgment (run_id, verdict, passes) VALUES (?,?,1)").run(id, verdict);
  const usage = (runId: number, o: { ts?: string; model?: string | null; input?: number | null; output?: number | null; purpose?: string | null; line?: number } = {}) => {
    const id = seq++;
    db.raw.prepare("INSERT INTO usage (id, source, message_id, run_id, ts, provider, model, input, output, purpose, src_path, src_line, read_at, origins) VALUES (?,'claude-code',?,?,?,'anthropic',?,?,?,?,'u.jsonl',?,'x','{}')")
      .run(id, `m${id}`, runId, o.ts ?? "2026-12-14T12:01:00Z", o.model === undefined ? "claude-sonnet-5-5" : o.model, o.input ?? null, o.output ?? null, o.purpose ?? null, o.line ?? 1);
  };
  const decision = (runId: number, who: string, what: string, why: string | null, ts: string | null = "2026-12-14T12:02:00Z") => {
    const id = seq++;
    db.raw.prepare("INSERT INTO decision (id, run_id, who, what, why, evidence_ref, ts, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,'d.jsonl:9',?,'x',1,'x',?)")
      .run(id, runId, who, what, why, ts, `d${id}`);
  };
  return { db, run, edge, judgment, usage, decision };
}
const textos = (r: ReturnType<typeof decisoesDoAgente>) => r!.decisoes.map((d) => d.texto);

test("supervisor com 3 delegações e 2 julgamentos, em ordem de hora e com fonte; títulos iguais ficam separados", () => {
  const { db, run, edge, judgment } = banco();
  const main = run("main");
  const w1 = run("w1", { title: "tarefa igual", at: "2026-12-14T12:01:00Z" });
  const j1 = run("j1", { role: "judge", at: "2026-12-14T12:02:00Z" });
  const w2 = run("w2", { title: "tarefa igual", at: "2026-12-14T12:03:00Z" });
  const j2 = run("j2", { role: "judge", at: "2026-12-14T12:04:00Z" });
  const w3 = run("w3", { at: "2026-12-14T12:05:00Z" });
  for (const w of [w1, w2]) edge(main, w);
  edge(main, w3, "handoff");
  for (const j of [j1, j2]) edge(main, j);
  judgment(j1, "REFUTED");
  judgment(j2, "UPHELD");
  const { decisoes } = decisoesDoAgente(db, main, main)!;
  expect(decisoes.map((d) => d.tipo)).toEqual(["delegou", "pediu julgamento", "delegou", "pediu julgamento", "delegou"]);
  expect(decisoes[0]!.texto).toMatch(/^delegou a .+: tarefa igual$/);
  expect(decisoes[4]!.texto).toMatch(/: sem título$/);
  expect(decisoes[1]!.texto).toBe("pediu julgamento · veredito REFUTED");
  expect(decisoes[1]!.fonte).toBe("j1.jsonl:1");
  expect(decisoes[0]!.fonte).toBe("pai.jsonl:4");
  expect(decisoes[0]!.instante).toBe("2026-12-14T12:01:00Z");
});

test("worker sem filhos e sem juiz: só a linha do modelo, com a fonte da chamada", () => {
  const { db, run, usage } = banco();
  const id = run("solo");
  usage(id, { line: 7 });
  usage(id, { line: 8 });
  expect(decisoesDoAgente(db, id, id)!.decisoes).toEqual([
    { tipo: "modelo", texto: "modelo claude-sonnet-5-5 · esforço não registrado", fonte: "u.jsonl:7", instante: "2026-12-14T12:01:00Z", cortada: false },
  ]);
});

test("juiz: deu veredito, com a própria fonte; julgamento sem veredito é dito", () => {
  const { db, run, edge, judgment } = banco();
  const main = run("main");
  const j = run("juiz", { role: "judge" });
  const k = run("juiz2", { role: "judge" });
  edge(main, j);
  edge(main, k);
  judgment(j, "UPHELD");
  expect(decisoesDoAgente(db, main, j)!.decisoes).toMatchObject([{ tipo: "veredito", texto: "deu veredito UPHELD", fonte: "juiz.jsonl:1" }]);
  expect(textos(decisoesDoAgente(db, main, k))).toEqual(["deu veredito sem veredito"]);
});

test("agente sem nenhum dado", () => {
  const { db, run } = banco();
  const id = run("vazio");
  expect(decisoesDoAgente(db, id, id)).toEqual({ decisoes: [] });
});

test("troca de modelo: uma linha por troca", () => {
  const { db, run, usage } = banco();
  const id = run("troca");
  usage(id, { ts: "2026-12-14T12:01:00Z", model: "claude-sonnet-5-5" });
  usage(id, { ts: "2026-12-14T12:02:00Z", model: "claude-haiku-5-5" });
  usage(id, { ts: "2026-12-14T12:03:00Z", model: "claude-haiku-5-5" });
  expect(textos(decisoesDoAgente(db, id, id))).toEqual([
    "modelo claude-sonnet-5-5 · esforço não registrado",
    "modelo claude-haiku-5-5 · esforço não registrado",
  ]);
});

test("compactação: antes sem dado quando a entrada é nula", () => {
  const { db, run, usage } = banco();
  const id = run("compacta");
  usage(id, { model: null, output: 500, purpose: "compact" });
  expect(textos(decisoesDoAgente(db, id, id))).toEqual(["compactou o contexto (sem dado → 500 tokens)"]);
});

test("compactação não é uso comum: purpose nulo", () => {
  const { db, run, usage } = banco();
  const id = run("comum");
  usage(id, { model: null, input: 10, output: 5 });
  expect(decisoesDoAgente(db, id, id)).toEqual({ decisoes: [] });
});

test("registrada: quem, o quê, porquê e fonte; linha sem instante vai para o fim", () => {
  const { db, run, decision, usage } = banco();
  const id = run("reg");
  decision(id, "Teo", "sem hora", null, null);
  decision(id, "Teo", "escolheu o Read", "arquivo pedido");
  usage(id);
  expect(textos(decisoesDoAgente(db, id, id))).toEqual([
    "modelo claude-sonnet-5-5 · esforço não registrado",
    "Teo: escolheu o Read · porquê: arquivo pedido",
    "Teo: sem hora",
  ]);
  expect(decisoesDoAgente(db, id, id)!.decisoes[1]).toMatchObject({ tipo: "registrada", fonte: "d.jsonl:9" });
});

test("fora da árvore ou inexistente: undefined", () => {
  const { db, run } = banco();
  const root = run("raiz");
  const outro = run("outro");
  expect(decisoesDoAgente(db, root, outro)).toBeUndefined();
  expect(decisoesDoAgente(db, root, 999)).toBeUndefined();
});
