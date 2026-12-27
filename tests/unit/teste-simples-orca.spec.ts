import { afterEach, beforeEach, expect, test, vi } from "vitest";

type Effect = { id: string; kind: string; action?: string; state?: string; sessionId?: string };
type WorkerShow = {
  ok: true;
  result: {
    dispatch: { id: string; status: string; assigneeHandle: string };
    worker: { dispatchId: string; state: string; agentTerminalHandle: string; effects: Effect[] };
  };
};
type Reply = Record<string, unknown>;
type TranscriptMessage = { role: string; text?: string; blocks?: Array<{ type?: string; text?: string }> };
type Chamada = { bin: string; args: string[]; stdin: string };

const synthetic = vi.hoisted(() => ({ calls: [] as Chamada[], replies: [] as Array<Reply | (() => Reply)> }));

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
        const queued = synthetic.replies.shift() ?? { ok: false, result: {} };
        const reply = typeof queued === "function" ? queued() : queued;
        callback(null, JSON.stringify(reply));
      },
    };
    return { stdin };
  },
}));
vi.mock("../../src/server/config", () => ({ loadConfig: () => ({ orca_bin: "orca-sintetico" }) }));

import { executaPergunta } from "../../src/server/teste-simples";

// Projeções recortadas de worker-show --json --full de execuções reais.
// IDs de dispatch, terminal e sessão foram redigidos mantendo as igualdades observadas.
const capturedFailure: WorkerShow = {
  ok: true,
  result: {
    dispatch: { id: "dispatch_redacted", status: "failed", assigneeHandle: "term_redacted-handle" },
    worker: {
      dispatchId: "dispatch_redacted",
      state: "failed",
      agentTerminalHandle: "term_redacted-handle",
      effects: [
        { id: "term_redacted-handle", kind: "terminal", action: "created" },
        { id: "term_redacted-handle", kind: "dispatch_input", state: "accepted" },
      ],
    },
  },
};
const capturedActive: WorkerShow = {
  ok: true,
  result: {
    dispatch: { id: "dispatch_redacted", status: "dispatched", assigneeHandle: "structworker_redacted-handle" },
    worker: {
      dispatchId: "dispatch_redacted",
      state: "ready",
      agentTerminalHandle: "structworker_redacted-handle",
      effects: [
        { id: "structworker_redacted-handle", kind: "terminal", action: "created", sessionId: "session_redacted" },
        { id: "structworker_redacted-handle", kind: "dispatch_input", state: "accepted" },
      ],
    },
  },
};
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

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const relink = (capture: WorkerShow, id: string): WorkerShow => {
  const value = clone(capture);
  value.result.dispatch.id = id;
  value.result.worker.dispatchId = id;
  return value;
};
const receipt = (id: string): Reply => ({ ok: true, result: { dispatchId: id } });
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
const startIdFrom = (args: string[]): string => args[args.indexOf("--from") + 1] ?? "";

beforeEach(() => {
  synthetic.calls.length = 0;
  synthetic.replies.length = 0;
  vi.stubEnv("OBS_TESTE_SIMPLES_FROM", "orca_session_id:caller-preview-synthetic");
  vi.stubEnv("ORCA_TERMINAL_HANDLE", "term_server-env-synthetic");
  vi.stubEnv("ORCA_AGENT_SESSION_ID", "raw-session-synthetic");
});
afterEach(() => vi.unstubAllEnvs());

test("caller de terminal usa o handle completo; worker-show real prova início antes de encerrar em falha", async () => {
  vi.stubEnv("OBS_TESTE_SIMPLES_FROM", "term_redacted-handle");
  synthetic.replies.push(receipt("supervisor_synthetic"), relink(capturedFailure, "supervisor_synthetic"));

  const registro = await executaPergunta({ em: "2026-12-27T00:00:00Z", pergunta: "Pergunta sintética sem instruções operacionais." });

  expect(startIdFrom(synthetic.calls[0]!.args)).toBe("term_redacted-handle");
  expect(startIdFrom(synthetic.calls[0]!.args)).not.toBe("term_server-env-synthetic");
  expect(startIdFrom(synthetic.calls[0]!.args)).not.toBe("raw-session-synthetic");
  expect(synthetic.calls[0]!.stdin).toContain("Em chat, use como --from o orca_session_id:... completo do preâmbulo desta própria sessão de supervisor. Em terminal, prevalece o handle completo term_... que consta no --from do worker_done do preâmbulo ou ORCA_TERMINAL_HANDLE; nunca use ORCA_AGENT_SESSION_ID, UUID cru, caller da prévia ou outro identificador.");
  expect(registro.supervisor.dispatch).toBe("supervisor_synthetic");
  expect(registro.tempos.supervisorMs).not.toBeNull();
  expect(registro.estado).toBe("falhou");
  expect(registro.motivo).toMatch(/failed|falhou/i);
  expect(registro.estado).not.toBe("timeout");
  expect(synthetic.calls).toHaveLength(2);
});

