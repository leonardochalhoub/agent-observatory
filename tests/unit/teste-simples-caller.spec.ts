import { afterEach, beforeEach, expect, test, vi } from "vitest";

type Reply = Record<string, unknown>;
type Falha = { falha: true; corpo: Reply };

const synthetic = vi.hoisted(() => ({ calls: [] as Array<{ args: string[]; options: { timeout?: number } }>, replies: [] as Array<Reply | Falha | { morto: true }> }));

// Resposta { falha, corpo } simula saída não zero: o erro chega com o JSON no stdout.
// Resposta { morto: true } simula o prazo do execFile estourando: Node mata o processo com SIGTERM e não põe code ETIMEDOUT.
vi.mock("node:child_process", () => ({
  execFile: (_bin: string, args: string[], options: { timeout?: number }, callback: (error: Error | null, stdout: string) => void) => {
    const stdin = {
      on: () => stdin,
      end: () => {
        synthetic.calls.push({ args: [...args], options: { ...options } });
        const queued = synthetic.replies.shift() ?? { ok: false, result: {} };
        if ("morto" in queued) callback(Object.assign(new Error("Command failed"), { killed: true, signal: "SIGTERM", code: null }), "");
        else if ("falha" in queued) callback(Object.assign(new Error("Command failed"), { code: 1 }), JSON.stringify(queued.corpo));
        else callback(null, JSON.stringify(queued));
      },
    };
    return { stdin };
  },
}));
vi.mock("../../src/server/config", () => ({ loadConfig: () => ({ orca_bin: "orca-sintetico" }) }));

import { executaPergunta } from "../../src/server/teste-simples";
const PASTA = "/srv/loja-aurora/pasta";
const TITULO = "Teste Simples · prévia";
const pergunta = { em: "2026-12-27T00:00:00Z", pergunta: "Pergunta sintética." };
const falhaCli = (corpo: Reply): Falha => ({ falha: true, corpo });
const erroSelecao = { ok: false, error: { code: "selector_not_found", message: "No Orca workspace contains /home/fulano/x" } };
const terminais = (...lista: Array<Record<string, unknown>>): Reply => ({ ok: true, result: { terminals: lista } });
const chamada = (...prefixo: string[]) => synthetic.calls.find((c) => prefixo.every((p, i) => c.args[i] === p));
const valorDo = (args: string[], flag: string) => args[args.indexOf(flag) + 1];

beforeEach(() => {
  synthetic.calls.length = 0;
  synthetic.replies.length = 0;
  vi.stubEnv("OBS_TESTE_SIMPLES_FROM", "term_morto");
});
afterEach(() => vi.unstubAllEnvs());

test("reaproveita o terminal vivo com o título do Teste Simples e ignora OBS_TESTE_SIMPLES_FROM", async () => {
  vi.stubEnv("OBS_TESTE_SIMPLES_WORKTREE", PASTA);
  synthetic.replies.push(terminais({ handle: "term_aurora-1", title: TITULO, connected: true, writable: true }));

  await executaPergunta(pergunta);

  expect(chamada("terminal", "list")?.args).toEqual(["terminal", "list", "--worktree", `path:${PASTA}`, "--json"]);
  const inicio = chamada("orchestration", "worker-start")!;
  expect(valorDo(inicio.args, "--from")).toBe("term_aurora-1");
  expect(valorDo(inicio.args, "--worktree")).toBe(`path:${PASTA}`);
  expect(chamada("terminal", "create")).toBeUndefined();
});

test("cria terminal com o título do Teste Simples quando nenhum vivo existe e usa o handle novo", async () => {
  vi.stubEnv("OBS_TESTE_SIMPLES_WORKTREE", PASTA);
  delete process.env.OBS_TESTE_SIMPLES_FROM;
  const morto = { handle: "term_aurora-1", title: TITULO, connected: false, writable: true };
  const outro = { handle: "term_aurora-3", title: "Outro terminal", connected: true, writable: true };
  synthetic.replies.push(terminais(morto, outro), { ok: true, result: { terminal: { handle: "term_aurora-2" } } });

  await executaPergunta(pergunta);

  expect(chamada("terminal", "create")?.args).toEqual(["terminal", "create", "--worktree", `path:${PASTA}`, "--title", TITULO, "--json"]);
  expect(valorDo(chamada("orchestration", "worker-start")!.args, "--from")).toBe("term_aurora-2");
});

test("código selector_not_found do worker-start aparece no motivo, sem caminho pessoal", async () => {
  synthetic.replies.push(falhaCli(erroSelecao));

  const registro = await executaPergunta(pergunta);

  expect(registro.estado).toBe("falhou");
  expect(registro.motivo).toContain("selector_not_found");
  expect(registro.motivo).not.toContain("/home");
  expect(registro.motivo).not.toContain("fulano");
});

test("código de erro que não é identificador simples não entra no motivo", async () => {
  synthetic.replies.push(falhaCli({ ok: false, error: { code: "/home/fulano segredo", message: "Comando recusado" } }));

  const registro = await executaPergunta(pergunta);

  expect(registro.estado).toBe("falhou");
  expect(registro.motivo).not.toContain("/home/fulano segredo");
  expect(registro.motivo).not.toContain("fulano");
});

test("falha ao listar terminais do chamador para antes do worker-start", async () => {
  vi.stubEnv("OBS_TESTE_SIMPLES_WORKTREE", PASTA);
  synthetic.replies.push(falhaCli(erroSelecao));

  const registro = await executaPergunta(pergunta);

  expect(registro.estado).toBe("falhou");
  expect(registro.motivo).toContain("terminal do chamador");
  expect(registro.motivo).toContain("selector_not_found");
  expect(chamada("orchestration", "worker-start")).toBeUndefined();
});

test("worker-start e terminal create esperam pelo menos 60 s", async () => {
  vi.stubEnv("OBS_TESTE_SIMPLES_WORKTREE", PASTA);
  synthetic.replies.push(terminais(), { ok: true, result: { terminal: { handle: "term_aurora-2" } } });

  await executaPergunta(pergunta);

  expect(chamada("terminal", "create")!.options.timeout).toBeGreaterThanOrEqual(60000);
  expect(chamada("orchestration", "worker-start")!.options.timeout).toBeGreaterThanOrEqual(60000);
});

test("comando morto por prazo vira timeout", async () => {
  synthetic.replies.push({ morto: true });

  const registro = await executaPergunta(pergunta);

  expect(registro.estado).toBe("timeout");
  expect(registro.motivo).toContain("tempo limite");
});
