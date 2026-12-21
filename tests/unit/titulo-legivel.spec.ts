// F10 titulo-legivel: o nome da execução em português simples. Id de Task-Spec, sufixo de processo e prefixo de sistema saem;
// o título vem do medidor (`titulo` do runs.jsonl) quando a folha é conhecida. Fixtures sintéticas, nenhum texto real.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { labelOf } from "../../src/server/label";
import { listRuns } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const base = { name: null, title: null, source: "claude-code", startedAt: "2026-12-14T02:30:00Z" };
const titulos = new Map([["T-20261220-f1-04c-pdf", "Ler PDFs com bytes brutos"], ["T-20261220-f2-05-http", "Chamar a API de pagamentos"]]);
const ctx = { titulos };

test("T-1 id e sufixo de processo: o título do medidor, e sem ele as palavras do nome da folha", () => {
  const nome = (name: string) => labelOf({ ...base, name }, null, "p", ctx);
  expect(nome("T-20261220-f1-04c-pdf-c2 Exit Check failure")).toBe("Ler PDFs com bytes brutos"); // ciclo -c2 cai na folha
  expect(nome("T-20261220-f2-05-http Converge task")).toBe("Chamar a API de pagamentos");
  expect(nome("T-20261220-gami-selo-c2 Exit Check failure")).toBe("Tarefa da fábrica: gami selo");
  expect(nome("Converge task T-20261220-gami-pagina")).toBe("Tarefa da fábrica: gami pagina");
  expect(nome("Cvg task T-20261220-f1-11-pacote")).toBe("Tarefa da fábrica: f1 11 pacote");
  expect(nome("T-20261220-gami-selo eval_1 failure")).toBe("Tarefa da fábrica: gami selo");
  expect(nome("T-20261220-gami-selo exit check")).toBe("Tarefa da fábrica: gami selo");
});

test("T-2 'Tarefa: <titulo>' do pedido e o id dentro do pedido do executor", () => {
  expect(labelOf(base, "Tarefa: Mostrar o custo de cada agente\n\nYou are executing ONE Converge task under a signed contract.", "p", ctx)).toBe("Mostrar o custo de cada agente");
  const pedido = "You are executing ONE Converge task under a signed contract.\n\nTask-Spec (the only instruction source): tasks/T-20261220-f2-05-http.md";
  expect(labelOf(base, pedido, "p", ctx)).toBe("Chamar a API de pagamentos");
  expect(labelOf(base, pedido.replace("f2-05-http", "gami-selo"), "p", ctx)).toBe("Tarefa da fábrica: gami selo");
});

test("T-3 prefixo de sistema: juiz e sessão de bot têm nome", () => {
  expect(labelOf({ ...base, source: "codex" }, "You are an adversarial verifier.\nresto", "p", ctx)).toBe("Juiz: confere a entrega");
  const orca = "[Orca: you are in your first run until your owner's first message here";
  expect(labelOf(base, orca, "p", { ...ctx, role: "Manager" })).toBe("Bot Manager");
  expect(labelOf(base, orca, "p", ctx)).toBe("Sessão de bot");
});

test("T-4 texto comum não muda: só se limpa o que traz id de Task-Spec", () => {
  for (const t of ["Lista de execuções em linguagem humana", "Rodar a task", "Revisar o exit check", "executor soltos-explicados · c2", "You are working inside Orca."])
    expect(labelOf({ ...base, name: t }, null, "p", ctx)).toBe(t);
  expect(labelOf({ ...base, name: "T-20261220-gami-selo-c2 Exit Check failure" }, null, "p")).toBe("Tarefa da fábrica: gami selo"); // sem ctx
});

test("T-5 na lista: o título vem do runs.jsonl pelo id da folha e a busca pelo id cru continua achando", async () => {
  const dir = tmp();
  const fab = join(dir, "fab");
  mkdirSync(join(fab, "factory"), { recursive: true });
  const at = "2026-12-31T23:00:00.000Z";
  writeFileSync(join(fab, "factory", "runs.jsonl"), JSON.stringify({ task_id: "T-20261231-gami-selo", task: "gami-selo", titulo: "Mostrar o selo de conquista na página", started_at: at, ts: at, state: "DONE" }) + "\n");
  const s = "sess";
  writeLines(join(dir, "claude", "p", `${s}.jsonl`), [
    { type: "ai-title", sessionId: s, aiTitle: "T-20261231-gami-selo-c2 Exit Check failure" },
    { ...userRow(s, at, "vai"), cwd: "/tmp/sem-fabrica/x" }, { ...asstRow(s, at, `${s}-a`, "claude-haiku-5-5", 1, 1), cwd: "/tmp/sem-fabrica/x" },
  ]);
  const { db } = await ingest(config(dir, { factory_repos: [fab] }));
  const lista = (q = ""): any => listRuns(db, { page: { limit: 50, q } });
  const rotulos = lista().runs.map((r: any) => r.label);
  expect(rotulos).toContain("Mostrar o selo de conquista na página");
  expect(rotulos.some((l: string) => /^T-20|Exit Check/.test(l))).toBe(false);
  expect(lista("T-20261231-gami-selo-c2").runs).toHaveLength(1); // o id técnico continua na busca
  expect(lista("selo de conquista").runs).toHaveLength(1);
  db.close();
});
