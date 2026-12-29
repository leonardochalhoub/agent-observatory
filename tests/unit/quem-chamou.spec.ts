// F21 folha 2 quem-chamou: todo agente aberto por outro diz quem o chamou e com que especialista. Três provas novas: o anúncio da Orca em
// JSON, a conversa de bot citada no pedido e o `derived-from` do transcript. Fixtures sintéticas no formato real.
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { loadConfig } from "../../src/server/config";
import { derive } from "../../src/server/derive";
import { listRuns, runTree, totalMetric } from "../../src/server/metrics";
import { asstRow, config, ingest, tmp, userRow, writeLines } from "./helpers";

const at = (s: number) => new Date(Date.UTC(2026, 11, 22, 23, 0, 0) + s * 1000).toISOString();
const PY = "agentspec:python:python-developer";
const CONVERSA = "11111111-2222-3333-4444-555555555555";
const OUTRA = "99999999-2222-3333-4444-555555555555";
const BORN = 100;

/** Comando no segundo `s`, com o resultado `dura` segundos depois; `null`: ainda em curso. */
const comando = (session: string, s: number, saida: string | null, dura = 20) => [
  { ...asstRow(session, at(s), `${session}-${s}`, "claude-x", 1, 1), message: { id: `${session}-${s}`, model: "claude-x", content: [{ type: "tool_use", id: `${session}-${s}`, name: "Bash", input: { command: "x" } }] } },
  ...(saida === null ? [] : [{ ...userRow(session, at(s + dura), "", s), message: { role: "user", content: [{ type: "tool_result", tool_use_id: `${session}-${s}`, content: saida }] } }]),
];
const pedido = (id: string, tarefa = "", conversa = CONVERSA) =>
  `You are working inside Orca. You are a dispatched worker.\nYour coordinator's Orca session ID is: orca_session_id:${conversa}\n--task-id task_1 --dispatch-id ${id}\n=== TASK ===\n${tarefa}`;

/** Escreve as sessões ({nome: linhas}; `pasta` troca o cwd), ingere e deriva com o que a Orca conta dos bots. */
async function cena(sessoes: Record<string, { pasta?: string; linhas: Record<string, unknown>[] }>) {
  const dir = tmp();
  for (const [nome, { pasta, linhas }] of Object.entries(sessoes)) writeLines(join(dir, "claude", "p", `${nome}.jsonl`), linhas.map((l) => ({ ...l, sessionId: nome, ...(pasta && { cwd: pasta }) })));
  const cfg = config(dir);
  const { db } = await ingest(cfg);
  const orca = { chats: { [CONVERSA]: "Bot de Teste" }, goneChats: [], worktrees: [{ id: "b", path: "/r/bot", parent: null, bot: "Bot de Teste" }] };
  derive(db, loadConfig(cfg), orca);
  const runs = new Map(listRuns(db).map((r) => [r.externalId, r]));
  const de = new Map([...runs.values()].map((r) => [r.id, r.externalId]));
  const ligacoes = (db.raw.prepare("SELECT from_id AS f, to_id AS t, inferred AS i FROM edge WHERE kind = 'spawn'").all() as { f: number; t: number; i: number }[]).map((e) => `${de.get(e.f)}>${de.get(e.t)}${e.i ? " (inferida)" : ""}`).sort();
  return { db, runs, ligacoes, id: (n: string) => runs.get(n)!.id };
}
const worker = (id: string, tarefa = "", conversa = CONVERSA) => ({ pasta: "/r/w", linhas: [userRow("w", at(BORN), pedido(id, tarefa, conversa)), asstRow("w", at(BORN + 5), "w1", "claude-x", 7, 3)] });
const chamador = (...linhas: Record<string, unknown>[]) => ({ pasta: "/r/main", linhas: [userRow("m", at(0), "vai"), ...linhas] });
const bot = (nome: string, ...linhas: Record<string, unknown>[]) => ({ pasta: "/r/bot", linhas: [userRow(nome, at(0), "oi"), asstRow(nome, at(1), `${nome}-0`, "claude-x", 1, 1), ...linhas] });

