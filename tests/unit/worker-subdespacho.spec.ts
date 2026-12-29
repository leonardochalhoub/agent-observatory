// WORKER aberto por um SUPERVISOR: o despacho dele não está nos links de nenhum item do Orca; o fim vem do `worker-list`.
// Só fixtures sintéticas.
import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { mergeOrca, readOrca, type OrcaState } from "../../src/server/adapters/orca";
import { openDb } from "../../src/server/db";
import { estadosDe } from "../../src/server/estados";
import { tmp } from "./helpers";

const AGORA = Date.parse("2026-12-22T12:00:00Z");

/** Um WORKER que encerrou respondendo, com o despacho dado; devolve o estado que a tela mostra. */
function estadoDoWorker(orca: Partial<OrcaState>) {
  const db = openDb(join(tmp(), "obs.db"));
  const id = Number(
    db.raw.prepare("INSERT INTO run (external_id, source, kind, name, outcome, mtime) VALUES ('w', 'claude-code', 'main', 'w', 'done', ?)").run(AGORA - 3_600_000).lastInsertRowid,
  );
  const ev = db.raw.prepare("INSERT INTO event (run_id, type, name, body, src_path, src_line, read_at, key) VALUES (?, ?, ?, ?, 'sint', ?, '', ?)");
  ev.run(id, "message", "user", "You are working inside Orca. You are a dispatched worker.\n--task-id task_1 --dispatch-id ctx_f111\n=== TASK ===\nfaça", 1, "k1");
  ev.run(id, "end_turn", "com-texto", "", 2, "k2");
  const pai = Number(db.raw.prepare("INSERT INTO run (external_id, source, kind, name) VALUES ('s', 'claude-code', 'main', 's')").run().lastInsertRowid);
  db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'sintetico', 0, 'sintetico')").run(pai, id);
  db.raw.prepare("INSERT INTO meta (key, value) VALUES ('orca', ?)").run(JSON.stringify({ items: [], ...orca }));
  const estado = estadosDe(db, [id], { agora: AGORA, papel: new Map([[id, "worker"]]), descendentes: new Map() }).get(id)!;
  db.close();
  return estado.codigo;
}

/** `orca` falso: três bots de nada e um `worker-list` em páginas; cada página pedida vai para o `.log`. */
function orcaFalso(paginas: { dispatchId: string; state: string }[][]): string {
  const bin = join(tmp(), "orca");
  writeFileSync(
    bin,
    `#!/usr/bin/env node
const a = process.argv.slice(2), fs = require("node:fs");
let r = { bots: [], worktrees: [] };
if (a[1] === "worker-list") {
  const i = a.indexOf("--cursor"), p = i < 0 ? 0 : Number(a[i + 1]);
  fs.appendFileSync(process.argv[1] + ".log", p + "\\n");
  const paginas = ${JSON.stringify(paginas)};
  r = { workers: paginas[p], ...(p + 1 < paginas.length ? { nextCursor: String(p + 1) } : {}) };
}
console.log(JSON.stringify({ ok: true, result: r }));
`,
  );
  chmodSync(bin, 0o755);
  return bin;
}

describe("WORKER de sub-despacho", () => {
  it("sucesso no worker-list é Concluído; falha é Falhou; sem registro continua cinza", () => {
    expect(estadoDoWorker({ workers: { ctx_f111: "completed" } })).toBe("concluido");
    expect(estadoDoWorker({ workers: { ctx_f111: "failed" } })).toBe("falhou");
    expect(estadoDoWorker({ workers: { ctx_0000: "completed" } })).toBe("sem-resultado");
  });

  it("lê todas as páginas na primeira vez, guarda só estado fechado e depois para sem novidade", async () => {
    const bin = orcaFalso([
      [{ dispatchId: "ctx_1", state: "succeeded" }, { dispatchId: "ctx_2", state: "ready" }],
      [{ dispatchId: "ctx_3", state: "failed" }],
      [{ dispatchId: "ctx_4", state: "stopped" }],
    ]);
    const primeira = await readOrca(bin);
    expect(primeira.workers).toEqual({ ctx_1: "completed", ctx_3: "failed", ctx_4: "stopped" });
    const segunda = await readOrca(bin, primeira.workers);
    expect(Object.keys(segunda.workers!)).toEqual(["ctx_1", "ctx_3"]);
    // o que não foi relido fica
    expect(mergeOrca(primeira, segunda).workers).toEqual(primeira.workers);
    const { readFileSync } = await import("node:fs");
    expect(readFileSync(`${bin}.log`, "utf8")).toBe("0\n1\n2\n0\n1\n");
  });
});
