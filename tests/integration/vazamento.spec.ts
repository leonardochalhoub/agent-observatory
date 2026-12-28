import { appendFileSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { asstRow, dbBytes, expected, fixtures, REPO, tmp, userRow } from "../unit/helpers";
import { fakeSecrets, notSecrets } from "../fixtures/make";
import { sleep, startServer, stream } from "./server";

const s = fakeSecrets();
const CODEX = ["codexUserId", "codexAccountId", "encrypted"];
const needle = (name: string, value: string) => (name === "pem" ? value.split("\n")[1] : value);
const AUTH = "FAKE-auth-json-nunca-lido";
/** Eventos `change` COMPLETOS (terminados por linha em branco) já recebidos. */
const changes = (text: string): any[] =>
  text.split(/\r?\n\r?\n/).slice(0, -1).map((block) => block.split(/\r?\n/)).filter((lines) => lines.includes("event: change"))
    .map((lines) => JSON.parse(lines.filter((l) => l.startsWith("data:")).map((l) => l.slice(5)).join("\n")));

let server: Awaited<ReturnType<typeof startServer>>;
let haystack = "";
let sse = "";
let served = "";
let html = ""; // HTML servido das páginas, inclusive a de cada execução do Codex
let idle: any[] = []; // eventos com runIds não vazio nos 12 s sem mudança
let afterAppend: any[] = [];
let secId: number;
let otherId: number;
let attempts: [string, string][] = [];
let parentAuth = "";

beforeAll(async () => {
  const fx = fixtures();
  const auth = [join(fx.dir, "codex", "auth.json"), join(fx.dir, "codex", "sessions", "auth.json")];
  for (const a of auth) writeFileSync(a, JSON.stringify({ token: AUTH }));
  parentAuth = auth[0]; // como o ~/.codex/auth.json real: fora das raízes
  // os mesmos segredos pelo caminho do Codex: mensagem, instruções base e branch
  const at = "2026-12-12T16:00:40.000Z";
  const text = `codex-segredo chave ${s.openai} ${s.anthropic} ${s.cpf} ${s.card}`;
  writeFileSync(join(fx.dir, "codex", "sessions", "2026", "12", "12", "rollout-2026-12-12T16-00-40-codex-sec.jsonl"), [
    { timestamp: at, type: "session_meta", payload: { session_id: "codex-sec", id: "codex-sec", timestamp: at, cwd: "/home/fake/f-codex", base_instructions: { text }, git: { branch: `b-${s.github}` } } },
    { timestamp: at, type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text }] } },
  ].map((r) => JSON.stringify(r) + "\n").join(""));
  const spyLog = join(tmp(), "spy.log");
  writeFileSync(spyLog, "");
  const spy = join(REPO, "tests", "integration", "spy.cjs");
  server = await startServer(fx.configPath, { env: { NODE_OPTIONS: `--require "${spy}"`, OBS_SPY_LOG: spyLog } });
  const live = stream(server.port); // aberto antes do fim da ingestão inicial: o stream inteiro é vasculhado
  await server.ready();
  const runs = await server.runs();
  secId = runs.get("sec-main").id;
  otherId = runs.get("solo-main").id;
  await sleep(3_000); // avisos atrasados da ingestão inicial
  const settled = changes(live.text()).length;
  await sleep(12_000);
  idle = changes(live.text()).slice(settled).filter((e) => e.runIds?.length);
  const seen = changes(live.text()).length;
  // linha nova com segredo enquanto o stream está aberto
  appendFileSync(join(fx.dir, "claude", "f-sec", "sec-main.jsonl"),
    [userRow("sec-main", "2026-12-12T16:00:30.000Z", `de novo ${s.openai} ${s.anthropic} ${s.cpf}`, 99),
      asstRow("sec-main", "2026-12-12T16:00:31.000Z", "msg-sec-live", "claude-sonnet-5-5", 1, 1)]
      .map((r) => JSON.stringify(r) + "\n").join(""));
  // o stream só fecha depois do evento da linha acrescentada e do conteúdo dela servido
  for (let i = 0; i < 100 && !changes(live.text()).slice(seen).some((e) => e.runIds?.includes(secId)); i++) await sleep(200);
  await server.ready(expected.totals.calls + 1);
  served = await server.everything();
  const codexRuns = [...(await server.runs()).values()].filter((r) => r.project === "f-codex");
  for (const path of ["/", "/execucoes", "/finops", "/ingestao", ...codexRuns.map((r) => `/?run=${r.id}`)]) {
    const r = await server.get(path);
    if (r.status !== 200 || !String(r.headers["content-type"]).includes("text/html")) throw new Error(`${path}: ${r.status}`);
    html += r.body;
  }
  await sleep(500);
  sse = live.text(); // o stream inteiro, desde a abertura, entra na busca de segredos
  afterAppend = changes(sse).slice(seen);
  live.close();
  haystack = [served, sse, dbBytes(server.dbPath), server.logs()].join("\n");
  attempts = readFileSync(spyLog, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
}, 240_000);
afterAll(() => server?.stop());