describe("anúncio da Orca em JSON", () => {
  const json = (o: object) => JSON.stringify(o);
  for (const [nome, saida, liga] of [
    ["compacto", (id: string) => json({ ok: true, result: { taskId: "task_1", dispatchId: id, state: "ready", agent: "claude" } }), true],
    ["em várias linhas", (id: string) => JSON.stringify({ result: { dispatchId: id, runId: null, state: "ready" } }, null, 2), true],
    ["com o estado antes do id", (id: string) => json({ state: "ready", dispatchId: id }), true],
    ["com o estado de outro objeto", (id: string) => json({ a: { dispatchId: id, state: "failed" }, b: { dispatchId: "ctx_ffff", state: "ready" } }), false],
    ["de outro despacho", (id: string) => json({ dispatchId: `${id}0`, state: "ready" }), false],
  ] as const)
    test(`QC-1 ${nome}: ${liga ? "liga" : "não liga"}`, async () => {
      const { ligacoes } = await cena({ w: worker("ctx_a1", "", OUTRA), m: chamador(...comando("m", 90, saida("ctx_a1"))) });
      expect(ligacoes).toEqual(liga ? ["m>w"] : []);
    });
});

describe("conversa de bot citada no pedido", () => {
  test("QC-2 uma só sessão do bot com comando em curso quando o worker nasceu: liga, como inferida", async () => {
    const { ligacoes, runs } = await cena({ w: worker("ctx_a1"), b1: bot("b1", ...comando("b1", 90, "ok")), b2: bot("b2", ...comando("b2", 10, "ok", 5)) });
    expect(ligacoes).toEqual(["b1>w (inferida)"]);
    expect(runs.get("w")!.child).toBe(true);
  });
  test("QC-2b comando que ainda não voltou também conta", async () => {
    expect((await cena({ w: worker("ctx_a1"), b1: bot("b1", ...comando("b1", 95, null)) })).ligacoes).toEqual(["b1>w (inferida)"]);
  });
  test("QC-3 duas sessões do bot com comando em curso: não escolhe", async () => {
    expect((await cena({ w: worker("ctx_a1"), b1: bot("b1", ...comando("b1", 90, "ok")), b2: bot("b2", ...comando("b2", 92, "ok")) })).ligacoes).toEqual([]);
  });
  test("QC-4 sem comando em curso, com o comando cedo demais ou de conversa desconhecida: não liga", async () => {
    expect((await cena({ w: worker("ctx_a1"), b1: bot("b1") })).ligacoes).toEqual([]);
    expect((await cena({ w: worker("ctx_a1"), b1: bot("b1", ...comando("b1", 39, "ok", 70)) })).ligacoes).toEqual([]);
    expect((await cena({ w: worker("ctx_a1"), b1: bot("b1", ...comando("b1", 80, "ok", 10)) })).ligacoes).toEqual([]);
    expect((await cena({ w: worker("ctx_a1", "", OUTRA), b1: bot("b1", ...comando("b1", 90, "ok")) })).ligacoes).toEqual([]);
  });
  test("QC-5 o anúncio do despacho vale mais que a conversa", async () => {
    const { ligacoes } = await cena({ w: worker("ctx_a1"), b1: bot("b1", ...comando("b1", 90, "ok")), m: chamador(...comando("m", 90, "dispatchId=ctx_a1 state=ready")) });
    expect(ligacoes).toEqual(["m>w"]);
  });
});

