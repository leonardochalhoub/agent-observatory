import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";
import { openDb, type Db } from "../../src/server/db";
import { runTree } from "../../src/server/metrics";
import { tmp } from "./helpers";

/** O contador soma as linhas devolvidas pelo cursor marcado: cada linha corresponde a um registro realmente visitado. */
function sondar(db: Db) {
  let iniciais = 0;
  let recargas = 0;
  const raw = db.raw;
  const prepare = raw.prepare.bind(raw);
  const sondado = {
    prepare(sql: string) {
      const stmt = prepare(sql);
      const alvo = sql.includes("provas-registros-iniciais") ? "inicial" : null;
      const conta = (n: number) => { if (alvo === "inicial") { iniciais += n; recargas++; } };
      return {
        all(...args: any[]) { const rows = stmt.all(...args); conta(rows.length); return rows; },
        get(...args: any[]) { const row = stmt.get(...args); conta(Number(row !== undefined)); return row; },
        *iterate(...args: any[]) { for (const row of stmt.iterate(...args)) { conta(1); yield row; } },
        run(...args: any[]) { return stmt.run(...args); },
      };
    },
  };
  return {
    db: { raw: sondado, close: () => db.close() } as unknown as Db,
    lidas: () => ({ iniciais, recargas }),
  };
}

function cena(quantidade: number) {
  const caminho = `${tmp()}/prova.sqlite`;
  const db = openDb(caminho);
  const run = db.raw.prepare("INSERT INTO run(id, external_id, source, name, papel, especialista) VALUES (?, ?, ?, ?, ?, ?)");
  const event = db.raw.prepare("INSERT INTO event(run_id,type,name,body,src_path,src_line,read_at,key) VALUES (?, ?, ?, ?, ?, 1, 'fixture', ?)");
  for (let i = 1; i <= quantidade; i++) {
    const sessao = `sessao-${i}`;
    const ref = `ctx_${i.toString(16).padStart(8, "0")}`;
    run.run(i, sessao, "codex", "Nome no run", "worker", "especialista-no-run");
    run.run(100 + i, `factory-${i}`, "fabrica", null, null, null);
    event.run(i, "message", "user", `You are working inside Orca.\n--dispatch-id ${ref}\n=== TASK ===\nTarefa sintética`, `codex/session-${i}.jsonl`, `pedido-${i}`);
    event.run(100 + i, "registro", "registro", JSON.stringify({
      executores: [{ sessao: ` ${sessao}\t` }],
      agentes: [{ papel: "worker", nome: "Nome no registro", especialista: "especialista-no-registro" }],
    }), "factory/runs.jsonl", `registro-${i}`);
  }
  db.raw.prepare("INSERT INTO cursor(path,inode,size,mtime,offset,line,state,updated_at,removed,tail) VALUES ('factory/runs.jsonl',1,100,1,100,?,'ok','fixture',0,'')").run(quantidade);
  const items = Array.from({ length: quantidade }, (_, i) => ({
    uid: `item-${i + 1}`, number: i + 1, title: "Tarefa sintética", status: "done",
    dispatches: [{ ref: `ctx_${(i + 1).toString(16).padStart(8, "0")}`, latest: null, title: "Despacho sintético" }],
  }));
  db.raw.prepare("INSERT INTO meta VALUES ('orca', ?)").run(JSON.stringify({ items }));
  return { db, caminho };
}

for (const quantidade of [1, 41]) {
  test(`runTree mantém cache incremental dos registros Factory com ${quantidade} tarefa(s)`, () => {
    const { db: cenaDb, caminho } = cena(quantidade);
    const probe = sondar(cenaDb);
    const first = runTree(probe.db, 1);
    expect(first.nodes[0]?.fatosAgente).toMatchObject({ nome: "Nome no registro", especialidade: "especialista-no-registro" });
    expect(probe.lidas()).toEqual({ iniciais: quantidade, recargas: 1 });

    runTree(probe.db, 1);
    expect(probe.lidas()).toEqual({ iniciais: quantidade, recargas: 1 });

    const outra = openDb(caminho);
    const root = outra.raw.prepare("SELECT id FROM run WHERE external_id = ?").get(`factory-${quantidade}`) as { id: number };
    outra.raw.prepare("INSERT INTO event(run_id,type,name,body,src_path,src_line,read_at,key) VALUES (1, 'message', 'user', 'mudança de sessão sem registro Factory', 'claude/session.jsonl', 2, 'fixture', 'evento-sessao-novo')").run();
    runTree(probe.db, 1);
    expect(probe.lidas()).toEqual({ iniciais: quantidade, recargas: 1 });
    outra.raw.prepare("INSERT INTO event(run_id,type,name,body,src_path,src_line,read_at,key) VALUES (?, 'registro', 'registro', ?, 'factory/runs.jsonl', 3, 'fixture', 'registro-novo')")
      .run(root.id, JSON.stringify({ executores: [{ sessao: "sessao-1" }], agentes: [{ papel: "worker", nome: "Nome atualizado", especialista: "especialista-atualizado" }] }));
    outra.raw.prepare("UPDATE cursor SET size = size + 1, offset = offset + 1, line = line + 1, updated_at = 'fixture-2' WHERE path = 'factory/runs.jsonl'").run();
    const updated = runTree(probe.db, 1);
    expect(updated.nodes[0]?.fatosAgente).toMatchObject({ nome: "Nome atualizado", especialidade: "especialista-atualizado" });
    expect(probe.lidas()).toEqual({ iniciais: quantidade * 2 + 1, recargas: 2 });
    runTree(probe.db, 1);
    expect(probe.lidas()).toEqual({ iniciais: quantidade * 2 + 1, recargas: 2 });
    outra.close();
    probe.db.close();
  });
}
