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
const CHANGE = /event: change\r?\ndata: \{[^\n]*"ts"[^\n]*\}\r?\n\r?\n/; // evento completo

let server: Awaited<ReturnType<typeof startServer>>;
let haystack = "";
let sse = "";
let served = "";
let quiet = false;
let liveEvent = "";
let attempts: [string, string][] = [];
let parentAuth = "";

beforeAll(async () => {
  const fx = fixtures();
  const auth = [join(fx.dir, "codex", "auth.json"), join(fx.dir, "codex", "sessions", "auth.json")];
  for (const a of auth) writeFileSync(a, JSON.stringify({ token: AUTH }));
  parentAuth = auth[0]; // como o ~/.codex/auth.json real: fora das raízes
  const spyLog = join(tmp(), "spy.log");
  writeFileSync(spyLog, "");
  const spy = join(REPO, "tests", "integration", "spy.cjs");
  server = await startServer(fx.configPath, { env: { NODE_OPTIONS: `--require "${spy}"`, OBS_SPY_LOG: spyLog } });
  await server.ready();
  const live = stream(server.port);
  // 6 s sem nenhum evento depois da ingestão inicial: liga o próximo evento ao append (emissor periódico falha)
  const events = () => live.text().split("event: change").length;
  for (let i = 0; i < 5 && !quiet; i++) {
    const seen = events();
    await sleep(6_000);
    quiet = events() === seen;
  }
  const before = live.text().length;
  // linha nova com segredo enquanto o stream está aberto
  appendFileSync(join(fx.dir, "claude", "f-sec", "sec-main.jsonl"),
    [userRow("sec-main", "2026-12-12T16:00:30.000Z", `de novo ${s.openai} ${s.anthropic} ${s.cpf}`, 99),
      asstRow("sec-main", "2026-12-12T16:00:31.000Z", "msg-sec-live", "claude-sonnet-5-5", 1, 1)]
      .map((r) => JSON.stringify(r) + "\n").join(""));
  // o stream só fecha depois do evento da linha acrescentada e do conteúdo dela servido
  for (let i = 0; i < 100 && !CHANGE.test(live.text().slice(before)); i++) await sleep(200);
  await server.ready(expected.totals.calls + 1);
  served = await server.everything();
  await sleep(500);
  sse = live.text(); // o stream inteiro, desde a abertura, entra na busca de segredos
  liveEvent = sse.slice(before);
  live.close();
  haystack = [served, sse, dbBytes(server.dbPath), server.logs()].join("\n");
  attempts = readFileSync(spyLog, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
}, 180_000);
afterAll(() => server?.stop());

describe("vazamento", () => {
  test("E-SEC-2 nenhum segredo de F-SEC no banco, WAL, logs, API nem stream", () => {
    expect(quiet, "6 s sem eventos antes do append").toBe(true);
    expect(liveEvent).toMatch(CHANGE);
    expect(served).toContain("de novo [REDIGIDO:"); // a linha acrescentada foi servida
    expect(haystack).toContain("[REDIGIDO:");
    expect(haystack).toContain(notSecrets[0]); // o conteúdo de F-SEC realmente entrou
    for (const [name, value] of Object.entries(s)) if (!CODEX.includes(name)) expect(haystack.includes(needle(name, value)), name).toBe(false);
    expect(statSync(server.dbPath).mode & 0o077).toBe(0);
  });

  test("E-CX-SEC ids de conta e encrypted_content ausentes; auth.json nunca aberto", () => {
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