describe("sessão que diz quem a abriu", () => {
  const abriu = (id: string, via: string) => ({ type: "derived-from", sessions: [{ type: "claude_code_session", id, via }] });
  const filha = (...de: Record<string, unknown>[]) => ({ pasta: "/r/f", linhas: [...de, userRow("f", at(BORN), "faça"), asstRow("f", at(BORN + 1), "f1", "claude-x", 5, 5)] });
  test("QC-6 por subprocesso liga; compactar, retomar, mudar de máquina ou origem fora do banco, não", async () => {
    expect((await cena({ f: filha(abriu("m", "subprocess")), m: chamador() })).ligacoes).toEqual(["m>f"]);
    for (const via of ["compact", "resume", "teleport"]) expect((await cena({ f: filha(abriu("m", via)), m: chamador() })).ligacoes, via).toEqual([]);
    expect((await cena({ f: filha(abriu("sumiu", "subprocess")), m: chamador() })).ligacoes).toEqual([]);
  });
  test("QC-7 quem já está ligada não muda, e um ciclo não trava nem liga", async () => {
    const linhas = [abriu("b1", "subprocess"), ...worker("ctx_a1", "", OUTRA).linhas];
    expect((await cena({ w: { pasta: "/r/w", linhas }, b1: bot("b1"), m: chamador(...comando("m", 90, "dispatchId=ctx_a1 state=ready")) })).ligacoes).toEqual(["m>w"]);
    const ciclo = await cena({ x: { linhas: [abriu("y", "subprocess"), userRow("x", at(0), "a")] }, y: { linhas: [abriu("x", "subprocess"), userRow("y", at(1), "b")] } });
    expect(ciclo.ligacoes).toHaveLength(1);
  });
  test("QC-8 o total do painel não muda, e a árvore de quem abriu cresce só o que a filha custa", async () => {
    const solta = await cena({ f: filha(), m: chamador(asstRow("m", at(2), "m1", "claude-x", 11, 1)) });
    const ligada = await cena({ f: filha(abriu("m", "subprocess")), m: chamador(asstRow("m", at(2), "m1", "claude-x", 11, 1)) });
    expect(totalMetric(ligada.db).tokens.total).toBe(totalMetric(solta.db).tokens.total);
    const tokens = (c: typeof solta, n: string) => runTree(c.db, c.id(n)).total.tokens.total!;
    expect(tokens(ligada, "m") - tokens(solta, "m")).toBe(tokens(solta, "f"));
  });
});

describe("papel e especialista do pedido", () => {
  const no = (c: Awaited<ReturnType<typeof cena>>, n = "w") => runTree(c.db, c.id(n)).nodes.find((x) => x.externalId === n)!;
  test("QC-9 a primeira linha da tarefa nomeia o especialista; sozinho na tela, o worker é worker", async () => {
    const n = no(await cena({ w: worker("ctx_a1", `\nPapel: worker Davi | ${PY}; leia a definição dele e atue como tal.\n\nFaça x`) }));
    expect([n.papel, n.especialista, n.catalogo]).toEqual(["worker", PY, "AgentSpec"]);
  });
  test("QC-10 supervisor nomeado no pedido é supervisor, também sem workers", async () => {
    const n = no(await cena({ w: worker("ctx_a1", "Papel: supervisor Caio | agentspec:architect:genai-architect; leia") }));
    expect([n.papel, n.especialista]).toEqual(["supervisor", "agentspec:architect:genai-architect"]);
  });
  test("QC-11 sem a linha, ou com ela citada no meio da tarefa, é supervisor que não disse a especialidade", async () => {
    for (const tarefa of ["Faça x", `Faça x\nPapel: worker Davi | ${PY}`]) {
      const n = no(await cena({ w: worker("ctx_a1", tarefa) }));
      expect([n.papel, n.especialista, n.semEspecialista], tarefa).toEqual(["supervisor", null, "abriu sem dizer a especialidade"]);
    }
  });
  test("QC-12 o agente com que a sessão abriu vale mais que a linha do pedido", async () => {
    const w = worker("ctx_a1", `Papel: worker Davi | ${PY}`);
    const n = no(await cena({ w: { ...w, linhas: [{ type: "agent-setting", agentSetting: "especialista-telas" }, ...w.linhas] } }));
    expect(n.especialista).toBe("especialista-telas");
  });
});

