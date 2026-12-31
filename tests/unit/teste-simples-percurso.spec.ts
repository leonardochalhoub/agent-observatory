import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
type Resposta = Reply | (() => Reply);
type TranscriptMessage = { role: string; text?: string; blocks?: Array<{ type?: string; text?: string }> };
type Chamada = { bin: string; args: string[]; stdin: string };

const synthetic = vi.hoisted(() => ({ calls: [] as Chamada[], replies: [] as Resposta[] }));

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

import { GET, POST } from "../../src/app/api/teste-simples/route";
import { executaPergunta, type RegistroTesteSimples } from "../../src/server/teste-simples";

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

const SUPERVISOR = "supervisor_synthetic";
const WORKER = "worker_synthetic";
const RESPOSTA = "WORKER concluído: resposta sintética.";
const EM = "2026-12-27T00:00:00Z";
const PERGUNTA = "Pergunta sintética.";

// Marcos que devem aparecer, nesta ordem, nas cópias (e no histórico) do fluxo.
const MARCOS: Array<(f: RegistroTesteSimples) => boolean> = [
  (f) => f.supervisor.dispatch === SUPERVISOR && f.tempos.supervisorMs === null,
  (f) => typeof f.tempos.supervisorMs === "number",
  (f) => f.worker.dispatch === WORKER && f.tempos.primeiroWorkerMs === null,
  (f) => typeof f.tempos.primeiroWorkerMs === "number",
];
// Marcos já provados: uma vez provados, continuam em qualquer cópia seguinte.
const PROVADOS: Array<(f: RegistroTesteSimples) => boolean> = [
  (f) => f.supervisor.dispatch === SUPERVISOR,
  (f) => typeof f.tempos.supervisorMs === "number",
  (f) => f.worker.dispatch === WORKER,
  (f) => typeof f.tempos.primeiroWorkerMs === "number",
];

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

// Ordem das respostas: receipt; show do supervisor (prova início); read do supervisor (sem marcador);
// show do supervisor; read do supervisor (marcador do worker); show do worker (prova início);
// show do supervisor (terminou); show do worker (terminou); read final do worker.
const fluxoDeSucesso = (): Resposta[] => [
  receipt(SUPERVISOR),
  relink(capturedActive, SUPERVISOR),
  workerRead([]),
  relink(capturedActive, SUPERVISOR),
  () => markerTranscript(WORKER, nonceFromPrompt()),
  relink(capturedActive, WORKER),
  relink(capturedSuccess, SUPERVISOR),
  relink(capturedSuccess, WORKER),
  workerRead([
    { role: "user", blocks: [{ type: "text", text: PERGUNTA }] },
    { role: "tool", blocks: [{ type: "tool-result", text: "Saída sintética de ferramenta." }] },
    { role: "assistant", blocks: [{ type: "text", text: RESPOSTA }] },
  ]),
];

// Mesmo início do fluxo de sucesso; o worker falha depois de provar o início.
const fluxoDeFalhaNoMeio = (): Resposta[] => [
  receipt(SUPERVISOR),
  relink(capturedActive, SUPERVISOR),
  workerRead([]),
  relink(capturedActive, SUPERVISOR),
  () => markerTranscript(WORKER, nonceFromPrompt()),
  relink(capturedActive, WORKER),
  relink(capturedActive, SUPERVISOR),
  relink(capturedFailure, WORKER),
];

const pedido = (corpo: unknown): Request =>
  new Request("http://127.0.0.1:4317/api/teste-simples", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://127.0.0.1:4317" },
    body: JSON.stringify(corpo),
  });

beforeEach(() => {
  synthetic.calls.length = 0;
  synthetic.replies.length = 0;
  vi.stubEnv("OBS_TESTE_SIMPLES_FROM", "orca_session_id:caller-preview-synthetic");
  vi.stubEnv("ORCA_TERMINAL_HANDLE", "term_server-env-synthetic");
  vi.stubEnv("ORCA_AGENT_SESSION_ID", "raw-session-synthetic");
});
afterEach(() => vi.unstubAllEnvs());

