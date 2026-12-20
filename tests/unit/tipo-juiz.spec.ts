// Tipo de cada juiz (código e SQL, fidelidade dos números), a ligação do juiz de fidelidade ao supervisor e o especialista
// do juiz escolhido pelo tipo. Fixtures sintéticas, sem texto de mensagem real.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { derive } from "../../src/server/derive";
import { listRuns } from "../../src/server/metrics";
import * as papel from "../../src/lib/papel";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 31, 23, 59, s)).toISOString();
const CODIGO = "juiz de código e SQL";
const FIDELIDADE = "juiz de fidelidade dos números";
const CR = "agentspec:python:code-reviewer";
const DQ = "agentspec:test:data-quality-analyst";
const juizes = (...e: [string, string?][]) => e.map(([especialista, tipo], i) => ({ papel: "juiz", nome: `J${i}`, especialista, ...(tipo ? { tipo } : {}) }));
const REGISTRO: Record<string, unknown[]> = {
  "T-20261231-ordem": juizes([CR], [DQ]), // sem campo tipo: o primeiro é o de código, o segundo o de fidelidade
  "T-20261231-tipo": juizes([DQ, "fidelidade"], [CR, "codigo"]), // o campo tipo manda sobre a ordem
  "T-20261231-um": juizes([CR]),
};
const PORQUE = "reconferi as seis consultas sobre o relatório e cada número bateu com o dado de origem; nenhuma diferença acima da tolerância; ".repeat(2);

/** juiz -> tipo, prompt, parecer e a linha que o supervisor mostrou (instantes de chamada e resultado). */
interface Caso { task: string; fidelidade?: boolean; cwd?: string; mostrou?: [number, number, (why: string) => string]; liga?: boolean; inferida?: boolean; especialista?: string | null }
const cortado = (n: number) => (why: string) => `reasoning    ${why.slice(0, n)}\nCHECK_VERIFY=UPHELD`;
const CASOS: Record<string, Caso> = {
  codigo: { task: "T-20261231-ordem", mostrou: [50, 130, (w) => `reasoning    ${w}\nCHECK_VERIFY=UPHELD`], liga: true, inferida: false, especialista: CR },
  fidelidade: { task: "T-20261231-ordem", fidelidade: true, cwd: "/tmp/tmpAbCd1234", mostrou: [1050, 1130, cortado(120)], liga: true, inferida: true, especialista: DQ },
  fid_tipo: { task: "T-20261231-tipo", fidelidade: true, cwd: "/tmp/tmpEfGh5678", especialista: DQ },
  cod_tipo: { task: "T-20261231-tipo", especialista: CR },
  fid_um: { task: "T-20261231-um", fidelidade: true, cwd: "/tmp/tmpIjKl9012", especialista: CR }, // um só juiz no registro vale para o tipo
  corte_curto: { task: "T-20261231-ordem", fidelidade: true, cwd: "/tmp/tmpCurto000", mostrou: [3050, 3130, cortado(40)], liga: false }, // prefixo curto demais
  corte_outro: { task: "T-20261231-ordem", fidelidade: true, cwd: "/tmp/tmpOutro000", mostrou: [4050, 4130, (w) => `reasoning    outro texto ${w.slice(12, 140)}\nCHECK_VERIFY=UPHELD`], liga: false },
  corte_sem_cobrir: { task: "T-20261231-ordem", fidelidade: true, cwd: "/tmp/tmpDepois00", mostrou: [5200, 5300, cortado(120)], liga: false }, // a chamada começou depois do juiz
  corte_outro_veredito: { task: "T-20261231-ordem", fidelidade: true, cwd: "/tmp/tmpVeredit0", mostrou: [6050, 6130, (w) => `reasoning    ${w.slice(0, 120)}\nCHECK_VERIFY=REFUTED`], liga: false },
};

test("tipo do juiz, ligação do de fidelidade e especialista pelo tipo", async () => {
  const dir = tmp();
  const repo = join(dir, "repo");
  mkdirSync(join(repo, "factory"), { recursive: true });
  writeFileSync(join(repo, "factory", "runs.jsonl"), Object.entries(REGISTRO).map(([task_id, agentes], i) => JSON.stringify({ task_id, agentes, started_at: at(i), ts: at(i + 1) }) + "\n").join(""));
  const sup: any[] = [userRow("sup", at(0), "vai")];
  Object.entries(CASOS).forEach(([name, c], i) => {
    const off = 1000 * i;
    const prompt = `You are an adversarial verifier.\n\nYou are reviewing a change for task ${c.task}. You did NOT write this.\n${c.fidelidade ? "Judge type: FIDELITY OF THE NUMBERS (not code review).\n" : ""}`;
    const why = `${name}: ${PORQUE}`;
    writeLines(join(dir, "codex", `${name}.jsonl`), [
      { type: "session_meta", timestamp: at(100 + off), payload: { session_id: name, cwd: c.cwd ?? `/tmp/cvg-judge-${name}` } },
      { type: "response_item", timestamp: at(100 + off), payload: { type: "message", role: "user", content: [{ text: prompt }] } },
      { type: "response_item", timestamp: at(110 + off), payload: { type: "message", role: "assistant", content: [{ text: JSON.stringify({ verdict: "UPHELD", reasoning: why }) }] } },
    ]);
    if (c.mostrou) {
      const [called, returned, texto] = c.mostrou;
      const ref = `${name}-t`;
      sup.push(
        { ...asstRow("sup", at(called), ref, "claude-x", 1, 1), message: { id: ref, model: "claude-x", content: [{ type: "tool_use", id: ref, name: "Bash", input: { command: "x" } }] } },
        { ...userRow("sup", at(returned), "", i + 1), uuid: `${ref}-r`, message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: texto(why) }] } },
      );
    }
  });
  writeLines(join(dir, "claude", "p", "sup.jsonl"), sup);
  const path = config(dir, { codex_roots: [join(dir, "codex")], factory_repos: [repo] });
  const { db } = await ingest(path);
  derive(db, loadConfig(path), null); // reler não duplica

  const byExt = new Map(listRuns(db).map((r) => [r.externalId, r]));
  const edges = db.raw.prepare("SELECT * FROM edge").all() as any[];
  for (const [name, c] of Object.entries(CASOS)) {
    const j = byExt.get(name)!;
    expect([name, j.judgment?.judgeType]).toEqual([name, c.fidelidade ? FIDELIDADE : CODIGO]);
    if ("especialista" in c) expect([name, j.especialista]).toEqual([name, c.especialista]);
    const into = edges.filter((e) => e.to_id === j.id);
    expect([name, into.map((e) => [e.from_id, !!e.inferred])]).toEqual([name, c.liga ? [[byExt.get("sup")!.id, c.inferida]] : []]);
  }
  db.close();
});

test("o grupo de juízes rotula os tipos", () => {
  const j = (judgeType: string | null) => ({ judgment: { verdict: "UPHELD", passes: null, judgeType, judgeTemperature: null } });
  expect(papel.tiposDoGrupo?.([j(CODIGO), j(CODIGO), j(FIDELIDADE), j(CODIGO)])).toEqual(["3 de código e SQL", "1 de fidelidade dos números"]);
  expect(papel.tiposDoGrupo?.([j(null), j(FIDELIDADE)])).toEqual(["1 de fidelidade dos números"]); // sem tipo não se conta
  expect(papel.tiposDoGrupo?.([j(null), { judgment: null }])).toEqual([]);
});
