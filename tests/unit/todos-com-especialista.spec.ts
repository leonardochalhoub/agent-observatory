// F21 folha 1 todos-com-especialista: o `agent-setting` do transcript é a fonte 0 da sessão principal; supervisor leva o
// especialista por uma linha do runs.jsonl (ou pelo nascimento), mesmo com folha aberta; supervisor sem executor é supervisor;
// a expressão "não declarado" some e o rótulo "Mirante" também. Fixtures sintéticas no formato real.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import * as lib from "../../src/lib/papel";
import { catalogOf, especialistaRotulo } from "../../src/lib/papel";
import { asstRow, config, ingest, nodeOf, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 31, 23, 0, 0) + s * 1000).toISOString();
const wt = (n: string) => `/tmp/x/cvg-wt-${n}`;
const GENAI = "agentspec:architect:genai-architect";
const PLANNER = "agentspec:architect:the-planner";
const BP = "claude-best-practices-specialist";
const PY = "agentspec:python:python-developer";
const setting = (s: string, v: string) => ({ type: "agent-setting", agentSetting: v, sessionId: s });
const sessao = (s: string, off: number, cwd = "/home/fake/p", branch = "main", extra: any[] = []) => [
  ...extra,
  { ...userRow(s, at(off), "vai"), cwd, gitBranch: branch },
  { ...asstRow(s, at(off + 10), `${s}-a`, "claude-sonnet-5-5", 1, 1), cwd, gitBranch: branch },
];
const nasc = (o: object) => JSON.stringify({ folha: "T-x", ciclo: 1, despacho: null, modelo: "haiku", esforco: "high", hora: at(0), ...o });
const linha = (task: string, sessaoClaude: string, ts: number, agentes: object[], executores: object[] = []) =>
  JSON.stringify({ task_id: `T-20261231-${task}`, started_at: at(0), ts: at(ts), state: "DONE", agentes, supervisor_sessao: { claude: sessaoClaude }, executores }) + "\n";

async function monta() {
  const dir = tmp();
  const repo = join(dir, "proj");
  mkdirSync(join(repo, "factory"), { recursive: true });
  const S = (n: string, off: number, cwd?: string, branch?: string, extra?: any[]) => writeLines(join(dir, "claude", "p", `${n}.jsonl`), sessao(n, off, cwd, branch, extra));
  S("aberta", 100, undefined, undefined, [setting("aberta", "jesus-cristo")]);
  S("dois", 200, undefined, undefined, [setting("dois", PY), setting("dois", BP)]);
  S("diverge", 300, wt("diverge"), "loop/T-20261231-diverge-1", [setting("diverge", BP)]); // o registro diz PY
  // supervisor com uma folha fechada (linha no runs.jsonl) e uma aberta (executor sem linha)
  S("sup", 400);
  S("ex_a", 410, wt("ex_a"), "loop/T-20261231-fechada-1");
  S("ex_b", 420, wt("ex_b"), "loop/T-20261231-aberta-1");
  S("sup0", 500); // supervisor sem nenhum executor
  S("sup_div", 600);
  S("sup_nasc", 700);
  S("sup_tmp", 800);
  S("sup_vazio", 900); // está em supervisor_sessao, sem especialista de supervisor em lugar nenhum
  S("fabrica_skill", 1000, undefined, undefined, [
    { type: "assistant", uuid: "fs-t", sessionId: "fabrica_skill", message: { id: "fs-t", role: "assistant", model: "claude-sonnet-5-5", content: [{ type: "tool_use", id: "tu1", name: "Skill", input: { skill: "fabrica" } }] } },
  ]);
  S("solta", 1100); // sem nenhuma fonte
  const reg = join(dir, "nascimentos.jsonl");
  writeFileSync(reg, [
    nasc({ pasta: wt("diverge"), papel: "executor", pai: "x", especialista: PY }),
    nasc({ pasta: wt("ex_b"), papel: "executor", pai: "sup", especialista: BP }),
    nasc({ pasta: "/home/x/p", papel: "supervisor", sessao: "sup_nasc", especialista: PLANNER }),
    nasc({ pasta: "/tmp/teste", papel: "supervisor", sessao: "sup_tmp", especialista: PY }), // linha de teste da Fábrica: ignorada
    "linha quebrada",
  ].join("\n"));
  writeFileSync(join(repo, "factory", "runs.jsonl"), [
    linha("fechada", "sup", 400, [{ papel: "supervisor", especialista: GENAI }, { papel: "worker", especialista: BP }], [{ pasta: wt("ex_a"), sessao: "ex_a", especialista: BP }]),
    linha("vazia", "sup0", 500, [{ papel: "supervisor", especialista: GENAI }]),
    linha("velha", "sup_div", 100, [{ papel: "supervisor", especialista: PLANNER }]),
    linha("nova", "sup_div", 300, [{ papel: "supervisor", especialista: GENAI }]),
    linha("tmp", "sup_tmp", 100, [{ papel: "supervisor", especialista: GENAI }]),
    linha("semsup", "sup_vazio", 100, [{ papel: "worker", especialista: BP }]),
  ].join(""));
  const { db } = await ingest(config(dir, { factory_repos: [repo], nascimentos: reg }));
  const fonte = (ext: string) => {
    const r = db.raw.prepare("SELECT fontes FROM run WHERE external_id = ?").get(ext) as any;
    return r?.fontes ? JSON.parse(r.fontes).especialista.fonte : null;
  };
  return { db, fonte };
}

