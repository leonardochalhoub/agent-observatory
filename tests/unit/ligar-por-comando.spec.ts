// F12b ligar-por-comando: o executor `cvg-wt-*` liga ao supervisor cuja chamada de ferramenta lançou o loop da mesma folha
// (id do Task-Spec no comando `cvg loop`), com o início do executor dentro da janela da chamada. Candidato único; sem prova, solto.
// Lê-se só o id da folha e o tempo. Fixtures sintéticas no formato real, sem texto de mensagem real.
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { derive } from "../../src/server/derive";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 31, 23, 0, 0) + s * 1000).toISOString();
const wt = (n: string) => `/tmp/x/cvg-wt-${n}`;
const FOLHA = (slug: string) => `T-20261231-${slug}`;

/** Executor: começa em off+100 s e termina em off+110 s (cada caso tem a sua janela). Branch `loop/<folha>-<ciclo>-1`. */
const executor = (name: string, folha: string, off: number) => [
  { ...userRow(name, at(off + 100), "implemente"), cwd: wt(name), gitBranch: `loop/${folha}-1` },
  { ...asstRow(name, at(off + 110), `${name}-a`, "claude-haiku-5-5", 1, 1), cwd: wt(name), gitBranch: `loop/${folha}-1` },
];
/** Supervisor numa pasta sem runs.jsonl (só o comando pode ligar), do segundo `from` ao `to`. */
const supervisor = (name: string, from: number, to: number) => [
  { ...userRow(name, at(from), "vai"), cwd: `/tmp/sem-fabrica/${name}` }, { ...asstRow(name, at(to), `${name}-a`, "claude-sonnet-5-5", 1, 1), cwd: `/tmp/sem-fabrica/${name}` },
];
/** Chamada Bash `command` da sessão, de `called` a `returned`; o resultado cita `texto`. */
const bash = (session: string, ref: string, called: number, returned: number, command: string, texto = "ok") => [
  { ...asstRow(session, at(called), ref, "claude-x", 1, 1), message: { id: ref, model: "claude-x", content: [{ type: "tool_use", id: ref, name: "Bash", input: { command } }] } },
  { ...userRow(session, at(returned), "", 1), uuid: `${ref}-r`, message: { role: "user", content: [{ type: "tool_result", tool_use_id: ref, content: texto }] } },
];
const fundo = (folha: string) => `CVG_CLAUDE_AGENT=x python ~/fabrica/bin/folha.py fundo loop -- cvg loop --issue cvg/tasks/${folha}.md --agent claude --model haiku`;

