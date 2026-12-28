// F11 folha 3c: o juiz abre por id também quando o pai vem por aresta `participated` (não só por `spawn`), com `parte` apontando o pai.
// Mensagem esperada na base: "expected [] to deeply equal [ <id do juiz> ]" (o juiz sem aresta spawn não abre por id).
import { join } from "node:path";
import { expect, test } from "vitest";
import { listRuns } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 13, 10, 0, s)).toISOString();
const pagina = (db: any, id: number) => listRuns(db, { page: { limit: 1, q: "", id } });
const idDe = (db: any, ext: string) => listRuns(db).find((r) => r.externalId === ext)!.id;

async function scene() {
  const dir = tmp();
  const claude = (name: string, rows: unknown[]) => writeLines(join(dir, "claude", "p", `${name}.jsonl`), rows);
  claude("sup", [userRow("sup", at(0), "supervisor"), asstRow("sup", at(5), "s-a", "claude-x", 10, 10)]);
  claude("jz", [userRow("jz", at(100), "avalie"), asstRow("jz", at(105), "j-a", "claude-x", 20, 20)]);
  claude("sol", [userRow("sol", at(200), "sozinha"), asstRow("sol", at(205), "o-a", "claude-x", 5, 5)]);
  const { db } = await ingest(config(dir));
  const [sup, jz] = [idDe(db, "sup"), idDe(db, "jz")];
  // o juiz participou do supervisor: só a aresta `participated`, sem `spawn`
  db.raw.prepare("UPDATE run SET role = 'judge' WHERE id = ?").run(jz);
  db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'participated', 'sintética', 1, 'o')").run(sup, jz);
  return { db, sup, jz, sol: idDe(db, "sol") };
}

test("JI-1 o juiz com pai por `participated` abre por id, com `parte` apontando o supervisor", async () => {
  const { db, sup, jz } = await scene();
  expect(pagina(db, jz).runs.map((r) => r.id)).toEqual([jz]);
  expect((pagina(db, jz).runs[0] as any).parte).toMatchObject({ id: sup, root: sup });
});

test("JI-2 o juiz sem nenhuma aresta e o id inexistente seguem como antes; a lista paginada não ganha o juiz", async () => {
  const { db, jz, sol } = await scene();
  db.raw.prepare("DELETE FROM edge WHERE to_id = ?").run(jz);
  expect(pagina(db, jz).runs).toEqual([]);
  expect(pagina(db, 999999).runs).toEqual([]);
  expect(pagina(db, sol).runs.map((r) => r.id)).toEqual([sol]);
  expect(listRuns(db, { page: { limit: 50, q: "" } }).runs.map((r) => r.externalId).sort()).toEqual(["sol", "sup"]);
});