describe("vazamento", () => {
  test("E-SEC-2 nenhum segredo de F-SEC no banco, WAL, logs, API nem stream", () => {
    expect(served).toContain("de novo [REDIGIDO:"); // a linha acrescentada foi servida
    expect(served).toContain("codex-segredo chave [REDIGIDO:"); // o rollout com segredos entrou redigido
    expect(haystack).toContain("[REDIGIDO:");
    expect(haystack).toContain(notSecrets[0]); // o conteúdo de F-SEC realmente entrou
    for (const [name, value] of Object.entries(s)) if (!CODEX.includes(name)) expect(haystack.includes(needle(name, value)), name).toBe(false);
    expect(statSync(server.dbPath).mode & 0o077).toBe(0);
  });

  test("SSE change traz ts e os runIds alterados; sem mudança, nenhum runIds não vazio", () => {
    expect(idle, "12 s ociosos antes do append").toEqual([]);
    for (const e of changes(sse)) {
      expect(e.ts, JSON.stringify(e)).toMatch(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d+)?Z$/);
      // sem `runIds` o aviso é para todas as telas: mudança só do Orca, ou resposta pesada que ficou pronta. Com `runIds`, a lista nunca vem vazia
      expect(Object.keys(e).sort(), JSON.stringify(e)).toEqual("runIds" in e ? ["runIds", "ts"] : ["ts"]);
      if ("runIds" in e) expect(Array.isArray(e.runIds) && e.runIds.length > 0 && e.runIds.every((id: unknown) => typeof id === "number"), JSON.stringify(e)).toBe(true);
    }
    const ids = afterAppend.flatMap((e) => e.runIds ?? []);
    expect(ids).toContain(secId);
    expect(ids, "execução que não mudou").not.toContain(otherId);
  });

  // o DOM (depois do JavaScript) é coberto pelo e2e E-SEC-3; aqui vale o HTML que o servidor entrega
  test("E-CX-SEC ids de conta e encrypted_content ausentes do banco, da API e do HTML servido (DOM: e2e E-SEC-3); auth.json nunca aberto", () => {
    expect(html).toContain("<html");
    for (const value of [...CODEX.map((name) => s[name]), AUTH]) expect(html.includes(value), value).toBe(false);
    expect(haystack).toContain("pedido sintético ao codex");
    for (const name of CODEX) expect(haystack.includes(s[name]), name).toBe(false);
    expect(haystack).not.toContain(AUTH);
    // o espião funciona: viu a leitura dos rollouts no próprio servidor
    expect(attempts.some(([op, p]) => /open|read/i.test(op) && p.includes("rollout-"))).toBe(true);
    // fora das raízes, nem abrir nem resolver; dentro de uma raiz a varredura pode resolver o nome, nunca abrir
    expect(attempts.filter(([, p]) => p === parentAuth)).toEqual([]);
    expect(attempts.filter(([op, p]) => p.endsWith("auth.json") && !op.startsWith("realpath"))).toEqual([]);
  });
});