test("chat mantém o orca_session_id completo e a conclusão usa dispatch.status com worker.state", async () => {
  vi.stubEnv("OBS_TESTE_SIMPLES_FROM", "orca_session_id:chat-session-synthetic");
  synthetic.replies.push(
    receipt("supervisor_synthetic"),
    relink(capturedSuccess, "supervisor_synthetic"),
    () => markerTranscript("worker_synthetic", nonceFromPrompt()),
    relink(capturedSuccess, "worker_synthetic"),
    workerRead([
      { role: "user", blocks: [{ type: "text", text: "Pergunta sintética." }] },
      { role: "tool", blocks: [{ type: "tool-result", text: "Saída sintética de ferramenta." }] },
      { role: "assistant", blocks: [{ type: "text", text: "WORKER concluído: resposta sintética." }] },
    ]),
  );

  const registro = await executaPergunta({ em: "2026-12-27T00:00:00Z", pergunta: "Pergunta sintética." });

  expect(startIdFrom(synthetic.calls[0]!.args)).toBe("orca_session_id:chat-session-synthetic");
  expect(registro.estado).toBe("concluido");
  expect(registro.supervisor.dispatch).toBe("supervisor_synthetic");
  expect(registro.worker.dispatch).toBe("worker_synthetic");
  expect(registro.worker.especialista).toBe("math-proof-worker");
  expect(registro.resposta).toBe("WORKER concluído: resposta sintética.");
  expect(registro.resposta).not.toContain("Pergunta sintética");
  expect(registro.resposta).not.toContain("Saída sintética de ferramenta");
  expect(registro.tempos.supervisorMs).not.toBeNull();
  expect(registro.tempos.primeiroWorkerMs).not.toBeNull();
  expect(registro.tempos.respostaMs).not.toBeNull();
});

test("lê marcadores do supervisor ativo e reconhece worker failed sem timeout", async () => {
  synthetic.replies.push(
    receipt("supervisor_synthetic"),
    relink(capturedActive, "supervisor_synthetic"),
    () => markerTranscript("worker_synthetic", nonceFromPrompt()),
    relink(capturedFailure, "worker_synthetic"),
  );

  const registro = await executaPergunta({ em: "2026-12-27T00:00:00Z", pergunta: "Pergunta sintética." });

  expect(registro.supervisor.dispatch).toBe("supervisor_synthetic");
  expect(registro.worker.dispatch).toBe("worker_synthetic");
  expect(registro.worker.especialista).toBe("math-proof-worker");
  expect(registro.estado).toBe("falhou");
  expect(registro.estado).not.toBe("timeout");
});

test("dispatch completed com worker failed não é sucesso", async () => {
  const childFailed = relink(capturedSuccess, "worker_synthetic");
  childFailed.result.worker.state = "failed";
  synthetic.replies.push(
    receipt("supervisor_synthetic"),
    relink(capturedSuccess, "supervisor_synthetic"),
    () => markerTranscript("worker_synthetic", nonceFromPrompt()),
    childFailed,
  );

  const registro = await executaPergunta({ em: "2026-12-27T00:00:00Z", pergunta: "Pergunta sintética." });

  expect(registro.estado).toBe("falhou");
  expect(registro.resposta).toBe("");
  expect(registro.estado).not.toBe("concluido");
  expect(registro.estado).not.toBe("timeout");
});

test("IDs divergentes e recibo sem prova de worker-show não confirmam início", async () => {
  const mismatch = relink(capturedFailure, "show_dispatch_synthetic");
  mismatch.result.worker.dispatchId = "different_worker_synthetic";
  synthetic.replies.push(receipt("receipt_dispatch_synthetic"), mismatch);

  const registro = await executaPergunta({ em: "2026-12-27T00:00:00Z", pergunta: "Pergunta sintética." });

  expect(registro.supervisor.dispatch).toBe("receipt_dispatch_synthetic");
  expect(registro.tempos.supervisorMs).toBeNull();
  expect(registro.estado).toBe("falhou");
  expect(registro.estado).not.toBe("timeout");
});

test("worker-read sem assistant final não devolve pergunta nem ferramenta como resposta", async () => {
  synthetic.replies.push(
    receipt("supervisor_synthetic"),
    relink(capturedSuccess, "supervisor_synthetic"),
    () => markerTranscript("worker_synthetic", nonceFromPrompt()),
    relink(capturedSuccess, "worker_synthetic"),
    workerRead([
      { role: "user", blocks: [{ type: "text", text: "Pergunta sintética que não pode virar resposta." }] },
      { role: "tool", blocks: [{ type: "tool-result", text: "Saída sintética de ferramenta que não pode virar resposta." }] },
    ]),
  );

  const registro = await executaPergunta({ em: "2026-12-27T00:00:00Z", pergunta: "Pergunta sintética." });

  expect(registro.estado).toBe("falhou");
  expect(registro.resposta).toBe("");
  expect(registro.resposta).not.toContain("Pergunta sintética que não pode virar resposta");
  expect(registro.resposta).not.toContain("Saída sintética de ferramenta que não pode virar resposta");
});
