// Detalhe do agente (folha detalhe-b, ciclo 2): contexto e histórico do agente pelo servidor, e as funções puras da tela.
// Tabela de casos: agente sem dado, juiz, mensagem acima de 32 KiB, segredo no texto, agente em andamento, execução de 1 agente.
import { join } from "node:path";
import { expect, test } from "vitest";
import { acimaDe200k, marcaContexto, rodape, rotuloParte, textoDoPasso } from "../../src/lib/detalhe";
import { agentDetail } from "../../src/server/detail";
import { openDb } from "../../src/server/db";
import { tmp } from "./helpers";

const secret = "sk-ant-sintetico0000000000";
const LIMITE = 32768; // max_body_bytes: o mesmo corte do Detalhe dos Passos

function banco() {
  const db = openDb(join(tmp(), "obs.db"));
  let next = 1;
  const run = (external: string, opts: { ended?: string | null; role?: string | null } = {}) => {
    const id = next++;
    db.raw.prepare("INSERT INTO run (id, external_id, source, kind, role, started_at, ended_at) VALUES (?,?,'claude-code','main',?,'2026-12-14T12:00:00Z',?)")
      .run(id, external, opts.role ?? null, opts.ended === undefined ? "2026-12-14T12:05:00Z" : opts.ended);
    return id;
  };
  let ev = 1000;
  // ts crescente pela ordem de criação: o histórico sai na ordem em que aconteceu
  const event = (runId: number, type: string, name: string | null, body: string | null, truncated = 0) => {
    const id = ev++;
    db.raw.prepare("INSERT INTO event (id, run_id, ts, type, name, body, truncated, src_path, src_line, read_at, key) VALUES (?,?,?,?,?,?,?,'x',1,'x',?)")
      .run(id, runId, `2026-12-14T12:01:${String(id - 1000).padStart(2, "0")}Z`, type, name, body, truncated, `k${id}`);
  };
  const edge = (from: number, to: number, kind: string) =>
    db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?,?,?,'x',0,'x')").run(from, to, kind);
  return { db, run, event, edge };
}

test("agente sem dado: nada de contexto nem de histórico", () => {
  const { db, run } = banco();
  const id = run("vazio");
  expect(agentDetail(db, id, id)).toEqual({ contexto: [], passos: [], maximo: null });
});

test("juiz: contexto e histórico são os do próprio juiz, não os do agente que ele avalia", () => {
  const { db, run, event, edge } = banco();
  const main = run("principal");
  const judge = run("juiz", { role: "judge" });
  edge(main, judge, "evaluation");
  event(main, "context", "system", "prompt do principal");
  event(main, "message", "user", "pedido do principal");
  event(judge, "context", "system", "prompt do juiz");
  event(judge, "message", "user", "pedido do juiz");
  event(judge, "message", "assistant", "veredito do juiz");
  const detail = agentDetail(db, main, judge)!;
  expect(detail.contexto.map((p) => p.texto)).toEqual(["prompt do juiz"]);
  expect(detail.passos.map((p) => p.texto)).toEqual(["pedido do juiz", "veredito do juiz"]);
});

test("mensagem acima de 32 KiB: chega no limite e marcada como cortada", () => {
  const { db, run, event } = banco();
  const id = run("longo");
  event(id, "message", "user", "x".repeat(LIMITE), 1);
  const [passo] = agentDetail(db, id, id)!.passos;
  expect(passo).toEqual({ papel: "entrada", nome: null, texto: "x".repeat(LIMITE), cortada: true });
  expect(Buffer.byteLength(passo!.texto!, "utf8")).toBeLessThanOrEqual(LIMITE);
});

test("segredo no texto: contexto e histórico saem redigidos", () => {
  const { db, run, event } = banco();
  const id = run("segredo");
  event(id, "context", "system", `use a chave ${secret}`);
  event(id, "message", "user", `chave ${secret}`);
  event(id, "tool_call", "Bash", `echo ${secret}`);
  const detail = agentDetail(db, id, id)!;
  expect(detail.contexto[0]!.texto).toBe("use a chave [REDIGIDO:anthropic]");
  expect(detail.passos.map((p) => p.texto)).toEqual(["chave [REDIGIDO:anthropic]", "echo [REDIGIDO:anthropic]"]);
  expect(JSON.stringify(detail)).not.toContain(secret);
});

test("agente em andamento: sem saída, a tela diz 'em andamento' e não 'não registrada'", () => {
  const { db, run, event } = banco();
  const id = run("andamento", { ended: null });
  event(id, "message", "user", "pedido em curso");
  const detail = agentDetail(db, id, id)!;
  expect(detail.passos.map((p) => p.papel)).toEqual(["entrada"]);
  expect(rodape(detail.passos, true)).toBe("em andamento");
  expect(rodape(detail.passos, false)).toBeNull();
  expect(rodape([{ papel: "saida", nome: null, texto: "ok", cortada: false }], true)).toBeNull();
});

test("execução de 1 agente: contexto e histórico do próprio agente, na ordem", () => {
  const { db, run, event } = banco();
  const id = run("solo");
  event(id, "context", "system", "prompt único");
  event(id, "message", "user", "pedido único");
  event(id, "message", "assistant", "resposta única");
  const detail = agentDetail(db, id, id)!;
  expect(detail.contexto).toEqual([{ nome: "Prompt de sistema", texto: "prompt único", cortada: false }]);
  expect(detail.passos).toEqual([
    { papel: "entrada", nome: null, texto: "pedido único", cortada: false },
    { papel: "saida", nome: null, texto: "resposta única", cortada: false },
  ]);
});

test("pensamento vazio: a tela diz 'Não registrado pela fonte'", () => {
  const { db, run, event } = banco();
  const id = run("pensou");
  event(id, "message", "thinking", null);
  const [passo] = agentDetail(db, id, id)!.passos;
  expect(passo!.papel).toBe("pensamento");
  expect(textoDoPasso(passo!)).toBe("Não registrado pela fonte");
});

test("fora da árvore da raiz ou inexistente: undefined", () => {
  const { db, run, event } = banco();
  const root = run("raiz");
  const outro = run("outro");
  event(outro, "message", "user", "de outro run");
  expect(agentDetail(db, root, outro)).toBeUndefined();
  expect(agentDetail(db, root, 999)).toBeUndefined();
});

test("marca de contexto: só acima de 200 mil, com o texto 'acima de 200k'", () => {
  expect(marcaContexto(200000)).toBeNull();
  expect(marcaContexto(200001)).toBe("acima de 200k");
  expect(marcaContexto(null)).toBeNull();
  expect(acimaDe200k(200001)).toBe(true);
  expect(acimaDe200k(200000)).toBe(false);
});

test("rótulos das partes do contexto", () => {
  expect(rotuloParte("system")).toBe("Prompt de sistema");
  expect(rotuloParte("base_instructions")).toBe("Prompt de sistema");
  expect(rotuloParte("blob")).toBe("Skills e arquivos carregados");
});
