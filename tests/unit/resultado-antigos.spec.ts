// Loja Aurora (dados inventados): releitura do fim de resposta nas execuções lidas pelo leitor antigo.
import { appendFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { claudeCode } from "../../src/server/adapters/claude-code";
import type { SourceAdapter } from "../../src/server/adapters/types";
import { loadConfig } from "../../src/server/config";
import { openDb, type Db } from "../../src/server/db";
import { estadosDe } from "../../src/server/estados";
import { ingestAll } from "../../src/server/ingest";
import { runTree } from "../../src/server/metrics";
import { papeisDoGrafo } from "../../src/server/papeis";
import { asstRow, config, tmp, userRow, writeLines } from "./helpers";

const hora = (n: number) => `2026-12-15T13:${String(n).padStart(2, "0")}:00.000Z`;
const livre = () => ({ cpuPct: 10, ramPct: 40 });

// o leitor antigo lia o arquivo inteiro, mas não gravava o fim do turno
const antigo: SourceAdapter = { ...claudeCode, parseLine: (l, c) => claudeCode.parseLine(l, c).filter((r) => r.kind !== "event" || r.type !== "end_turn") };

const resposta = (s: string, fim = true) => {
  const row = asstRow(s, hora(2), "msg-1", "modelo-aurora", 120, 35);
  row.message.stop_reason = fim ? "end_turn" : null;
  return row;
};

/** Base lida pelo leitor antigo: um supervisor e uma sessão por nome, cada uma ligada a ele pela origem dada. */
async function base(sessoes: [nome: string, origem: string | null][]) {
  const dir = tmp();
  const cfg = loadConfig(config(dir));
  const arquivo = (s: string) => join(dir, "claude", "-loja-aurora", `${s}.jsonl`);
  writeLines(arquivo("chefe"), [userRow("chefe", hora(0), "Delegue a lista.")]);
  for (const [s] of sessoes) writeLines(arquivo(s), [userRow(s, hora(1), "Confira a lista; o campo end_turn é texto."), resposta(s)]);
  const caminhoDb = join(dir, "obs.db");
  const db = openDb(caminhoDb);
  db.raw.prepare("INSERT INTO meta (key, value) VALUES ('tokenomics_queued_v1', 'fixture')").run();
  await ingestAll(db, cfg, [antigo]);
  // a derivação apaga as ligações postas à mão: `liga` as repõe depois de uma volta que mudou arquivo
  const liga = () => {
    for (const [s, origem] of sessoes)
      if (origem)
        db.raw.prepare("INSERT OR IGNORE INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'fixture', 0, ?)").run(id(db, "chefe"), id(db, s), origem);
  };
  liga();
  const volta = (uso = livre, banco = db) => ingestAll(banco, cfg, [claudeCode], { relerMs: 1_000, uso });
  return { db, cfg, arquivo, volta, liga, caminhoDb };
}

const id = (db: Db, s: string) => Number((db.raw.prepare("SELECT id FROM run WHERE external_id = ?").get(s) as { id: number }).id);
const comFim = (db: Db) =>
  (db.raw.prepare("SELECT r.external_id AS s FROM event e JOIN run r ON r.id = e.run_id WHERE e.type = 'end_turn' ORDER BY e.id").all() as { s: string }[]).map((x) => x.s);
const marca = (db: Db) => (db.raw.prepare("SELECT value FROM meta WHERE key = 'respostas_antigas_v1'").get() as { value: string } | undefined)?.value;
const texto = (db: Db, s: string) => {
  const runs = db.raw.prepare("SELECT id, role, papel FROM run").all() as { id: number; role: string | null; papel: string | null }[];
  return estadosDe(db, [id(db, s)], { agora: Date.parse(hora(59)), papel: papeisDoGrafo(db, runs), descendentes: new Map() }).get(id(db, s))!.texto;
};
const retrato = (db: Db, s: string) => ({
  runs: db.raw.prepare("SELECT * FROM run ORDER BY id").all(),
  usage: db.raw.prepare("SELECT * FROM usage ORDER BY id").all(),
  cursores: db.raw.prepare("SELECT * FROM cursor ORDER BY path").all(),
  eventos: db.raw.prepare("SELECT * FROM event WHERE type <> 'end_turn' ORDER BY id").all(),
  total: runTree(db, id(db, s)).total,
});

describe("releitura das execuções antigas", () => {
  test("acrescenta só o end_turn: o cartão muda e custo, tempo e contagens não", async () => {
    const { db, volta } = await base([["lista", "derived-from"]]);
    expect(texto(db, "lista")).toBe("Sem resultado");
    const antes = retrato(db, "lista");
    const report = await volta();
    expect(texto(db, "lista")).toBe("Terminou e respondeu");
    expect(comFim(db)).toEqual(["lista"]);
    expect(report.runIds).toContain(id(db, "lista"));
    expect(retrato(db, "lista")).toEqual(antes);
    await volta();
    expect(comFim(db)).toEqual(["lista"]);
    db.close();
  });

  test("escolhe pela ligação: só derived-from, loop e nascimento, sem despacho e encerrada", async () => {
    const { db, volta } = await base([
      ["do-laco", "loop"], ["nascida", "nascimento"], ["conversa", "conversa"], ["sub", "subagent"], ["solta", null],
      ["despachada", "derived-from"], ["aberta", "derived-from"],
    ]);
    db.raw.prepare("INSERT INTO edge (from_id, to_id, kind, evidence, inferred, origin) VALUES (?, ?, 'spawn', 'fixture', 0, 'dispatch')").run(id(db, "solta"), id(db, "despachada"));
    db.raw.prepare("UPDATE run SET outcome = NULL WHERE id = ?").run(id(db, "aberta"));
    await volta();
    expect(comFim(db).sort()).toEqual(["do-laco", "nascida"]);
    db.close();
  });

  test("máquina ocupada ou sem medida não lê; livre, lê 5 por volta da mais nova para a mais antiga", async () => {
    const nomes = [1, 2, 3, 4, 5, 6, 7].map((n) => `lista-${n}`);
    const { db, volta } = await base(nomes.map((s) => [s, "loop"]));
    for (const uso of [() => ({ cpuPct: 90, ramPct: 40 }), () => ({ cpuPct: 10, ramPct: 90 }), () => ({ ramPct: 40 })]) await volta(uso as typeof livre);
    expect(comFim(db)).toEqual([]);
    expect(marca(db)).toBeUndefined();
    const porId = [...nomes].sort((a, b) => id(db, b) - id(db, a));
    await volta();
    expect(comFim(db)).toEqual(porId.slice(0, 5));
    expect(marca(db)).toBe(String(id(db, porId[4]!)));
    await volta();
    expect(comFim(db)).toEqual(porId);
    expect(marca(db)).toBe("0");
    db.close();
  });

  test("cada execução é tratada uma vez, com ou sem resposta, também com o banco reaberto", async () => {
    const { db, arquivo, volta, liga, caminhoDb } = await base([["sumida", "loop"], ["regravada", "loop"], ["muda", "loop"], ["quebrada", "loop"]]);
    rmSync(arquivo("sumida"));
    writeFileSync(arquivo("regravada"), "outra coisa\n");
    // encerrada sem nenhum end_turn no arquivo, e uma linha inválida que cita end_turn
    writeLines(arquivo("muda"), [userRow("muda", hora(1), "Confira."), resposta("muda", false)]);
    appendFileSync(arquivo("quebrada"), "{ end_turn\n");
    const ocupada = () => ({ cpuPct: 90, ramPct: 40 });
    await volta(ocupada);
    // `done` sem prova no arquivo, como o que o resultado dado ao pai grava
    db.raw.prepare("UPDATE run SET outcome = 'done' WHERE external_id <> 'chefe'").run();
    liga();
    await volta();
    expect(comFim(db)).toEqual(["quebrada"]);
    expect(marca(db)).toBe("0");
    db.raw.prepare("DELETE FROM event WHERE type = 'end_turn'").run();
    db.close();
    const reaberto = openDb(caminhoDb);
    await volta(livre, reaberto);
    expect(comFim(reaberto)).toEqual([]);
    reaberto.close();
  });

  test("sem `relerMs` (o `npm run ingest`) nada é relido", async () => {
    const { db, cfg } = await base([["lista", "loop"]]);
    await ingestAll(db, cfg, [claudeCode], { uso: livre });
    expect(comFim(db)).toEqual([]);
    expect(marca(db)).toBeUndefined();
    db.close();
  });
});