test("executor liga ao supervisor cuja chamada lançou o loop da mesma folha; dúvida e folha diferente não ligam", async () => {
  const dir = tmp();
  const sessions = new Map<string, any[]>();
  const add = (name: string, rows: any[]) => sessions.set(name, [...(sessions.get(name) ?? []), ...rows]);
  const NOMES = ["unico", "dois", "fora", "outra", "ciclo", "eco", "vencef8a", "direto", "variavel", "fundo", "longe", "solto"];
  const off = (n: string) => NOMES.indexOf(n) * 1000;
  const folhaDe = (n: string) => FOLHA(n);
  for (const n of NOMES) add(n, executor(n, folhaDe(n), off(n)));
  // único: uma chamada de `folha.py fundo` cobre o início do executor (off+100)
  add("supU", [...supervisor("supU", off("unico"), off("unico") + 500), ...bash("supU", "u1", off("unico") + 50, off("unico") + 300, fundo(folhaDe("unico")))]);
  // dois candidatos: duas sessões com chamadas que cobrem o mesmo executor
  add("supD1", [...supervisor("supD1", off("dois"), off("dois") + 500), ...bash("supD1", "d1", off("dois") + 50, off("dois") + 300, fundo(folhaDe("dois")))]);
  add("supD2", [...supervisor("supD2", off("dois"), off("dois") + 500), ...bash("supD2", "d2", off("dois") + 60, off("dois") + 310, fundo(folhaDe("dois")))]);
  // fora da janela: a chamada começa depois de o executor nascer
  add("supF", [...supervisor("supF", off("fora"), off("fora") + 500), ...bash("supF", "f1", off("fora") + 200, off("fora") + 300, fundo(folhaDe("fora")))]);
  // folha diferente, e ciclo diferente (`-c2` não casa com a folha sem ciclo)
  add("supO", [...supervisor("supO", off("outra"), off("outra") + 500), ...bash("supO", "o1", off("outra") + 50, off("outra") + 300, fundo(FOLHA("qualquer")))]);
  add("supC", [...supervisor("supC", off("ciclo"), off("ciclo") + 500), ...bash("supC", "c1", off("ciclo") + 50, off("ciclo") + 300, fundo(`${folhaDe("ciclo")}-c2`))]);
  // o id aparece num comando que não lança o loop: não liga
  add("supE", [...supervisor("supE", off("eco"), off("eco") + 500), ...bash("supE", "e1", off("eco") + 50, off("eco") + 300, `echo ${folhaDe("eco")}`)]);
  // `cvg loop --issue` direto, sem o fundo, também lança
  add("supX", [...supervisor("supX", off("direto"), off("direto") + 500), ...bash("supX", "x1", off("direto") + 50, off("direto") + 300, `cvg loop --issue cvg/tasks/${folhaDe("direto")}.md --agent claude`)]);
  // o id da folha vem numa variável do mesmo comando (`S=cvg/tasks/<id>.md; … cvg loop --issue "$S"`): também lança
  add("supY", [...supervisor("supY", off("variavel"), off("variavel") + 500), ...bash("supY", "y1", off("variavel") + 50, off("variavel") + 300, `S=cvg/tasks/${folhaDe("variavel")}.md; python ~/fabrica/bin/folha.py fundo loop -- cvg loop --issue "$S" --agent claude`)]);
  // loop em segundo plano: a chamada devolve em 2 s e o executor nasce depois (dentro de 30 min da chamada); passados os 30 min não liga
  add("supG", [...supervisor("supG", off("fundo"), off("fundo") + 500), ...bash("supG", "g1", off("fundo") + 50, off("fundo") + 52, `nohup cvg loop --issue cvg/tasks/${folhaDe("fundo")}.md --agent claude > log 2>&1 &`)]);
  add("supL", [...supervisor("supL", off("longe"), off("longe") + 500), ...bash("supL", "l1", off("longe") + 100 - 1900, off("longe") + 100 - 1898, `nohup cvg loop --issue cvg/tasks/${folhaDe("longe")}.md --agent claude > log 2>&1 &`)]);
  // o comando vem antes das provas da F8a: a pasta do executor no resultado de OUTRA sessão não desvia a ligação
  add("supV", [...supervisor("supV", off("vencef8a"), off("vencef8a") + 500), ...bash("supV", "v1", off("vencef8a") + 50, off("vencef8a") + 300, fundo(folhaDe("vencef8a")))]);
  add("supW", [...supervisor("supW", off("vencef8a"), off("vencef8a") + 500), ...bash("supW", "w1", off("vencef8a") + 50, off("vencef8a") + 300, "ls", `path=${wt("vencef8a")}/a`)]);
  for (const [name, rows] of sessions) writeLines(join(dir, "claude", "p", `${name}.jsonl`), rows);

  const path = config(dir, { factory_repos: [] });
  const { db } = await ingest(path);
  derive(db, loadConfig(path), null); // reler não duplica
  const id = (ext: string) => (db.raw.prepare("SELECT id FROM run WHERE external_id = ?").get(ext) as any).id as number;
  const into = (ext: string) => (db.raw.prepare("SELECT from_id, kind, origin, inferred, evidence FROM edge WHERE to_id = ? AND origin = 'loop'").all(id(ext)) as any[]);
  const CASES: Record<string, string | undefined> = { unico: "supU", dois: undefined, fora: undefined, outra: undefined, ciclo: undefined, eco: undefined, direto: "supX", variavel: "supY", fundo: "supG", longe: undefined, vencef8a: "supV", solto: undefined };
  for (const [name, esperado] of Object.entries(CASES)) {
    const edges = into(name);
    expect([name, edges.map((e) => [e.from_id, e.kind, !!e.inferred])]).toEqual([name, esperado ? [[id(esperado), "spawn", false]] : []]);
  }
  // a evidência diz o que provou e não carrega o resto do comando
  const ev = String(into("unico")[0]!.evidence);
  expect(ev).toContain(FOLHA("unico"));
  expect(ev).not.toContain("--agent");
  expect(ev).not.toContain("CVG_CLAUDE_AGENT");
  db.close();
});