describe("chamado sem supervisor", () => {
  const parte = (c: Awaited<ReturnType<typeof cena>>) => listRuns(c.db, { page: { id: c.id("w"), limit: 1 } }).runs[0]!.parte!;
  test("QC-13 worker chamado direto por um bot diz isso; chamado por um supervisor, ou sendo supervisor, não", async () => {
    const direto = parte(await cena({ w: worker("ctx_a1", "Papel: worker Davi | x"), b1: bot("b1", ...comando("b1", 90, "ok")) }));
    expect([direto.label, direto.semSupervisor]).toEqual(["Bot de Teste", true]);
    const supervisor = await cena({ w: worker("ctx_a1", "Papel: supervisor Caio | x"), b1: bot("b1", ...comando("b1", 90, "ok")) });
    expect(parte(supervisor).semSupervisor).toBe(false);
    const porSupervisor = await cena({
      w: worker("ctx_a1", "Papel: worker Davi | x", OUTRA),
      m: { pasta: "/r/s", linhas: [userRow("m", at(10), pedido("ctx_b2", "Papel: supervisor Caio | x", OUTRA)), ...comando("m", 90, "dispatchId=ctx_a1 state=ready")] },
    });
    expect(porSupervisor.ligacoes).toEqual(["m>w"]);
    expect(parte(porSupervisor).semSupervisor).toBe(false);
  });
  test("QC-14 quem recebeu trabalho sem papel escrito e chama outros faz o papel de supervisor: nem ele nem o worker levam o aviso", async () => {
    const c = await cena({
      w: { pasta: "/r/w", linhas: [userRow("w", at(BORN), pedido("ctx_a1")), ...comando("w", 290, "dispatchId=ctx_b2 state=ready")] },
      n: { pasta: "/r/n", linhas: [userRow("n", at(300), pedido("ctx_b2", "", OUTRA))] },
      b1: bot("b1", ...comando("b1", 90, "ok")),
    });
    expect(c.ligacoes).toEqual(["b1>w (inferida)", "w>n"]);
    expect(parte(c).semSupervisor).toBe(false);
    expect(listRuns(c.db, { page: { id: c.id("n"), limit: 1 } }).runs[0]!.parte!.semSupervisor).toBe(false);
  });
});

describe("o WORKER não fica solto quando outra sessão lista o despacho dele", () => {
  const SUP = "22222222-2222-3333-4444-555555555555";
  /** O preâmbulo do SUPERVISOR diz o id da conversa dele: é o coordenador que o WORKER dele cita. */
  const supervisor = (...linhas: Record<string, unknown>[]) => ({
    pasta: "/r/s",
    linhas: [userRow("s", at(50), pedido("ctx_b2", `Papel: SUPERVISOR Caio | ${PY}`, OUTRA).replace("--task-id", `Your Orca session ID is: orca_session_id:${SUP}\n--task-id`)), ...linhas],
  });
  const filho = worker("ctx_a1", `Papel: worker Davi | ${PY}`, SUP);
  const lista = (id: string) => `dispatchId=${id} taskId=task_1 state=ready outcome=in_progress liveness=live agent=claude/claude-x`;

  test("QC-14 o coordenador do pedido é quem abriu, mesmo com o anúncio repetido por outra sessão", async () => {
    const recibo = "dispatchId=ctx_a1 taskId=task_1 runId=run_1 state=ready agent=claude";
    const c = await cena({ w: filho, s: supervisor(...comando("s", 90, recibo)), m: chamador(...comando("m", 70, recibo, 40)) });
    expect(c.ligacoes).toContain("s>w");
  });
  test("QC-15 linha de worker-list não é anúncio de criação: quem só listou não vira candidato", async () => {
    const c = await cena({
      w: worker("ctx_a1", "", OUTRA),
      m: chamador(...comando("m", 90, "dispatchId=ctx_a1 taskId=task_1 runId=run_1 state=ready agent=claude")),
      n: { pasta: "/r/n", linhas: [userRow("n", at(0), "vai"), ...comando("n", 70, lista("ctx_a1"), 40)] },
    });
    expect(c.ligacoes).toEqual(["m>w"]);
  });
  test("QC-15b recibo seguido da lista do mesmo despacho continua sendo um anúncio", async () => {
    const saida = `dispatchId=ctx_a1 taskId=task_1 runId=run_1 state=ready agent=claude\nNext: espere.\n${lista("ctx_a1")}`;
    expect((await cena({ w: worker("ctx_a1", "", OUTRA), m: chamador(...comando("m", 90, saida)) })).ligacoes).toEqual(["m>w"]);
  });
  test("QC-16 a linha Papel vale em maiúsculas e sem nome", async () => {
    for (const [linha, papel] of [[`Papel: SUPERVISOR Davi | ${PY}`, "supervisor"], [`Papel: SUPERVISOR | ${PY}`, "supervisor"], [`Papel: WORKER | ${PY}`, "worker"]] as const) {
      const c = await cena({ w: worker("ctx_a1", linha) });
      const n = runTree(c.db, c.id("w")).nodes.find((x) => x.externalId === "w")!;
      expect([n.papel, n.especialista], linha).toEqual([papel, PY]);
    }
  });
});