test("aoAndar recebe cópias independentes, em ordem de marcos, e cada uma muda", async () => {
  synthetic.replies.push(...fluxoDeSucesso());
  const copias: RegistroTesteSimples[] = [];
  const vistas: string[] = [];

  const registro = await executaPergunta({
    em: EM,
    pergunta: PERGUNTA,
    aoAndar: (atual) => {
      copias.push(atual);
      vistas.push(JSON.stringify(atual));
    },
  });

  const fotos = vistas.map((texto) => JSON.parse(texto) as RegistroTesteSimples);
  // Cada cópia fica como estava no momento da chamada: nenhuma muda depois.
  expect(fotos).toEqual(copias);
  expect(copias.some((copia) => copia === registro)).toBe(false);
  // Nenhuma cópia seguida é igual à anterior.
  for (let i = 1; i < vistas.length; i++) expect(vistas[i]).not.toBe(vistas[i - 1]);
  // Marcos na ordem certa.
  const posicoes = MARCOS.map((marco) => fotos.findIndex(marco));
  expect(posicoes).not.toContain(-1);
  expect(posicoes).toEqual([...posicoes].sort((a, b) => a - b));
  expect(new Set(posicoes).size).toBe(MARCOS.length);
  expect(fotos.every((f) => f.estado === "em andamento")).toBe(true);

  expect(registro.estado).toBe("concluido");
  expect(registro.resposta).toBe(RESPOSTA);
  expect(synthetic.calls.filter((c) => c.args.includes("worker-start"))).toHaveLength(1);
}, 30000);

test("aoAndar que lança erro não interrompe o fluxo, que termina igual", async () => {
  synthetic.replies.push(...fluxoDeSucesso());
  let tentativas = 0;

  const registro = await executaPergunta({
    em: EM,
    pergunta: PERGUNTA,
    aoAndar: () => {
      tentativas += 1;
      throw new Error("ouvinte sintético falhou");
    },
  });

  expect(tentativas).toBeGreaterThan(0);
  expect(registro).toMatchObject({
    estado: "concluido",
    motivo: null,
    resposta: RESPOSTA,
    supervisor: { dispatch: SUPERVISOR },
    worker: { dispatch: WORKER, especialista: "math-proof-worker" },
  });
  expect(registro.tempos.supervisorMs).not.toBeNull();
  expect(registro.tempos.primeiroWorkerMs).not.toBeNull();
  expect(registro.tempos.respostaMs).not.toBeNull();
}, 30000);

test("worker que falha no meio mantém os marcos provados no final e nas cópias; respostaMs fica null", async () => {
  synthetic.replies.push(...fluxoDeFalhaNoMeio());
  const vistas: string[] = [];

  const registro = await executaPergunta({
    em: EM,
    pergunta: PERGUNTA,
    aoAndar: (atual) => {
      vistas.push(JSON.stringify(atual));
    },
  });

  const fotos = vistas.map((texto) => JSON.parse(texto) as RegistroTesteSimples);
  expect(registro.estado).toBe("falhou");
  expect(registro.motivo).toMatch(/failed|falhou/i);
  expect(registro.resposta).toBe("");
  expect(registro.worker.dispatch).toBe(WORKER);
  expect(registro.tempos.supervisorMs).not.toBeNull();
  expect(registro.tempos.primeiroWorkerMs).not.toBeNull();
  expect(registro.tempos.respostaMs).toBeNull();

  const posicoes = MARCOS.map((marco) => fotos.findIndex(marco));
  expect(posicoes).not.toContain(-1);
  expect(fotos.every((f) => f.tempos.respostaMs === null)).toBe(true);
  const ultima = fotos.at(-1)!;
  expect(PROVADOS.every((prova) => prova(ultima))).toBe(true);
  expect(synthetic.calls.filter((c) => c.args.includes("worker-start"))).toHaveLength(1);
}, 30000);

