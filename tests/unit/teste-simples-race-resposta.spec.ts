import { afterEach, beforeEach, expect, test, vi } from "vitest";

// Rascunho (spec 425): o worker_done chega antes do texto final do assistente no transcrito Codex.
// A primeira leitura do worker tem só a chamada de ferramenta (worker_done) e o retorno dela;
// a resposta final aparece na leitura seguinte. Hoje o servidor falha nessa primeira leitura.

type Effect = { id: string; kind: string; action?: string; state?: string; sessionId?: string };
type WorkerShow = {
  ok: true;
  result: {
    dispatch: { id: string; status: string; assigneeHandle: string };
    worker: { dispatchId: string; state: string; agentTerminalHandle: string; effects: Effect[] };
  };
};
type Reply = Record<string, unknown>;
type TranscriptBlock = { type?: string; text?: string; name?: string; input?: unknown };
type TranscriptMessage = { role: string; text?: string; blocks?: TranscriptBlock[] };
type Chamada = { bin: string; args: string[]; stdin: string };

const synthetic = vi.hoisted(() => ({ calls: [] as Chamada[] }));

vi.mock("node:child_process", () => ({
  execFile: (
    bin: string,
    args: string[],
    _options: unknown,
    callback: (error: Error | null, stdout: string) => void,
  ) => {
    const stdin = {
      on: () => stdin,
      end: (content: string) => {
        synthetic.calls.push({ bin, args: [...args], stdin: content });
        const reply = responde(args);
        callback(null, JSON.stringify(reply));
      },
    };
    return { stdin };
  },
}));
vi.mock("../../src/server/config", () => ({ loadConfig: () => ({ orca_bin: "orca-sintetico" }) }));

import { executaPergunta } from "../../src/server/teste-simples";

// Projeção recortada de worker-show --json --full (forma real: dispatch completed, worker succeeded).
const capturedSuccess: WorkerShow = {
  ok: true,
  result: {
    dispatch: { id: "dispatch_redacted", status: "completed", assigneeHandle: "term_redacted-handle" },
    worker: {
      dispatchId: "dispatch_redacted",
      state: "succeeded",
      agentTerminalHandle: "term_redacted-handle",
      effects: [
        { id: "term_redacted-handle", kind: "terminal", action: "created" },
        { id: "term_redacted-handle", kind: "dispatch_input", state: "accepted" },
      ],
    },
  },
};

const WORKER = "worker_synthetic";
const SUPERVISOR = "supervisor_synthetic";
const RESPOSTA = "Resposta sintética final do especialista.";
const FERRAMENTA = "Saída sintética de ferramenta que não pode virar resposta.";

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const relink = (capture: WorkerShow, id: string): WorkerShow => {
  const value = clone(capture);
  value.result.dispatch.id = id;
  value.result.worker.dispatchId = id;
  return value;
};
const workerRead = (messages: TranscriptMessage[]): Reply => ({
  ok: true,
  result: { transcript: { messages } },
});
const nonceFromPrompt = (): string =>
  synthetic.calls[0]?.stdin.match(/OBS_TSD_([a-f0-9]{20})_WORKER_DISPATCH=<id>/)?.[1] ?? "";
const markerTranscript = (workerId: string, nonce: string): Reply => {
  const pair = `OBS_TSD_${nonce}_WORKER_DISPATCH=${workerId}\nOBS_TSD_${nonce}_WORKER_SPECIALIST=math-proof-worker`;
  return workerRead([
    { role: "assistant", blocks: [{ type: "text", text: `Papel: worker Nina | math-proof-worker\n${pair}\n${pair}` }] },
  ]);
};
// Forma do Codex na primeira leitura: usuário, chamada de ferramenta (role assistant), retorno (role tool).
const leituraSemTextoFinal = (): Reply =>
  workerRead([
    { role: "user", blocks: [{ type: "text", text: "Pergunta sintética do preâmbulo." }] },
    { role: "assistant", blocks: [{ type: "tool-call", name: "exec", input: { cmd: "orca sintetico" } }] },
    { role: "tool", blocks: [{ type: "tool-result", text: FERRAMENTA }] },
  ]);
// Segunda leitura: mesma sequência com o texto final do assistente no fim.
const leituraComTextoFinal = (): Reply =>
  workerRead([
    { role: "user", blocks: [{ type: "text", text: "Pergunta sintética do preâmbulo." }] },
    { role: "assistant", blocks: [{ type: "tool-call", name: "exec", input: { cmd: "orca sintetico" } }] },
    { role: "tool", blocks: [{ type: "tool-result", text: FERRAMENTA }] },
    { role: "assistant", blocks: [{ type: "text", text: RESPOSTA }] },
  ]);

let leiturasDoWorker = 0;

// Respostas por argumento, não por ordem: o teste não depende de quantas leituras o laço faz antes.
function responde(args: string[]): Reply {
  const alvo = args[args.indexOf("--dispatch") + 1] ?? "";
  if (!args.includes("--dispatch")) return { ok: true, result: { dispatchId: SUPERVISOR } };
  const leitura = args.includes("worker-read");
  if (alvo === SUPERVISOR) {
    return leitura ? markerTranscript(WORKER, nonceFromPrompt()) : (relink(capturedSuccess, SUPERVISOR) as unknown as Reply);
  }
  if (alvo === WORKER) {
    if (!leitura) return relink(capturedSuccess, WORKER) as unknown as Reply;
    leiturasDoWorker += 1;
    return leiturasDoWorker === 1 ? leituraSemTextoFinal() : leituraComTextoFinal();
  }
  return { ok: false, result: {} };
}

beforeEach(() => {
  synthetic.calls.length = 0;
  leiturasDoWorker = 0;
  vi.stubEnv("OBS_TESTE_SIMPLES_FROM", "orca_session_id:caller-preview-synthetic");
});
afterEach(() => vi.unstubAllEnvs());

test("worker_done antes do texto final: a resposta vem da leitura seguinte, não vira falha", async () => {
  const registro = await executaPergunta({ em: "2026-12-27T00:00:00Z", pergunta: "Pergunta sintética." });

  expect(leiturasDoWorker).toBeGreaterThanOrEqual(2);
  expect(registro.estado).toBe("concluido");
  expect(registro.motivo).toBeNull();
  expect(registro.resposta).toContain(RESPOSTA);
  expect(registro.resposta).not.toContain(FERRAMENTA);
}, 15_000);