describe("especialista de todo agente", () => {
  test("agent-setting do transcript: nome certo, fonte 0, vence o registro, o último valor vale", async () => {
    const { db, fonte } = await monta();
    expect(nodeOf(db, "aberta")).toMatchObject({ especialista: "jesus-cristo", catalogo: "outro" });
    expect(fonte("aberta")).toBe("0");
    expect(nodeOf(db, "dois").especialista).toBe(BP);
    // o registro de nascimento diz python-developer; o que rodou de fato foi o agent-setting
    expect(nodeOf(db, "diverge")).toMatchObject({ especialista: BP, catalogo: "Fábrica" });
    expect(fonte("diverge")).toBe("0");
    db.close();
  });

  test("supervisor leva o especialista com uma folha aberta, com 0 workers, pela linha mais recente ou pelo nascimento", async () => {
    const { db, fonte } = await monta();
    expect(nodeOf(db, "sup")).toMatchObject({ papel: "supervisor", especialista: GENAI });
    expect(fonte("sup")).toBe("3");
    expect(nodeOf(db, "sup0")).toMatchObject({ papel: "supervisor", especialista: GENAI });
    expect(nodeOf(db, "sup_div").especialista).toBe(GENAI);
    // sem linha no runs.jsonl, o nascimento do supervisor; linha com pasta em /tmp não vale e a do runs.jsonl aparece
    expect(nodeOf(db, "sup_nasc")).toMatchObject({ papel: "supervisor", especialista: PLANNER });
    expect(fonte("sup_nasc")).toBe("5");
    expect(nodeOf(db, "sup_tmp").especialista).toBe(GENAI);
    db.close();
  });

  test("papel: skill fabrica e supervisor_sessao são supervisor, também sem workers", async () => {
    const { db } = await monta();
    expect(nodeOf(db, "fabrica_skill").papel).toBe("supervisor");
    expect(nodeOf(db, "sup_vazio").papel).toBe("supervisor");
    expect(nodeOf(db, "solta").papel).toBe("agente");
    db.close();
  });

  test("sem especialista, a tela diz o que a sessão é: nunca 'não declarado', nunca inventa nome", async () => {
    const { db } = await monta();
    const v = nodeOf(db, "sup_vazio");
    expect(v.especialista).toBeNull();
    expect(especialistaRotulo(v)).toBe("supervisor da Fábrica");
    expect(especialistaRotulo(nodeOf(db, "solta"))).toBe("conversa direta, sem especialista");
    for (const ext of ["solta", "sup_vazio", "aberta"]) expect(especialistaRotulo(nodeOf(db, ext))).not.toMatch(/não declarado/i);
    db.close();
  });

  test("rótulo do catálogo: Fábrica no lugar de Mirante", () => {
    for (const v of [BP, "especialista-telas", "especialista-dados-ts"]) expect(catalogOf(v, "3")).toBe("Fábrica");
    expect(especialistaRotulo({ especialista: BP, catalogo: "Fábrica" })).toBe(`${BP} (Fábrica)`);
    expect(especialistaRotulo({ especialista: null, catalogo: null })).toBe("conversa direta, sem especialista");
  });
});

describe("nome da caixa: onde só havia 'agente'", () => {
  test("raiz sem filhos mostra o nome curto do especialista; sem ele, chamada direta ou conversa direta; nunca só 'agente'", async () => {
    const dir = tmp();
    const S = (n: string, extra: any[]) => writeLines(join(dir, "claude", "p", `${n}.jsonl`), sessao(n, 0, undefined, undefined, extra));
    S("com", [setting("com", PY)]);
    S("chamada", [{ type: "derived-from", sessions: [{ type: "claude_code_session", id: "pai-x", via: "subprocess" }], sessionId: "chamada" }]);
    S("conversa", []);
    const { db } = await ingest(config(dir));
    const rotulo = (e: string) => (lib as any).rotuloPapel?.(nodeOf(db, e));
    expect(nodeOf(db, "com").papel).toBe("agente");
    expect(rotulo("com")).toBe("python-developer");
    expect(rotulo("chamada")).toBe("chamada direta");
    expect(rotulo("conversa")).toBe("conversa direta");
    for (const e of ["com", "chamada", "conversa"]) expect(rotulo(e)).not.toBe("agente");
    db.close();
  });
  test("outros papéis não mudam", () => {
    expect((lib as any).rotuloPapel?.({ papel: "worker", especialista: PY, semEspecialista: null })).toBe("worker");
  });
});

describe("o banco guarda o que a rodada seguinte usa", () => {
  test("derived-from: sessão e via ficam numa coluna, sem ligar nada", async () => {
    const dir = tmp();
    writeLines(join(dir, "claude", "p", "filha.jsonl"), sessao("filha", 0, undefined, undefined, [
      { type: "derived-from", sessions: [{ type: "claude_code_session", id: "pai-x", via: "subprocess" }], sessionId: "filha" },
    ]));
    const { db } = await ingest(config(dir));
    const r = db.raw.prepare("SELECT * FROM run WHERE external_id = 'filha'").get() as any;
    expect(r.aberto_por).toBeTruthy();
    expect(JSON.parse(r.aberto_por)).toEqual([{ id: "pai-x", via: "subprocess" }]);
    expect(db.raw.prepare("SELECT count(*) AS n FROM edge").get()).toEqual({ n: 0 });
    db.close();
  });
});