test("POST grava início, cada marco e fim no histórico; GET enxerga o marco provado durante o fluxo", async () => {
  const dir = mkdtempSync(join(tmpdir(), "teste-simples-percurso-"));
  const caminho = join(dir, "teste-simples.jsonl");
  vi.stubEnv("OBS_TESTE_SIMPLES_REGISTRO", caminho);
  vi.stubEnv("PORT", "4317");
  const durante: Response[] = [];

  try {
    const respostas = fluxoDeSucesso();
    respostas[4] = () => {
      durante.push(GET());
      return markerTranscript(WORKER, nonceFromPrompt());
    };
    respostas[6] = () => {
      durante.push(GET());
      return relink(capturedSuccess, SUPERVISOR);
    };
    synthetic.replies.push(...respostas);

    const resposta = await POST(pedido({ pergunta: PERGUNTA }));
    expect(resposta.status).toBe(200);
    const { registro } = (await resposta.json()) as { registro: RegistroTesteSimples };
    expect(registro.estado).toBe("concluido");

    const linhas = readFileSync(caminho, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((linha) => JSON.parse(linha) as RegistroTesteSimples);
    const deste = linhas.filter((linha) => linha.id === registro.id);
    expect(deste[0]!.estado).toBe("em andamento");
    expect(deste[0]!.supervisor.dispatch).toBeNull();
    expect(deste.at(-1)!.estado).toBe("concluido");
    const meio = deste.slice(1, -1);
    expect(meio.length).toBeGreaterThanOrEqual(MARCOS.length);
    expect(meio.every((linha) => linha.estado === "em andamento")).toBe(true);
    const posicoes = MARCOS.map((marco) => deste.findIndex(marco));
    expect(posicoes).not.toContain(-1);
    expect(posicoes).toEqual([...posicoes].sort((a, b) => a - b));
    expect(new Set(posicoes).size).toBe(MARCOS.length);

    expect(durante).toHaveLength(2);
    const [noSupervisor, noWorker] = (await Promise.all(durante.map((r) => r.json()))) as Array<{
      registros: RegistroTesteSimples[];
    }>;
    expect(noSupervisor!.registros).toHaveLength(1);
    expect(noSupervisor!.registros[0]).toMatchObject({
      id: registro.id,
      estado: "em andamento",
      supervisor: { dispatch: SUPERVISOR },
      worker: { dispatch: null },
    });
    expect(noSupervisor!.registros[0]!.tempos.supervisorMs).toEqual(expect.any(Number));
    expect(noWorker!.registros[0]!.worker.dispatch).toBe(WORKER);
    expect(noWorker!.registros[0]!.tempos.primeiroWorkerMs).toEqual(expect.any(Number));

    const depois = (await GET().json()) as { registros: RegistroTesteSimples[] };
    expect(depois.registros[0]!.estado).toBe("concluido");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);

test("CEDO: sem WORKER, lê a conversa em toda volta mesmo com o relógio voltando 2 ms a cada volta", async () => {
  // Cada volta o relógio de parede volta 2 ms: a trava antiga por relógio pulava a leitura da volta em que o supervisor já terminou.
  let agora = Date.parse(EM);
  const relogio = vi.spyOn(Date, "now").mockImplementation(() => agora);
  const volta = (capture: WorkerShow) => (): Reply => {
    agora -= 2;
    return relink(capture, SUPERVISOR);
  };
  synthetic.replies.push(
    receipt(SUPERVISOR),
    volta(capturedActive),
    workerRead([]),
    volta(capturedSuccess),
    () => markerTranscript(WORKER, nonceFromPrompt()),
    relink(capturedActive, WORKER),
    volta(capturedSuccess),
    relink(capturedSuccess, WORKER),
    workerRead([
      { role: "user", blocks: [{ type: "text", text: PERGUNTA }] },
      { role: "tool", blocks: [{ type: "tool-result", text: "Saída sintética de ferramenta." }] },
      { role: "assistant", blocks: [{ type: "text", text: RESPOSTA }] },
    ]),
  );

  try {
    const registro = await executaPergunta({ em: EM, pergunta: PERGUNTA });

    expect(registro.estado).toBe("concluido");
    expect(registro.resposta).toBe(RESPOSTA);
    expect(registro.worker.dispatch).toBe(WORKER);
    // Todas as respostas foram usadas: a leitura da volta em que o supervisor terminou aconteceu.
    expect(synthetic.replies).toHaveLength(0);
  } finally {
    relogio.mockRestore();
  }
}, 30000);
