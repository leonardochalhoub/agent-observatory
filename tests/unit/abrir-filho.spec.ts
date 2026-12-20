// F8b abrir-filho: `?id=N` abre a execução despachada (filha por spawn) como trace próprio, com a coordenadora em `parte`.
// Fixtures sintéticas no formato do despacho do Orca (preâmbulo com --dispatch-id e linha dispatchId=… state=ready), sem texto real.
// Mensagem esperada na base: "expected [] to deeply equal [ 2 ]" (a filha não é abrível por id).
import { join } from "node:path";
import { expect, test } from "vitest";
import { listRuns, runTree } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
const tool = (session: string, s: number, ref: string, output: string) => [
  { ...asstRow(session, at(s), ref, "claude-x", 1, 1), message: { id: ref, model: "claude-x", content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: "x" } }] } },
  { ...userRow(session, at(s + 20), "", s), message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: output }] } },
];
const brief = (id: string) => `You are working inside Orca. You are a dispatched worker.\n... --task-id task_1 --dispatch-id ${id}`;
const ready = (id: string) => `dispatchId=${id} taskId=task_1 runId=run_1 state=ready agent=claude`;

// coord -> sup (nasce em 100) -> w (nasce em 300); solo não tem pai
async function scene() {
  const dir = tmp();
  const claude = (name: string, rows: unknown[]) => writeLines(join(dir, "claude", "p", `${name}.jsonl`), rows);
  claude("coord", [userRow("coord", at(0), "coordene a tarefa"), asstRow("coord", at(5), "c-a", "claude-x", 10, 10), ...tool("coord", 90, "c1", ready("ctx_a1"))]);
  claude("sup", [userRow("sup", at(100), brief("ctx_a1")), asstRow("sup", at(105), "s-a", "claude-x", 20, 20), ...tool("sup", 280, "s1", ready("ctx_b1"))]);
  claude("w", [userRow("w", at(300), brief("ctx_b1")), asstRow("w", at(305), "w-a", "claude-x", 40, 40)]);
  claude("solo", [userRow("solo", at(1000), "sozinha"), asstRow("solo", at(1005), "o-a", "claude-x", 5, 5)]);
  return (await ingest(config(dir))).db;
}

const pagina = (db: any, id: number) => listRuns(db, { page: { limit: 1, q: "", id } });
const idDe = (db: any, ext: string) => listRuns(db).find((r) => r.externalId === ext)!.id;

test("AF-1 a filha despachada abre por id com a coordenadora em `parte`; a raiz e o inexistente seguem como antes", async () => {
  const db = await scene();
  const [coord, sup, w, solo] = ["coord", "sup", "w", "solo"].map((e) => idDe(db, e));
  expect(pagina(db, sup!).runs.map((r) => r.id)).toEqual([sup]);
  // F9a: o rótulo do pai nunca é a 1ª mensagem (AT-2): sem nome nem título vira o título de reserva da lista
  const parte = (pagina(db, sup!).runs[0] as any).parte;
  expect(parte).toMatchObject({ id: coord, root: coord });
  expect(parte.label).toMatch(/^Claude · /);
  expect(parte.label).not.toContain("coordene");
  // a neta aponta para a mãe e a raiz do trace
  expect(pagina(db, w!).runs.map((r) => r.id)).toEqual([w]);
  expect((pagina(db, w!).runs[0] as any).parte).toMatchObject({ id: sup, root: coord });
  // raiz: sem `parte`, linha igual à de antes
  expect(pagina(db, solo!).runs.map((r) => r.id)).toEqual([solo]);
  expect((pagina(db, solo!).runs[0] as any).parte).toBeUndefined();
  expect((pagina(db, coord!).runs[0] as any).parte).toBeUndefined();
  // inexistente
  expect(pagina(db, 999999).runs).toEqual([]);
});

test("AF-2 a lista paginada segue só com as raízes", async () => {
  const db = await scene();
  const lista = listRuns(db, { page: { limit: 50, q: "" } });
  expect(lista.runs.map((r) => r.externalId).sort()).toEqual(["coord", "solo"]);
  expect(lista.all).toBe(2);
});

test("AF-3 o trace da filha tem só a subárvore dela; o total da raiz não muda", async () => {
  const db = await scene();
  const [coord, sup] = ["coord", "sup"].map((e) => idDe(db, e)) as [number, number];
  const filha = runTree(db, sup);
  expect(filha.nodes.map((n) => n.externalId).sort()).toEqual(["sup", "w"]);
  const proprio = (t: ReturnType<typeof runTree>, ext: string) => t.nodes.find((n) => n.externalId === ext)!.own.tokens.total!;
  expect(filha.total.tokens.total).toBe(proprio(filha, "sup") + proprio(filha, "w"));
  const raiz = runTree(db, coord);
  expect(raiz.nodes.map((n) => n.externalId).sort()).toEqual(["coord", "sup", "w"]);
  expect(raiz.total.tokens.total).toBe(proprio(raiz, "coord") + proprio(raiz, "sup") + proprio(raiz, "w"));
  // a soma da filha dentro da raiz é a mesma: nada some nem se repete
  expect(raiz.nodes.find((n) => n.externalId === "sup")!.subtree.tokens.total).toBe(filha.total.tokens.total);
});
